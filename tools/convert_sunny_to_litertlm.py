"""Convert the fine-tuned "Sunny" MedGemma model into a vision-capable
LiteRT-LM container (.litertlm) that flutter_gemma can run on Android.

Why this exists
---------------
The original Sunny iOS app runs `mrdbourke/sunny-medgemma-1.5-4b-finetune`
through MLX (Apple-only). MLX cannot run on Android, so the *same weights* must
be exported to LiteRT-LM, which is the runtime flutter_gemma uses on Android for
.litertlm models. No published Android build of the fine-tune exists, so this
has to be run once and the result hosted (e.g. on Hugging Face).

What was learned while building this on Kaggle
----------------------------------------------
* The fine-tune checkpoint has *old* Transformers key names
  (`language_model.model.*`, `vision_tower.vision_model.*`), while litert-torch
  streams weights using the layout it builds (`model.language_model.*`,
  `model.model.vision_tower.*`). We remap the keys (and add aliases) so the
  streaming loader can find them.
* Streaming (`use_v2=True, delete_in_memory_params=True`) keeps RAM low but the
  per-layer MLIR pipeline is *very* slow on CPU (many minutes per module) and
  requires `tf-nightly` for the V2 converter.
* The non-streaming path is fast (a few minutes to the final MLIR step) but
  needs roughly 40-64 GB of host RAM for the 4B text decoder; 29 GB (Kaggle
  GPU) is OOM-killed.

Resource guidance
-----------------
* `--mode stream`  : low RAM (~12 GB), slow (CPU MLIR can take a long time).
                     Needs a machine willing to run for hours, or a GPU-backed
                     converter build.
* `--mode fast`    : needs >=48 GB RAM; finishes in ~10-20 min on a decent CPU.

Typical usage (on a machine with a recent GPU and lots of RAM):

    pip install -U litert-torch-nightly litert-lm-nightly \
        litert-lm-builder-nightly tf-nightly "numpy<2.6" \
        transformers accelerate huggingface_hub safetensors

    # Fast path (needs lots of RAM):
    python tools/convert_sunny_to_litertlm.py --mode fast --out ./out

    # Low-RAM streaming path (slower):
    python tools/convert_sunny_to_litertlm.py --mode stream --out ./out

Then host the generated .litertlm and point the app at it:

    huggingface-cli upload <user>/sunny-medgemma-litertlm out/<file>.litertlm

    flutter run \
        --dart-define=ACTIDERM_MODEL_REPO=<user>/sunny-medgemma-litertlm \
        --dart-define=ACTIDERM_MODEL_FILE=<file>.litertlm \
        --dart-define=HF_TOKEN=hf_xxx        # only if the repo is gated
"""

import argparse
import gc
import glob
import importlib
import os
import shutil
import sys


def _remap_checkpoint(repo: str, src_path: str, dst_dir: str) -> None:
    from huggingface_hub import hf_hub_download
    from safetensors.torch import load_file, save_file
    from transformers import AutoProcessor

    sd = load_file(src_path)
    remap = {}
    for key, value in sd.items():
        if key.startswith("language_model.model."):
            new = "model.language_model." + key[len("language_model.model.") :]
        elif key.startswith("language_model."):
            new = "model." + key
        elif key.startswith(("vision_tower.", "multi_modal_projector.")):
            new = "model." + key
        else:
            new = key
        remap[new] = value
        # litert-torch's vision encoder wrapper addresses the tower as
        # `model.model.vision_tower.<rest>` (no `vision_model` segment).
        if new.startswith("model.vision_tower.vision_model."):
            rest = new[len("model.vision_tower.vision_model.") :]
            remap["model.model.vision_tower." + rest] = value.clone()
        if new.startswith("model.multi_modal_projector."):
            rest = new[len("model.multi_modal_projector.") :]
            remap["model.model.multi_modal_projector." + rest] = value.clone()
    del sd
    gc.collect()

    os.makedirs(dst_dir, exist_ok=True)
    save_file(remap, os.path.join(dst_dir, "model.safetensors"))
    del remap
    gc.collect()

    # Make sure tokenizer/processor/config travel with the remapped weights.
    AutoProcessor.from_pretrained(repo).save_pretrained(dst_dir)
    for name in ("config.json", "generation_config.json"):
        try:
            shutil.copy(hf_hub_download(repo, name), os.path.join(dst_dir, name))
        except Exception:
            pass


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--model",
        default="mrdbourke/sunny-medgemma-1.5-4b-finetune",
        help="Hugging Face repo id of the fine-tuned model.",
    )
    parser.add_argument("--out", default="./out", help="Output directory.")
    parser.add_argument(
        "--mode",
        choices=["fast", "stream"],
        default="fast",
        help="fast = lots of RAM; stream = low RAM but slow.",
    )
    parser.add_argument(
        "--quantization",
        default="dynamic_wi4b32_afp32",
        help="Quantization recipe (int4 block-32 weights, fp32 activations).",
    )
    parser.add_argument("--cache-length", type=int, default=2048)
    parser.add_argument("--prefill", type=int, default=1024)
    args = parser.parse_args()

    try:
        litert_export = importlib.import_module(
            "litert_torch.generative.export_hf.export"
        )
    except ImportError:
        sys.exit(
            "litert-torch (generative API) is required. Install it with:\n"
            '  pip install -U litert-torch-nightly litert-lm-nightly '
            "litert-lm-builder-nightly tf-nightly \"numpy<2.6\" "
            "transformers accelerate huggingface_hub safetensors"
        )

    from huggingface_hub import hf_hub_download

    weights_dir = os.path.join(args.out, "_weights")
    src = hf_hub_download(args.model, "model.safetensors")
    _remap_checkpoint(args.model, src, weights_dir)

    # litert-torch's vision-adapter sample-input helper runs the SigLIP tower
    # under a `meta` context while the weights may be on CPU; guard that.
    import torch

    vision_exportable = importlib.import_module(
        "litert_torch.generative.export_hf.model_ext.gemma3.vision_exportable"
    )

    def _patched_sample_inputs(self, model_config, **kwargs):
        processor = kwargs.get("image_processor")
        if processor is None:
            raise ValueError("Image processor is required")
        dummy = processor(
            images=[torch.zeros((1, 3, 224, 224))], return_tensors="pt"
        ).pixel_values
        try:
            with torch.device("meta"):
                feats = self.model.model.vision_tower(
                    pixel_values=dummy.to("meta")
                ).last_hidden_state
        except Exception:
            with torch.no_grad():
                feats = self.model.model.vision_tower(
                    pixel_values=dummy
                ).last_hidden_state
        return {
            "vision_adapter": (
                {"soft_tokens": torch.zeros_like(feats, dtype=torch.float32, device="cpu")},
                {},
            )
        }

    vision_exportable.LiteRTExportableModuleForGemma3VisionAdapter.get_sample_inputs = (
        _patched_sample_inputs
    )

    common = dict(
        model=weights_dir,
        output_dir=args.out,
        task="image_text_to_text",
        target="cpu_gpu",
        quantization_recipe=args.quantization,
        cache_length=args.cache_length,
        prefill_lengths=[args.prefill],
        export_vision_encoder=True,
        bundle_litert_lm=True,
        # Needed to get past the 4B text-decoder MLIR build on <=32 GB RAM.
        experimental_lightweight_conversion=True,
        sampler_temperature=0.5,
        sampler_top_p=0.95,
        sampler_top_k=64,
    )
    if args.mode == "stream":
        common.update(use_v2=True, delete_in_memory_params=True)

    litert_export.export(**common)

    bundles = sorted(
        glob.glob(os.path.join(args.out, "**", "*.litertlm"), recursive=True)
    )
    if not bundles:
        sys.exit("Export finished but no .litertlm file was produced.")
    print("\nGenerated LiteRT-LM bundle(s):")
    for path in bundles:
        print(f"  {path}  ({os.path.getsize(path) / 1e9:.2f} GB)")
    print(
        "\nUpload one to Hugging Face, then build/run ActiDerm with "
        "--dart-define=ACTIDERM_MODEL_REPO / ACTIDERM_MODEL_FILE (and HF_TOKEN "
        "if the repo is gated)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

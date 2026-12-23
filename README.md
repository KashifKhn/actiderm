# ActiDerm

A cross-platform Flutter port of [Sunny](https://github.com/mrdbourke/sunny) — an on-device AI skin-tracking app originally built for iOS. ActiDerm brings the same workflow to both **iOS and Android** using Flutter, Riverpod, and **llama.cpp (GGUF)** to run the fine-tuned MedGemma model entirely on-device.

- App repo: [github.com/kashifkhn/actiderm](https://github.com/kashifkhn/actiderm)
- Model: [huggingface.co/zarqankhn/actiderm-medgemma-1.5-4b-gguf](https://huggingface.co/zarqankhn/actiderm-medgemma-1.5-4b-gguf)

---

## Credit & Shoutout

This project is a Flutter port of **Sunny**, created by [Daniel Bourke (@mrdbourke)](https://github.com/mrdbourke) as an entry in the [MedGemma Impact Challenge](https://www.kaggle.com/competitions/med-gemma-impact-challenge) on Kaggle.

All credit for the original concept, design, fine-tuned model, dataset, and research goes to Daniel. Please check out his work:

| Resource | Link |
|---|---|
| Original Sunny repo | [github.com/mrdbourke/sunny](https://github.com/mrdbourke/sunny) |
| Kaggle writeup | [Sunny — Private Skin Health Tracker](https://kaggle.com/competitions/med-gemma-impact-challenge/writeups/sunny-private-skin-health-tracker) |
| Project video | [YouTube](https://youtu.be/KVxzyWurDQQ) |
| Sunny-MedGemma fine-tuned model (PyTorch) | [HuggingFace](https://huggingface.co/mrdbourke/sunny-medgemma-1.5-4b-finetune) |
| Sunny-MedGemma fine-tuned model (MLX 4-bit) | [HuggingFace](https://huggingface.co/mrdbourke/sunny-medgemma-1.5-4b-finetune-mlx-4bit) |
| Training dataset | [HuggingFace](https://huggingface.co/datasets/mrdbourke/sunny-skin-and-sunscreen-extract-1k) |
| Base model | [google/medgemma-1.5-4b-it](https://huggingface.co/google/medgemma-1.5-4b-it) |

**ActiDerm model (GGUF conversion of the above fine-tune):**
[huggingface.co/zarqankhn/actiderm-medgemma-1.5-4b-gguf](https://huggingface.co/zarqankhn/actiderm-medgemma-1.5-4b-gguf)

---

## What is ActiDerm?

ActiDerm inherits Sunny's core mission: **turn personal skin tracking from a vague intention into an actionable habit.**

Rather than a diagnostic tool, it is a structured self-examination companion. Users photograph skin spots over time, compare changes, and get on-device AI descriptions powered by the fine-tuned MedGemma model — all without any data ever leaving the device.

> ActiDerm is **not** a medical device and does not diagnose. AI output is descriptive/scribing only and must not replace professional medical advice.

Key goals:
- Encourage regular (e.g. yearly) self-skin examinations
- Surface potential changes in spots over time
- Generate exportable PDF reports to share with a dermatologist
- Run entirely on-device — zero cloud, zero data sharing

---

## What's Different from the iOS Original?

| | Sunny (iOS) | ActiDerm (Flutter) |
|---|---|---|
| Platform | iOS only | iOS + Android |
| Language | Swift / SwiftUI | Dart / Flutter |
| State management | — | Riverpod |
| Database | CoreData | Drift (SQLite) |
| Navigation | — | GoRouter |
| AI runtime | MLX + Swift Transformers (on-device) | llama.cpp via `llama_cpp_dart` (GGUF + mmproj, on-device) |
| UI design | iOS-native | Material 3, Outfit font, teal palette |

---

## Features

- **Body map** — tap any body region to view and add skin spots
- **Scan flow** — capture or import photos, attach notes, and run on-device AI analysis
- **Saved scans** — browse all spots with photo history and AI records
- **PDF reports** — generate and share a formatted health report
- **On-device AI** — download and run the MedGemma GGUF model + vision projector locally; no internet required for analysis
- **Biometric lock** — protect records with Face ID, Touch ID, or device PIN
- **Reminders** — scheduled local notifications for periodic skin checks
- **Onboarding** — guided setup including skin type, sun exposure, camera permissions, and AI model download

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Flutter 3 (tested on 3.50) |
| State | `flutter_riverpod` + `riverpod_annotation` (code-gen) |
| Navigation | `go_router` |
| Database | `drift` (Drift/SQLite) |
| AI | `llama_cpp_dart` — llama.cpp with `mtmd` (GGUF text model + mmproj vision) |
| Models | `freezed` + `json_serializable` |
| Fonts | Google Fonts — Outfit |
| PDF | `pdf` + `printing` |
| Biometrics | `local_auth` |
| Notifications | `flutter_local_notifications` |

---

## On-Device Model

ActiDerm runs a GGUF conversion of Daniel Bourke's fine-tuned MedGemma 1.5 4B, plus a vision projector (`mmproj`).

| File | Description |
|---|---|
| `actiderm-medgemma-1.5-4b-q4_k_m.gguf` | Q4_K_M text decoder (~2.5 GB) |
| `actiderm-medgemma-1.5-4b-mmproj-f16.gguf` | SigLIP vision projector, f16 (~0.85 GB) |

Hosted (public) at: [huggingface.co/zarqankhn/actiderm-medgemma-1.5-4b-gguf](https://huggingface.co/zarqankhn/actiderm-medgemma-1.5-4b-gguf)

**Inference contract (matches the iOS app):**
- Prompt order matters: the image comes **before** the text (`<image>` + `<text>` → `<text>`).
- Use the exact fine-tuned prompts: `skin extract` and `sunscreen extract` (the model returns JSON).
- Sampling: `temperature 0.5`, `top_p 0.95`, `top_k 64`, `maxTokens 2048`.
- The model is auto-unloaded after ~120 s of inactivity.

The app downloads both files on first use (Settings → Download, or onboarding). Override the source at build/run time:

```bash
flutter run \
  --dart-define=ACTIDERM_MODEL_REPO=zarqankhn/actiderm-medgemma-1.5-4b-gguf \
  --dart-define=ACTIDERM_MODEL_FILE=actiderm-medgemma-1.5-4b-q4_k_m.gguf \
  --dart-define=ACTIDERM_MMPROJ_FILE=actiderm-medgemma-1.5-4b-mmproj-f16.gguf
```

---

## Getting Started

### Prerequisites

- Flutter SDK `>=3.44` (`llama_cpp_dart` requirement); tested on Flutter 3.50
- Android: `minSdk 24`, `compileSdk 36`, Gradle `9.5.0`, AGP `9.3.1`, Kotlin `2.4.20`
- Android ABI: the bundled `llama-cpp-dart.aar` is **arm64-v8a** (real phones; x86_64/armeabi emulators won't have llama.cpp)
- iOS: Xcode 15+, deployment target iOS 16+ (add the `llama.xcframework` and embed it)

### Install dependencies

```bash
flutter pub get
```

### Code generation

Run after any change to files using `@riverpod`, `@freezed`, `@DriftDatabase`, or `@JsonSerializable`:

```bash
flutter pub run build_runner build --delete-conflicting-outputs
```

### Run

```bash
flutter run
```

### Analyze

```bash
flutter analyze
```

### Build

```bash
# Android
flutter build apk --release

# iOS
flutter build ios --release
```

### Release (CI/CD)

Pushing a tag matching `v*` triggers `.github/workflows/release.yml`, which
builds a signed arm64 release APK and publishes it as a GitHub Release asset
with a SHA-256 checksum.

```bash
git tag v1.0.0
git push origin v1.0.0
```

Tags containing a hyphen (e.g. `v1.1.0-beta.1`) are published as pre-releases.
You can also run the workflow manually (`workflow_dispatch`) to produce an APK
artifact without creating a release.

Configure these repository secrets for production signing (without them the
workflow falls back to the debug signing key):

| Secret | Description |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded upload keystore (`.jks`) |
| `ANDROID_KEY_ALIAS` | Key alias inside the keystore |
| `ANDROID_KEY_PASSWORD` | Password for the key |
| `ANDROID_STORE_PASSWORD` | Password for the keystore |

Example to create a keystore and encode it:

```bash
keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 \
  -validity 10000 -alias upload
base64 -w 0 upload-keystore.jks
```

Locally, place `key.properties` in `android/` (with `storeFile` pointing to the
keystore relative to `android/app/`) to sign release builds the same way.


---

## Architecture

```
lib/
├── main.dart
├── app.dart
├── core/
│   ├── constants/         # AppConstants (model repo, prompts, params)
│   ├── router/
│   └── theme/
├── data/
│   ├── database/          # Drift tables + DAOs
│   └── models/            # Freezed data models
├── services/
│   ├── ai_model/          # llama.cpp (LlamaEngine + mtmd) integration
│   ├── biometric_service.dart
│   ├── file_manager_service.dart
│   ├── onboarding_service.dart
│   ├── pdf_report_service.dart
│   └── skin_spot_service.dart
├── features/
│   ├── onboarding/
│   ├── overview/
│   ├── scan/
│   ├── saved_scans/
│   └── settings/
└── shared/
    ├── widgets/
    └── extensions/
```

Each feature owns its own screens, widgets, and providers. Services are global Riverpod providers in `services/`.

---

## Color Palette

| Role | Hex |
|---|---|
| Primary / Brand teal | `#1B6B7B` |
| Heatmap amber | `#F59E0B` |
| Error red | `#DC2626` |
| Success green | `#16A34A` |
| Scaffold (light) | `#F6F8FA` |
| Scaffold (dark) | `#0D1117` |

---

## License

This project is released under the MIT License.

The model is a conversion of **Sunny-MedGemma**, the work of [Daniel Bourke](https://github.com/mrdbourke), built on **MedGemma** and subject to the [Gemma Terms of Use](https://ai.google.dev/gemma/terms). Please refer to the [original repository](https://github.com/mrdbourke/sunny) for its license terms.

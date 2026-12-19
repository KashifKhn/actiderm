import 'dart:async';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:llama_cpp_dart/llama_cpp_dart.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';

import '../../core/constants/app_constants.dart';
import '../file_manager_service.dart';
import 'model_state.dart';

part 'ai_model_service.g.dart';

@Riverpod(keepAlive: true)
class AiModelService extends _$AiModelService {
  LlamaEngine? _engine;
  Timer? _unloadTimer;

  static const int _autoUnloadSeconds = AppConstants.modelAutoUnloadSeconds;

  @override
  ModelState build() => const Idle();

  FileManagerService get _fileManager => ref.read(fileManagerServiceProvider);

  /// Downloads the quantized text model and the vision projector (mmproj).
  Future<void> downloadModel({
    required void Function(double progress) onProgress,
  }) async {
    state = const Downloading(0.0);
    try {
      final dio = Dio();
      final headers = AppConstants.hfToken.isEmpty
          ? null
          : {'Authorization': 'Bearer ${AppConstants.hfToken}'};

      final modelPath = _fileManager.modelFile(AppConstants.modelFilename).path;
      final mmprojPath = _fileManager
          .modelFile(AppConstants.mmprojFilename)
          .path;

      await dio.download(
        AppConstants.modelDownloadUrl,
        modelPath,
        options: headers == null ? null : Options(headers: headers),
        deleteOnError: true,
        onReceiveProgress: (received, total) {
          if (total <= 0) return;
          final progress = (received / total) * 0.9;
          state = Downloading(progress);
          onProgress(progress);
        },
      );

      await dio.download(
        AppConstants.mmprojDownloadUrl,
        mmprojPath,
        options: headers == null ? null : Options(headers: headers),
        deleteOnError: true,
        onReceiveProgress: (received, total) {
          if (total <= 0) return;
          final progress = 0.9 + (received / total) * 0.1;
          state = Downloading(progress.clamp(0.0, 1.0));
          onProgress(progress.clamp(0.0, 1.0));
        },
      );

      state = const Idle();
    } catch (e) {
      state = Failed(_sanitize(e));
    }
  }

  /// Loads the GGUF model + mmproj into memory via llama.cpp.
  Future<void> loadModel() async {
    if (state is Ready || state is Loading) return;
    state = const Loading();
    try {
      final modelFile = _fileManager.modelFile(AppConstants.modelFilename);
      final mmprojFile = _fileManager.modelFile(AppConstants.mmprojFilename);
      if (!modelFile.existsSync() || !mmprojFile.existsSync()) {
        throw StateError('The AI model is not installed.');
      }

      _engine = await LlamaEngine.spawn(
        modelParams: ModelParams(path: modelFile.path, gpuLayers: 0),
        contextParams: const ContextParams(nCtx: 4096),
        multimodalParams: MultimodalParams(
          mmprojPath: mmprojFile.path,
          useGpu: false,
        ),
      );
      state = const Ready();
    } catch (e) {
      _engine = null;
      state = Failed(_sanitize(e));
    }
  }

  /// Streams the model's description of a skin image ("skin extract").
  Stream<String> analyzeStreamingTokens(Uint8List imageBytes) async* {
    yield* _streamWithPrompt(imageBytes, AppConstants.skinExtractPrompt);
  }

  /// Streams the model's extraction of a sunscreen label ("sunscreen extract").
  Stream<String> analyzeStreamingTokensForSunscreen(
    Uint8List imageBytes,
  ) async* {
    yield* _streamWithPrompt(imageBytes, AppConstants.sunscreenExtractPrompt);
  }

  Stream<String> _streamWithPrompt(Uint8List imageBytes, String prompt) async* {
    final engine = _engine;
    if (engine == null) return;

    _cancelUnloadTimer();
    state = const Generating();

    EngineChat? chat;
    try {
      chat = await engine.createChat();
      chat.addUser(
        prompt,
        media: [LlamaMedia.imageBytes(imageBytes)],
      );

      await for (final event in chat.generate(
        sampler: const SamplerParams(
          temperature: AppConstants.modelTemperature,
          topP: AppConstants.modelTopP,
          topK: AppConstants.modelTopK,
        ),
        maxTokens: AppConstants.maxTokens,
        templateOverride: KnownChatTemplates.gemma,
      )) {
        if (event is TokenEvent) {
          if (event.text.isNotEmpty) yield event.text;
        } else if (event is DoneEvent) {
          break;
        }
      }

      state = const Ready();
      _scheduleUnload();
    } catch (e) {
      state = Failed(_sanitize(e));
    } finally {
      await chat?.dispose();
    }
  }

  Future<bool> isModelInstalled() async {
    return _fileManager.modelFile(AppConstants.modelFilename).existsSync() &&
        _fileManager.modelFile(AppConstants.mmprojFilename).existsSync();
  }

  bool get isReady => state is Ready;

  void _scheduleUnload() {
    _unloadTimer?.cancel();
    _unloadTimer = Timer(const Duration(seconds: _autoUnloadSeconds), () async {
      await _unload();
    });
  }

  void _cancelUnloadTimer() {
    _unloadTimer?.cancel();
    _unloadTimer = null;
  }

  Future<void> _unload() async {
    await _engine?.dispose();
    _engine = null;
    state = const Idle();
  }

  String _sanitize(Object e) => e
      .toString()
      .split('\n')
      .first
      .replaceFirst(RegExp(r'^.*?:\s*'), '')
      .trim();
}

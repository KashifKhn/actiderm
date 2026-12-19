abstract final class AppConstants {
  static const String appName = 'ActiDerm';

  // The Android build runs the fine-tuned MedGemma via llama.cpp
  // (GGUF + mmproj vision projector), mirroring the iOS MLX deployment.
  // Model: https://huggingface.co/zarqankhn/actiderm-medgemma-1.5-4b-gguf
  // Override at build/run time if needed:
  //   flutter run \
  //     --dart-define=ACTIDERM_MODEL_REPO=<user>/<repo> \
  //     --dart-define=ACTIDERM_MODEL_FILE=... \
  //     --dart-define=ACTIDERM_MMPROJ_FILE=... \
  //     --dart-define=HF_TOKEN=hf_xxx
  static const String hfModelRepo = String.fromEnvironment(
    'ACTIDERM_MODEL_REPO',
    defaultValue: 'zarqankhn/actiderm-medgemma-1.5-4b-gguf',
  );
  static const String modelFilename = String.fromEnvironment(
    'ACTIDERM_MODEL_FILE',
    defaultValue: 'actiderm-medgemma-1.5-4b-q4_k_m.gguf',
  );
  static const String mmprojFilename = String.fromEnvironment(
    'ACTIDERM_MMPROJ_FILE',
    defaultValue: 'actiderm-medgemma-1.5-4b-mmproj-f16.gguf',
  );
  static const String hfToken = String.fromEnvironment('HF_TOKEN');

  static String get modelDownloadUrl =>
      'https://huggingface.co/$hfModelRepo/resolve/main/$modelFilename';
  static String get mmprojDownloadUrl =>
      'https://huggingface.co/$hfModelRepo/resolve/main/$mmprojFilename';
  static const String privacyUrl = 'https://actiderm.kashifkhan.dev/privacy';
  static const String termsUrl = 'https://actiderm.kashifkhan.dev/terms';
  static const String shareUrl = 'https://actiderm.kashifkhan.dev/download';
  static const String skinDataDir = 'ActiDermData';
  static const String imagesDir = 'Images';
  static const String pdfsDir = 'PDFs';
  static const String huggingfaceDir = 'huggingface';
  static const int modelAutoUnloadSeconds = 120;
  static const int scanUpdateThresholdDays = 30;
  static const int maxTokens = 2048;

  // Generation parameters mirroring the original Sunny iOS app
  // (MLX GenerateParameters: maxTokens 2048, temperature 0.5, topP 0.95).
  static const double modelTemperature = 0.5;
  static const double modelTopP = 0.95;
  static const int modelTopK = 64;

  // The Sunny fine-tune was trained on these exact short prompts
  // (see dataset mrdbourke/sunny-skin-and-sunscreen-extract-1k -> input_prompt)
  // and emits the JSON object directly. Do NOT send a long schema prompt,
  // the fine-tuned model does not expect one.
  static const String skinExtractPrompt = 'skin extract';
  static const String sunscreenExtractPrompt = 'sunscreen extract';
}

abstract final class PrefsKeys {
  static const String hasCompletedOnboarding = 'hasCompletedOnboarding';
  static const String userAge = 'userAge';
  static const String userSkinType = 'userSkinType';
  static const String userSunExposure = 'userSunExposure';
  static const String userReminderFrequency = 'userReminderFrequency';
  static const String biometricLockEnabled = 'biometricLockEnabled';
}

abstract final class NotificationIds {
  static const String skinCheckReminder = 'skinCheckReminder';
}

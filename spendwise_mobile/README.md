# SpendWise Mobile (Flutter / Dart → Android APK)

This folder contains the complete **Dart / Flutter + Android Kotlin** mobile app that captures real payment notifications on Android using `NotificationListenerService`, posts a SpendWise prompt notification (`SpendWise: New Payment Detected! Tap to categorize`), and lets the user pick a category right away.

## File Tree

```text
spendwise_mobile/
├── pubspec.yaml
├── analysis_options.yaml
├── lib/
│   ├── main.dart
│   ├── models/
│   │   └── payment_models.dart
│   └── services/
│       ├── notification_bridge.dart
│       ├── payment_parser.dart
│       └── storage_service.dart
├── test/
│   └── payment_parser_test.dart
└── android/
    ├── build.gradle.kts
    ├── settings.gradle.kts
    ├── gradle.properties
    └── app/
        ├── build.gradle.kts
        └── src/main/
            ├── AndroidManifest.xml
            ├── res/values/styles.xml
            └── kotlin/com/spendwise/mobile/
                ├── MainActivity.kt
                └── SpendWiseNotificationListenerService.kt
```

## Building the `.apk`

### Option A: Build Locally (Requires Flutter SDK + Java 17 + Android SDK)
1. Install [Flutter SDK](https://docs.flutter.dev/get-started/install/windows) and Android Studio (with Android SDK + platform-tools).
2. Run inside `c:\coursepro\spendwise_mobile`:
   ```bash
   flutter create . --platforms=android
   flutter pub get
   flutter test
   flutter build apk --release
   ```
   *(Note: running `flutter create . --platforms=android` generates `android/local.properties` and the Gradle wrapper `gradlew` without overwriting your `lib/` or custom Kotlin files — verify `AndroidManifest.xml`, `MainActivity.kt`, and `SpendWiseNotificationListenerService.kt` stay intact.)*
3. Your APK will be created at:
   `spendwise_mobile/build/app/outputs/flutter-apk/app-release.apk`

### Option B: Auto-Build APK in Cloud via GitHub Actions (No Android Studio Needed)
1. Push this repo to GitHub.
2. Open the **Actions** tab → **Build SpendWise Android APK** → **Run workflow**.
3. Download the compiled `spendwise-android-apk` artifact (`app-release.apk`) and install it on your Android phone.

## Using Real Notification Detection on Android
1. Install `app-release.apk` on your Android phone.
2. Open **SpendWise** → tap **Enable** on the **Enable Notification Access** card.
3. Grant **SpendWise Payment Detector** access in Android's **Notification Access** settings.
4. Also allow notifications (`POST_NOTIFICATIONS`) for SpendWise so after any Google Pay / PhonePe / Paytm / Bank SMS payment arrives, SpendWise pops a notification: **"SpendWise: New Payment Detected! Tap to categorize"**.

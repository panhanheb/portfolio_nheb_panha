# Release reference

## Flavors and environments

Three flavors, each its own installable app with its own ID, name and backend:

| Flavor | Application ID | Backend |
| --- | --- | --- |
| `dev` | `com.example.app.dev` | development project |
| `staging` | `com.example.app.stg` | staging |
| `prod` | `com.example.app` | production |

```bash
flutter run --flavor dev --dart-define-from-file=env/dev.json
flutter build appbundle --flavor prod --dart-define-from-file=env/prod.json
```

```dart
// lib/core/config/env.dart: values exist only if the build passed them.
abstract final class Env {
  static const apiBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

  static void ensure() {
    if (apiBaseUrl.isEmpty || supabaseUrl.isEmpty) {
      throw StateError('Missing config: build with --dart-define-from-file=env/<flavor>.json');
    }
  }
}
```

- `String.fromEnvironment` only works as `const`. The current flavor is `appFlavor`
  (`package:flutter/services.dart`), null when built without `--flavor`.
- `--dart-define-from-file` takes a JSON or `.env` file of key-value pairs.
- **Dart-defines are not secrets.** They are compiled into the app and can be extracted. Only public
  config goes there: API base URL, Supabase URL and anon key. Anything secret stays on the server.

Android flavors, in `android/app/build.gradle.kts`:

```kotlin
android {
    flavorDimensions += "env"
    productFlavors {
        create("dev") {
            dimension = "env"
            applicationIdSuffix = ".dev"
            resValue("string", "app_name", "Orders Dev")
        }
        create("staging") {
            dimension = "env"
            applicationIdSuffix = ".stg"
            resValue("string", "app_name", "Orders Staging")
        }
        create("prod") {
            dimension = "env"
            resValue("string", "app_name", "Orders")
        }
    }
}
```

Use `android:label="@string/app_name"` in AndroidManifest.xml. On iOS, flavors are shared Xcode
schemes named exactly like the flavor (lowercase), with build configurations such as `Debug-dev`
and `Release-prod`, each with its own bundle ID and display name. Per flavor also: icon, Firebase
or Supabase config, and deep-link domains (see navigation.md).

## Versioning

- `version: 1.4.0+42` in `pubspec.yaml`: `1.4.0` is the version name (Android `versionName`, iOS
  `CFBundleShortVersionString`), `42` the build number (`versionCode`, `CFBundleVersion`).
- Every store upload needs a higher build number. CI sets both:
  `--build-name=1.4.0 --build-number=$BUILD_NUMBER`. Tag the release commit (`v1.4.0+42`).

## Android signing

- Create an upload key once:
  `keytool -genkey -v -keystore ~/upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload`.
  Enroll in Play App Signing: Google keeps the app signing key, you keep the upload key.
- `android/key.properties` holds `storePassword`, `keyPassword`, `keyAlias` and `storeFile` (the
  keystore path; on Windows escape backslashes). **Never commit it or the keystore**: add
  `key.properties`, `*.jks` and `*.keystore` to `.gitignore`.

```kotlin
// android/app/build.gradle.kts
import java.io.FileInputStream
import java.util.Properties

val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(FileInputStream(keystorePropertiesFile))
}

android {
    signingConfigs {
        create("release") {
            keyAlias = keystoreProperties["keyAlias"] as String?
            keyPassword = keystoreProperties["keyPassword"] as String?
            storeFile = keystoreProperties["storeFile"]?.let { file(it) }
            storePassword = keystoreProperties["storePassword"] as String?
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
        }
    }
}
```

Run `flutter clean` after changing signing so cached builds don't hide mistakes. In CI, write the
keystore (base64-decoded) and `key.properties` from the secret store just before the build.

## Obfuscation and symbols

```bash
flutter build appbundle --flavor prod --dart-define-from-file=env/prod.json \
  --obfuscate --split-debug-info=build/symbols/1.4.0+42
```

- Keep the symbols folder for every release (a CI artifact) and upload it to your crash reporter;
  without it, release stack traces are unreadable. Read one locally with
  `flutter symbolize -i trace.txt -d build/symbols/1.4.0+42/app.android-arm64.symbols`.
- Obfuscation renames symbols; it does not protect secrets. Code that depends on type names
  (`runtimeType.toString()`) breaks when obfuscated.

## Building

- Android: `flutter build appbundle --flavor prod ...` writes the `.aab` under
  `build/app/outputs/bundle/`. Upload it to Play Console.
- iOS: `flutter build ipa --flavor prod ...` writes `build/ios/archive/` and `build/ios/ipa/`.
  Upload with Xcode, Transporter or your CI's App Store Connect integration.
- iOS signing: "Automatically manage signing" with your team is enough locally. CI uses an App
  Store Connect API key plus the distribution certificate and profiles from the secret store.

## CI outline

```bash
# Every push and pull request
flutter pub get
dart format --output=none --set-exit-if-changed .
flutter analyze
flutter test

# Release tags, per platform and flavor
flutter build appbundle --flavor prod --dart-define-from-file=env/prod.json \
  --obfuscate --split-debug-info=build/symbols --build-number="$BUILD_NUMBER"
```

- Pin the Flutter SDK version CI uses to the team's version.
- Secrets (keystore, passwords, API keys, service accounts) come from the CI secret store, are
  written to disk only for the build, and are never printed to logs.
- Keep each build's artifact and symbols, labeled with its build number.

## Store release checklist

- [ ] Higher build number; release notes written.
- [ ] Android `targetSdk` meets Play's current requirement. It rises every year: from 31 August
      2026, new apps and updates must target Android 16 (API 36).
- [ ] iOS privacy manifest (`PrivacyInfo.xcprivacy`) declares required-reason APIs your own code
      uses; plugins ship their own. App Store privacy details and Play's Data safety form match
      what the app collects.
- [ ] Only permissions the app uses, with clear purpose strings (`NS...UsageDescription`) on iOS.
- [ ] The prod flavor was tested as a release build on real devices: prod backend, deep links,
      sign-in, payments, push.
- [ ] Crash reports arrive symbolized.
- [ ] Staged rollout on Play (for example 5%, 20%, 50%, 100%) and phased release on the App Store.
      Watch crash-free users and ANRs before widening; halt the rollout on a regression.

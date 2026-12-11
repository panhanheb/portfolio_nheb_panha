---
title: Installation
summary: Install the Flutter SDK on Windows, macOS or Linux, set up Android and iOS toolchains, and run your first app.
---

Setting up Flutter has two parts: the SDK itself, which is the same on every operating system,
and the toolchain for each platform you target. You can build Android apps on Windows, macOS or
Linux. iOS and macOS apps need a Mac with Xcode. The web only needs Chrome.

## Install the Flutter SDK

You need Git first. On Windows, install [Git for Windows](https://git-scm.com/downloads/win). On
macOS, run `xcode-select --install` (it includes Git). On Ubuntu or Debian:

```bash
sudo apt-get update -y
sudo apt-get install -y curl git unzip xz-utils zip libglu1-mesa
```

### Option 1: the VS Code extension

This is the quickest path and the one the Flutter team recommends.

1. In VS Code, install the **Flutter** extension (it also installs the Dart extension).
2. Open the Command Palette (`Ctrl+Shift+P`, or `Cmd+Shift+P` on macOS) and run
   **Flutter: New Project**.
3. When VS Code asks for the SDK, choose **Download SDK**, pick a folder such as
   `C:\Users\<you>\develop` or `~/develop`, and wait for the download.
4. Click **Add SDK to PATH**, then close every terminal and restart VS Code.

See [VS Code](/setup/vs-code) for the editor settings used across these docs.

### Option 2: download the SDK yourself

Download the latest stable bundle for your system from the
[SDK archive](https://docs.flutter.dev/install/archive) and extract it into a folder without
spaces that doesn't need admin rights. On Apple Silicon Macs, pick the ARM64 bundle.

```powershell
# Windows: extract into %USERPROFILE%\develop (use the file name you downloaded)
Expand-Archive -Path "$env:USERPROFILE\Downloads\flutter_windows_<version>-stable.zip" -DestinationPath "$env:USERPROFILE\develop"

# Put Flutter first on your user PATH, then open a new terminal
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
[Environment]::SetEnvironmentVariable('Path', "$env:USERPROFILE\develop\flutter\bin;$userPath", 'User')
```

```bash
# macOS (zsh): extract and add Flutter to PATH
unzip ~/Downloads/flutter_macos_<version>-stable.zip -d ~/develop/
echo 'export PATH="$HOME/develop/flutter/bin:$PATH"' >> ~/.zprofile

# Linux (bash): extract and add Flutter to PATH
tar -xf ~/Downloads/flutter_linux_<version>-stable.tar.xz -C ~/develop/
echo 'export PATH="$HOME/develop/flutter/bin:$PATH"' >> ~/.bashrc
```

Open a new terminal and check that both commands are found:

```bash
flutter --version
dart --version
```

:::warning Don't install into Program Files
On Windows, avoid `C:\Program Files` and other folders that need elevated rights: Flutter writes
into its own folder when it updates. If `flutter.bat` is missing after you extract the zip, your
antivirus quarantined it; trust the folder and extract again.
:::

## Check your setup with flutter doctor

`flutter doctor` checks the SDK, your editors and every platform toolchain, and tells you what
is missing:

```bash
flutter doctor
```

A `[✓]` next to **Flutter** and next to the platforms you plan to target is enough. You can
ignore `[!]` for Xcode or Android Studio until you build for that platform.

:::tip
Run `flutter doctor -v` when something fails. The verbose output shows the exact paths and
versions Flutter found, which is usually all you need to spot a wrong SDK location.
:::

## Set up Android

1. Install the latest stable [Android Studio](https://developer.android.com/studio).
2. Open **More Actions > SDK Manager**. On **SDK Platforms**, install the latest API level.
3. On **SDK Tools**, install **Android SDK Build-Tools**, **Android SDK Command-line Tools**,
   **Android Emulator** and **Android SDK Platform-Tools**.
4. Accept the Android licenses from a terminal.

```bash
flutter doctor --android-licenses

# Only if Flutter can't find the SDK on its own
flutter config --android-sdk <path-to-android-sdk>
```

Create an emulator in **More Actions > Virtual Device Manager**: click **+**, pick a phone, download
a system image (x86_64 on Intel and AMD machines, ARM on Apple Silicon) and set graphics
acceleration to a **Hardware** option. For a physical phone, turn on **Developer options** and
**USB debugging**, then accept the prompt when you plug it in.

## Set up iOS and macOS

On a Mac, install Xcode from the App Store, then point the command-line tools at it, accept the
license and download the iOS platform:

```bash
sudo sh -c 'xcode-select -s /Applications/Xcode.app/Contents/Developer && xcodebuild -runFirstLaunch'
sudo xcodebuild -license
xcodebuild -downloadPlatform iOS

# CocoaPods, used by plugins with native iOS or macOS code
brew install cocoapods

# Open a simulator (Xcode 27 and later: open -a DeviceHub)
open -a Simulator
```

Flutter also supports Swift Package Manager, but many plugins still ship only CocoaPods specs, so
keep CocoaPods installed. To run on your own iPhone, connect it by USB, tap **Trust**, turn on
**Developer Mode** in **Settings > Privacy & Security**, and sign the app with your Apple ID in
Xcode (a free account is enough for testing).

## Run the app

List the emulators and devices Flutter can see, start one, and run your project on it:

```bash
# Start an Android emulator or the iOS simulator
flutter emulators
flutter emulators --launch <emulator_id>

# Pick a device and run (use -d chrome for the web)
flutter devices
flutter run -d <device_id>
```

While the app runs, press `r` in the terminal for hot reload, `R` for hot restart and `q` to quit.
Hot reload keeps the current state; hot restart starts the app again from `main()`.

## Keep Flutter up to date

Stay on the stable channel and upgrade deliberately, then check the toolchains again:

```bash
flutter channel stable
flutter upgrade
flutter doctor
```

Commit `pubspec.lock` for apps so everyone builds with the same package versions, and upgrade
Flutter on a branch so you can review the changes first (see [Git workflow](/git/workflow)).
Next, learn the building blocks in [Widgets](/flutter/widgets).

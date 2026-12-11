---
title: Introduction
summary: What Flutter is, how to create and run your first app, and how the Flutter pages of these docs fit together.
---

Flutter is Google's open-source UI toolkit for building apps for Android, iOS, the web and
desktop from one Dart codebase. These pages cover what you need to ship a real app with it:
setting up your machine, building UI from widgets, managing state with Cubit and BLoC, routing
with go_router and structuring the code so it stays easy to change.

## What is Flutter?

Flutter draws every pixel itself with its own rendering engine instead of wrapping the
platform's native controls. The same widget looks and behaves the same on a Pixel, an iPhone and
in a browser, and you control every detail of it. You write the app in
[Dart](/dart/introduction), which compiles to native machine code for mobile and desktop
releases, to JavaScript or WebAssembly for the web, and runs on a fast development VM while you
work.

The whole UI is a tree of widgets: small, immutable descriptions of what the screen should look
like for the current state. When the state changes, Flutter rebuilds the affected widgets and
updates only what differs on screen. During development, hot reload injects your code changes
into the running app in about a second, without losing the screen you are on.

## Getting started

:::steps
1. **Install Flutter**
   Download the Flutter SDK, add its `bin` folder to your PATH and run `flutter doctor`.
2. **Create a new project**
   Generate a starter app with `flutter create my_app`, then move into its folder.
3. **Run the app**
   Start an emulator or connect a device, then run `flutter run`.

```bash
# Check that the SDK and toolchains are ready
flutter doctor

# Create a new project
flutter create my_app
cd my_app

# Run it on the connected device or emulator
flutter run
```
:::

Project names use lowercase letters, digits and underscores (`my_app`, not `my-app`), because
the name becomes a Dart package name. The full setup for Windows, macOS and Linux, including
Android Studio and Xcode, is on the [Installation](/flutter/installation) page.

## Core concepts

:::cards
- :download: [Installation](/flutter/installation) Install the SDK, the Android and iOS toolchains and an emulator.
- :layers: [Widgets](/flutter/widgets) The building blocks of Flutter UI: layout, lists, keys and theming.
- :bolt: [State management](/flutter/state-management) Local state with setState, shared state with Cubit and BLoC.
- :alt_route: [Navigation](/flutter/navigation) Routes, parameters, tabs and auth redirects with go_router.
- :deployed_code: [Architecture](/flutter/architecture) Layers, repositories, typed errors and dependency injection.
:::

## Project structure

`flutter create` gives you one `lib/main.dart`. As soon as the app has more than a couple of
screens, organize `lib/` by feature, with the same three layers inside every feature:

```text
my_app/
  lib/
    main.dart              # bootstrap: config, Supabase, dependencies, runApp
    app.dart               # MaterialApp.router, themes, localization
    core/                  # shared code: router, theme, network, errors, utils
    features/
      orders/
        data/              # DTOs, data sources, repository implementation
        domain/            # entities and the repository interface
        presentation/      # cubits, pages and widgets
      profile/
        data/
        domain/
        presentation/
  test/                    # mirrors lib/
  env/                     # dev.json and prod.json for --dart-define-from-file
  android/  ios/  web/     # platform projects, edited only for native settings
  pubspec.yaml             # dependencies, assets and the app version
```

- **Features never import each other's internals.** Shared code moves to `lib/core/`.
- **`pubspec.yaml`** lists your packages. Add one with `flutter pub add <package>` instead of
  editing versions by hand.
- **Build-time config** such as the API URL comes from
  `flutter run --dart-define-from-file=env/dev.json`. Only public values go there: anything in the
  app can be read by its users.

The [Architecture](/flutter/architecture) page explains what goes in each layer and why, and
[Project Structure](/project-structure/flutter-app) shows a complete app tree.

## Next steps

- [Installation](/flutter/installation): set up the SDK, an emulator and a device.
- [Widgets](/flutter/widgets): build your first screens.
- [Dart basics](/dart/basics): the language features you use in every Flutter file.
- [Supabase](/supabase/introduction): add a backend with auth, a database and storage.

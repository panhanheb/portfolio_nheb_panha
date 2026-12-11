---
title: Introduction
summary: What Dart is, how to write and run your first program, and why Flutter is built on it.
---

Dart is the language you write Flutter apps in. It is typed, compiles both to native code and to
the web, and has sound null safety, async/await and pattern matching built in. These pages cover
the parts of the language you use every day in a Flutter codebase.

## What is Dart?

Dart is an open-source, general-purpose language from Google. Its syntax looks familiar if you
know Java, C#, Kotlin or TypeScript: classes, generics, closures and `async` functions, with type
inference so you rarely write types for local variables. Its type system is sound, so a variable
declared as `String` really holds a `String` at runtime, and null safety is checked before your
program ever runs.

The same code runs in several ways. During development it runs on the Dart VM with a just-in-time
compiler, which makes hot reload possible. For release it compiles ahead of time to native ARM or
x64 machine code, or to JavaScript and WebAssembly for the browser. You can also write
command-line tools and servers in plain Dart.

## Getting started

:::steps
1. **Install the Dart SDK**
   Dart comes with Flutter, so `dart` is already on your PATH if you installed Flutter.
2. **Create a project**
   Generate a console app with `dart create`, then move into its folder.
3. **Run the program**
   Start it with `dart run`, then edit `bin/hello_dart.dart` and run it again.

```bash
# Check the SDK that ships with Flutter
dart --version

# Create a console app
dart create -t console hello_dart
cd hello_dart

# Run it
dart run
```
:::

If you only need Dart without Flutter, install the standalone SDK from
[dart.dev](https://dart.dev/get-dart). To try a snippet without installing anything, paste it
into [DartPad](https://dartpad.dev).

## Core concepts

:::cards
- :data_object: [Basics](/dart/basics) Variables, types, functions, collections, classes, records and patterns.
- :shield: [Null safety](/dart/null-safety) Nullable types, the null-aware operators, late and required.
- :schedule: [Async programming](/dart/async) Futures, async/await, streams and isolates for heavy work.
:::

## Why Dart for Flutter

- **Fast development loop.** The JIT compiler lets Flutter swap new code into a running app with
  hot reload, keeping the screen and its state.
- **Fast releases.** Ahead-of-time compilation gives native startup and steady frame times, with
  no interpreter or JavaScript bridge between your code and the engine.
- **UI as code.** Named parameters, trailing commas, collection `if` and `for`, and `const`
  constructors make a widget tree read like a layout file, without a separate markup language.
- **Safe by default.** Sound null safety and exhaustive `switch` over sealed classes catch whole
  classes of bugs at compile time, such as a forgotten loading or error state.
- **One thread for UI, isolates for heavy work.** Code runs on an event loop, so you never lock a
  widget with a mutex. CPU-heavy jobs move to another isolate (see [Async](/dart/async)).

## Everyday tools

The `dart` command does more than run code. Run these before every commit; in a Flutter project,
`flutter analyze` and `flutter test` do the same job as the analyze and test commands.

```bash
# Format the code
dart format .

# Static analysis: errors, warnings and lints
dart analyze

# Apply the automatic fixes the analyzer suggests
dart fix --apply

# Add a package and run the tests
dart pub add http
dart test
```

Lint rules live in `analysis_options.yaml`. Start from the recommended set and tighten it as the
project grows:

```yaml
include: package:lints/recommended.yaml

linter:
  rules:
    prefer_final_locals: true
    unawaited_futures: true
```

## Next steps

- [Basics](/dart/basics): the syntax you need for your first Flutter screens.
- [Null safety](/dart/null-safety): read and write nullable code with confidence.
- [Async programming](/dart/async): Futures, streams and isolates.
- [Flutter](/flutter/introduction): put the language to work in an app.

---
title: Introduction
summary: What C++ is good for, how to build and run your first program with g++, clang++ or CMake, and where it fits next to Dart and Flutter.
---

C++ runs underneath most of the software you use without noticing: browsers, game engines, databases,
the Flutter engine itself and the runtimes that execute AI models. These pages cover C++ the way you
write it today: C++20 as the baseline, a CMake-based toolchain, and the standard library before any
third-party code.

## What is C++?

C++ is a compiled, statically typed language that gives you direct control over memory and hardware
while still offering high-level tools: classes, templates, lambdas and a large standard library. Your
code compiles ahead of time to native machine code, so there is no virtual machine or garbage collector
between your program and the CPU. That is where both its speed and its sharp edges come from: you
decide when memory is allocated and freed, and mistakes such as reading freed memory are undefined
behavior rather than a clean exception.

The language is an ISO standard with a new edition every three years. C++11 started the "modern" era,
C++17 and C++20 are what most projects target now, and C++23 adds smaller conveniences. Compilers
implement each edition at their own pace, so which features you can use depends on the compilers you
support. The [toolchain page](/cpp/toolchain) shows how to pin that down.

## Getting started

:::steps
1. **Install a compiler and CMake**
   On Linux, install GCC or Clang from your package manager. On macOS, the Xcode command line tools give you Apple Clang. On Windows, install the Build Tools for Visual Studio (MSVC) or MSYS2 for GCC. Add CMake on every platform.
2. **Write hello.cpp**
   Create a folder with the `hello.cpp` and `CMakeLists.txt` files shown below.
3. **Build and run it**
   Compile a single file directly with `g++` or `clang++`, or let CMake generate the build so the same commands work on every machine.

```bash
# Linux (Debian/Ubuntu): compiler, debugger and CMake
sudo apt install build-essential gdb cmake

# macOS: Apple Clang, then CMake with Homebrew
xcode-select --install
brew install cmake

# Build one file directly (use clang++ the same way)
g++ -std=c++20 -Wall -Wextra -Wpedantic -g hello.cpp -o hello
./hello

# Or build with CMake
cmake -S . -B build
cmake --build build
./build/hello
```
:::

The program from step 2:

```cpp
#include <iostream>
#include <string>
#include <vector>

int main() {
    const std::vector<std::string> compilers{"GCC", "Clang", "MSVC"};
    for (const auto& name : compilers) {
        std::cout << "Hello from " << name << "!\n";
    }
}
```

And the smallest useful `CMakeLists.txt` next to it:

```cmake
cmake_minimum_required(VERSION 3.25)
project(hello LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_executable(hello hello.cpp)
```

:::note Windows
In the "Developer PowerShell for VS" window, `cl /std:c++20 /EHsc /W4 hello.cpp` builds the file with
MSVC. With the Visual Studio generator, CMake puts the program in `build\Debug\hello.exe`.
:::

## Core concepts

:::cards
- :build: [Toolchain](/cpp/toolchain) Compilers, CMake and presets, vcpkg, warnings, sanitizers, debugging and clang-format.
- :code: [Modern C++](/cpp/modern-cpp) RAII, smart pointers, move semantics, the standard library, ranges, concepts and std::format.
:::

A few ideas shape everything else, especially if you come from Dart:

- **Value semantics.** `auto b = a;` copies the whole object, including a vector with a million
  elements. Dart copies a reference. In C++ you choose: copy, move (`std::move`) or borrow (`const T&`).
- **Deterministic lifetimes.** An object is destroyed the moment it goes out of scope. That is what
  RAII builds on: a file, lock or buffer releases itself in its destructor.
- **Headers and translation units.** Each `.cpp` file compiles on its own; `#include` pastes
  declarations in, and the linker joins the results. C++20 modules exist, but most libraries still
  ship headers, so start with headers.
- **Undefined behavior.** Out-of-bounds access, signed overflow and dangling references are not
  checked by default. Warnings and sanitizers catch most of them during development.

## When to use it

Reach for C++ when you need predictable speed or access to native code:

- Image, audio and video processing, or running AI models with ONNX Runtime or llama.cpp.
- Reusing an existing C or C++ library (SQLite, OpenCV, a vendor SDK) from a Flutter app.
- Games, simulations, embedded devices and command-line tools that must start instantly.

For an API, an admin dashboard or a CRUD app, Laravel, Nuxt or Supabase get you there faster with
fewer ways to crash. Measure first: a slow Dart loop is often fixed by a better algorithm, not a
rewrite.

## How it fits with Flutter

Flutter calls native code through `dart:ffi`. The FFI calls C functions, so you expose a small C API
from your C++ code with `extern "C"` and keep classes, templates and exceptions behind it. The
`flutter create --template=plugin_ffi` template sets up the native build for every platform.

```cpp
#include <cstdint>

// Exported with C linkage so Dart can look it up by name.
// On Windows, also mark it __declspec(dllexport).
extern "C" std::int32_t sum(std::int32_t a, std::int32_t b) noexcept {
    return a + b;
}
```

```dart
import 'dart:ffi';

typedef SumNative = Int32 Function(Int32, Int32);
typedef SumDart = int Function(int, int);

final lib = DynamicLibrary.open('libnative_math.so');
final sum = lib.lookupFunction<SumNative, SumDart>('sum');
```

Never let an exception cross the C boundary: catch it inside and return an error code. See
[Dart](/dart/introduction) for the language side and [Flutter architecture](/flutter/architecture) for
where a native service belongs in the app.

## Next steps

- [Toolchain](/cpp/toolchain): set up compilers, CMake presets, vcpkg, warnings and sanitizers.
- [Modern C++](/cpp/modern-cpp): write code that manages memory for you.
- [Dockerfile](/docker/dockerfile): build your C++ project in a reproducible image for CI.
- [cppreference.com](https://en.cppreference.com/): the reference for the language and standard library.

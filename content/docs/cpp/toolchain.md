---
title: Toolchain
summary: Set up GCC, Clang or MSVC with CMake presets and vcpkg, then turn on warnings, sanitizers, a debugger and clang-format.
---

A C++ toolchain is a compiler, a build system, a package manager and a few checking tools. This page
sets up one that works the same on Windows, macOS and Linux: CMake with presets, vcpkg for
libraries, strict warnings, sanitizers in debug builds and clang-format for style.

## Compilers

You will meet three compilers. Most projects build with at least two of them in CI, because each one
catches different mistakes.

| Compiler | Platforms | Install |
| --- | --- | --- |
| GCC (`g++`) | Linux, Windows via MSYS2 | `sudo apt install build-essential`, or `pacman -S mingw-w64-ucrt-x86_64-gcc` in MSYS2 |
| Clang (`clang++`) | Linux, macOS, Windows | `xcode-select --install` on macOS, `sudo apt install clang`, LLVM installer on Windows |
| MSVC (`cl`) | Windows | Build Tools for Visual Studio, workload "Desktop development with C++" |

On Windows, MSVC is the default choice: it matches the Windows SDK and most prebuilt libraries, and
the Build Tools install it without the full IDE. Open "Developer PowerShell for VS" from the Start
menu so `cl`, `link` and the SDK paths are set:

```powershell
# CMake and LLVM (clang, clang-format, clang-tidy) with winget
winget install Kitware.CMake
winget install LLVM.LLVM
# In Developer PowerShell for VS: compile and run one file with MSVC
cl /std:c++20 /EHsc /W4 hello.cpp
.\hello.exe
```

Before relying on a C++20 or C++23 feature, check the
[compiler support table](https://en.cppreference.com/w/cpp/compiler_support) for every compiler you ship with.

## CMake basics

CMake does not build anything itself: it generates build files for Ninja, Make or Visual Studio. Write
it in terms of targets (a library or an executable) and attach settings to each target with the
`target_*` commands, never with global flags.

```cmake
cmake_minimum_required(VERSION 3.25)
project(my_app VERSION 0.1.0 LANGUAGES CXX)

# A library with the app's logic, so tests can link it too
add_library(core src/core/geometry.cpp)
target_include_directories(core PUBLIC include)
target_compile_features(core PUBLIC cxx_std_20)

add_executable(my_app src/main.cpp)
target_link_libraries(my_app PRIVATE core)
```

`PUBLIC` settings pass on to whatever links the target; `PRIVATE` ones stay inside it. Always build
out of source, in a `build/` folder you add to `.gitignore`.

### Presets

Instead of remembering `-G Ninja -DCMAKE_BUILD_TYPE=Debug ...`, commit a `CMakePresets.json`:

```json
{
  "version": 6,
  "configurePresets": [
    {
      "name": "debug",
      "generator": "Ninja",
      "binaryDir": "${sourceDir}/build/debug",
      "toolchainFile": "$env{VCPKG_ROOT}/scripts/buildsystems/vcpkg.cmake",
      "cacheVariables": {
        "CMAKE_BUILD_TYPE": "Debug",
        "CMAKE_EXPORT_COMPILE_COMMANDS": "ON"
      }
    },
    { "name": "release", "inherits": "debug", "binaryDir": "${sourceDir}/build/release",
      "cacheVariables": { "CMAKE_BUILD_TYPE": "Release" } }
  ],
  "buildPresets": [
    { "name": "debug", "configurePreset": "debug" },
    { "name": "release", "configurePreset": "release" }
  ]
}
```

```bash
# Configure and build with presets (cmake --list-presets shows them all)
cmake --preset debug
cmake --build --preset debug
```

Presets version 6 needs CMake 3.25 or newer. The `toolchainFile` line is for vcpkg (next section);
remove it if you don't use vcpkg. Machine-specific settings go in a git-ignored
`CMakeUserPresets.json`. On Windows, run Ninja builds from Developer PowerShell so CMake finds MSVC.

## Packages with vcpkg

vcpkg builds libraries from source for your compiler and hands them to CMake. Dependencies live in a
`vcpkg.json` file in your project, and the preset's `toolchainFile` line connects vcpkg to CMake.

```bash
# One time: get vcpkg (use bootstrap-vcpkg.bat on Windows)
git clone https://github.com/microsoft/vcpkg.git
cd vcpkg && ./bootstrap-vcpkg.sh
export VCPKG_ROOT="$PWD"
export PATH="$VCPKG_ROOT:$PATH"
# In your project: create vcpkg.json and add a library
vcpkg new --application
vcpkg add port fmt
```

```cmake
find_package(fmt CONFIG REQUIRED)
target_link_libraries(my_app PRIVATE fmt::fmt)
```

The next `cmake --preset debug` installs `fmt`. Commit `vcpkg.json` and `vcpkg-configuration.json`,
whose baseline pins library versions for everyone. Conan and CMake's `FetchContent` are alternatives.

## Warnings

Warnings are free bug reports. Turn them up on your own targets and make them errors in CI:

```cmake
if(MSVC)
  target_compile_options(my_app PRIVATE /W4 /permissive-)
else()
  target_compile_options(my_app PRIVATE -Wall -Wextra -Wpedantic -Wconversion -Wshadow)
endif()
```

`-Wall` is not all warnings: `-Wextra` and `-Wpedantic` add many useful ones, and `-Wconversion` flags
silent narrowing such as `double` to `int`. In CI, configure with
`-DCMAKE_COMPILE_WARNING_AS_ERROR=ON` (CMake 3.24 or newer) instead of hard-coding `-Werror` or `/WX`,
so a new compiler version can't break local builds.

## Sanitizers

Sanitizers stop the program at the first memory or undefined-behavior bug, with a stack trace. Use
them in debug builds and in CI tests.

```cmake
option(ENABLE_SANITIZERS "Build with AddressSanitizer and UBSan" OFF)
if(ENABLE_SANITIZERS AND NOT MSVC)
  target_compile_options(my_app PRIVATE -fsanitize=address,undefined -fno-omit-frame-pointer)
  target_link_options(my_app PRIVATE -fsanitize=address,undefined)
endif()
```

- **AddressSanitizer** (`address`, or `/fsanitize=address` on MSVC): out-of-bounds access, use after
  free, leaks on Linux.
- **UndefinedBehaviorSanitizer** (`undefined`): signed overflow, bad shifts, misaligned pointers.
- **ThreadSanitizer** (`-fsanitize=thread`): data races. It can't be combined with ASan: use its own build.

This bug runs "fine" without ASan and is reported as `heap-use-after-free` with it:

```cpp
std::vector<int> values{1, 2, 3};
int& first = values[0];
values.push_back(4);  // may reallocate and free the old buffer
return first;         // reads freed memory
```

## Debugging

Debug builds keep symbols (`-g`, or `/Zi` with MSVC) and skip optimizations, so the debugger can
show every variable. The command-line debuggers are GDB on Linux and LLDB on macOS:

```bash
# GDB: break main, run, next, step, print value, bt (backtrace), quit
gdb ./build/debug/my_app
# LLDB: b main, r, n, s, p value, bt, q
lldb ./build/debug/my_app
```

Day to day, debug in an editor. In VS Code, the C/C++ and CMake Tools extensions read your presets,
build, and debug the selected target (see [VS Code setup](/setup/vs-code)); Visual Studio opens a CMake
folder directly. `compile_commands.json` gives clangd and clang-tidy the exact flags of every file.

## Formatting and linting

clang-format ends style debates. Put a `.clang-format` file at the project root:

```yaml
BasedOnStyle: LLVM
IndentWidth: 4
ColumnLimit: 100
```

```bash
# Format files in place
clang-format -i src/*.cpp include/my_app/*.hpp
# In CI: fail when a file is not formatted
clang-format --dry-run --Werror src/*.cpp include/my_app/*.hpp
# Static analysis with the flags from compile_commands.json
clang-tidy -p build/debug src/main.cpp
```

Format on save in your editor and check formatting in a [GitHub Actions](/git/github-actions) job, so
unformatted code never reaches review. Next, put the toolchain to work with [modern C++](/cpp/modern-cpp).

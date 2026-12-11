---
name: cpp-ai-development
description: Write fast, memory-safe modern C++ (C++20) for AI inference and data pipelines - CMake project setup, ONNX Runtime or llama.cpp integration, tensor pre/post-processing, threading, SIMD-friendly loops, benchmarking and sanitizers. Use when building or optimizing a C++ inference engine, porting a Python model pipeline to C++, or reviewing C++ AI code for correctness and performance.
license: MIT
metadata:
  version: "1.0.0"
  author: Nheb Panha
  category: AI & Machine Learning
  tags: c++, onnx runtime, llama.cpp, cmake, performance, inference
---

# C++ for AI inference

Turn a trained model into a fast, reliable C++ component. Correctness first (match the Python
reference outputs), then measure, then optimize the hot path.

## When to use

- Embedding model inference (ONNX Runtime, llama.cpp/ggml, LibTorch) in a C++ app or service.
- Porting Python pre/post-processing (resize, normalize, tokenize, NMS, softmax) to C++.
- Profiling or speeding up an existing C++ inference path.

## Workflow

1. **Pin the reference.** Export the model (e.g. `torch.onnx.export` with opset >= 17) and save
   a few input/output pairs from Python as `.npy`/binary fixtures. These are your tests.
2. **Set up CMake** (below) with warnings as errors in CI, sanitizers in debug builds.
3. **Load the model once** and reuse the session; create sessions at startup, not per request.
4. **Port pre-processing** exactly: same resize interpolation, channel order (RGB vs BGR),
   layout (NCHW vs NHWC), normalization constants and dtype.
5. **Compare outputs** with the fixtures using a tolerance (`max_abs_diff < 1e-4` for fp32).
6. **Benchmark** with warm-up runs and report p50/p95 latency and throughput.
7. **Optimize** only what the profiler shows: threading, batching, memory reuse, quantization.

## CMake skeleton

```cmake
cmake_minimum_required(VERSION 3.24)
project(infer LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(infer src/main.cpp src/preprocess.cpp src/model.cpp)
target_compile_options(infer PRIVATE
  $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall -Wextra -Wpedantic -Wconversion>
  $<$<CXX_COMPILER_ID:MSVC>:/W4 /permissive->)

option(ENABLE_SANITIZERS "ASan + UBSan" OFF)
if(ENABLE_SANITIZERS AND NOT MSVC)
  target_compile_options(infer PRIVATE -fsanitize=address,undefined -fno-omit-frame-pointer)
  target_link_options(infer PRIVATE -fsanitize=address,undefined)
endif()

find_package(onnxruntime REQUIRED)  # or FetchContent / vcpkg
target_link_libraries(infer PRIVATE onnxruntime::onnxruntime)
```

## Rules

- **RAII for everything:** sessions, buffers, file handles. No naked `new`/`delete`; use
  `std::unique_ptr`, `std::vector`, `std::span` for views.
- **Bounds and sizes:** use `std::size_t` for sizes, check dimensions from model metadata before
  indexing; never trust input shapes from the network.
- **No copies in the hot path:** preallocate input/output tensors and reuse them; pass by
  `std::span<const float>`.
- **Threading:** set intra-op threads explicitly; do not oversubscribe (inference threads x
  worker threads <= cores). One session can serve concurrent `Run` calls in ONNX Runtime.
- **Errors:** convert library errors to your own error type at the boundary; return
  `std::expected<T, Error>` (C++23) or a small `Result` type; no exceptions across C APIs.
- **Determinism for tests:** fixed seeds, fixed thread counts when comparing outputs.
- **Model files are untrusted input** when they come from users: validate size, hash and
  expected input/output names before loading.

## ONNX Runtime example

```cpp
Ort::Env env{ORT_LOGGING_LEVEL_WARNING, "infer"};
Ort::SessionOptions opts;
opts.SetIntraOpNumThreads(4);
opts.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_ALL);
Ort::Session session{env, L"model.onnx", opts}; // use a char path on Linux/macOS

std::array<int64_t, 4> shape{1, 3, 224, 224};
std::vector<float> input(1 * 3 * 224 * 224);
preprocess(image, input);  // resize, RGB, normalize, NCHW

auto mem = Ort::MemoryInfo::CreateCpu(OrtArenaAllocator, OrtMemTypeDefault);
auto tensor = Ort::Value::CreateTensor<float>(mem, input.data(), input.size(), shape.data(), shape.size());
const char* inNames[] = {"input"};
const char* outNames[] = {"logits"};
auto out = session.Run(Ort::RunOptions{nullptr}, inNames, &tensor, 1, outNames, 1);
const float* logits = out[0].GetTensorData<float>();
```

## Performance checklist

- [ ] Release build with `-O3 -march=native` (or a portable baseline for distributed binaries).
- [ ] Warm-up runs excluded from timing; p50/p95 reported.
- [ ] Pre-processing vectorizes (contiguous loops, no virtual calls per pixel).
- [ ] Batching tested where latency allows; quantized (int8/fp16) model compared against fp32.
- [ ] Peak memory measured; no per-request allocations in steady state.

## Done when

- Outputs match the Python fixtures within tolerance.
- ASan/UBSan debug run is clean; CI builds with warnings as errors.
- Benchmarks are recorded in the README with hardware and settings.

# Performance reference

## Measure first, in profile mode

- Measure only in **profile mode on a real device** (`flutter run --profile`). Debug mode is far
  slower, and emulators and simulators don't run profile mode. Include a low-end Android phone.
- Frame budget: about 16 ms per frame at 60 Hz and 8 ms at 120 Hz, for both the UI thread
  (build, layout) and the raster thread (painting on the GPU).
- Fix the slowest real flow first (cold start, the main list, checkout) and compare numbers before
  and after each change. Don't optimize what you haven't measured.

## DevTools

- **Performance view:** the frame chart shows UI and raster time per frame and flags janky frames;
  open a slow frame's timeline to see what ran. Rendering toggles there help find causes: disable
  opacity layers, or checkerboard offscreen layers to spot `saveLayer` calls.
- **Rebuilds:** "Track widget builds" adds each `build()` to the timeline, and Rebuild Stats counts
  rebuilds per widget. Rebuild tracking needs a debug build: find rebuilds in debug, time in profile.
- **Memory view:** heap that keeps growing after you leave a screen means a leak (undisposed
  controllers, stream subscriptions, realtime channels).
- **Inspector, "Highlight oversized images":** flags images decoded larger than they are shown.
- **App Size tool:** opens the analysis file written by `--analyze-size` (see below).

## Rebuilds

- `const` constructors everywhere you can; they let Flutter skip whole subtrees.
- Rebuild only what changed: `BlocSelector`, `buildWhen`, `context.select`. Push state down into
  small widgets, and split big `build()` methods into widget classes, not helper methods.
- Never create long-lived objects in `build()`: `FutureBuilder(future: repo.load())` starts a new
  request on every rebuild. Create futures, controllers and streams in the cubit or `initState`.
- In animations, pass the static subtree as `AnimatedBuilder`'s `child` so it isn't rebuilt each tick.

## Painting

- `saveLayer` (an offscreen render target) is expensive, especially on mobile GPUs. `Opacity`,
  `ShaderMask`, `ColorFilter` and `Clip.antiAliasWithSaveLayer` can trigger it.
- Don't animate an `Opacity` widget: use `AnimatedOpacity` or `FadeTransition`, `FadeInImage` for
  images, and a semi-transparent color for simple shapes.
- Avoid clipping and `BackdropFilter` blurs inside animations and long lists; measure if you must.
- `RepaintBoundary` isolates a part that repaints often (an animation, a ticker) from a static
  rest. It costs memory, so add it where profiling shows repaints spreading, not everywhere.

## Lists

- Long lists are lazy: `ListView.builder` or slivers, never a `Column` of hundreds of children.
- Rows of equal height: set `itemExtent` or `prototypeItem` (one or the other); known varying
  heights: `itemExtentBuilder`. Scrolling and jumps get cheaper.
- Avoid `shrinkWrap: true` on long lists: it lays out every child. Use a `CustomScrollView` with
  slivers to combine headers, grids and lists.

## Images

- Decode at display size with `cacheWidth`/`cacheHeight` in physical pixels
  (logical size x `MediaQuery.devicePixelRatioOf(context)`), or request the right size from the
  server or CDN. On the web these are ignored for network images.
- `precacheImage` the hero image of the next screen to avoid a blank frame.
- Cache network images (`cached_network_image`) and serve WebP or AVIF.

## Heavy work off the UI thread

Large JSON, image processing, crypto and big sorts go to `Isolate.run` (or `compute`, which also
works on the web but runs on the main thread there). See networking.md for parsing responses.

## Shader jank and Impeller

- Impeller is the default renderer on iOS and on Android API 29+ (Flutter 3.27 and later). It
  compiles its shaders when the engine is built, so first-run animation jank from shader
  compilation is largely gone. Devices without Vulkan fall back to the legacy OpenGL renderer;
  profile on one if your users have them.
- SkSL warm-up (`--bundle-sksl-path`) belongs to the old Skia path; recent Flutter releases have
  removed SkSL bundling from mobile builds. Don't add it to new projects.
- `flutter run --no-enable-impeller` is for debugging only; the opt-out is planned to go away.

## Startup

- Do the minimum before `runApp`: bindings, Supabase and DI, reading the session. Start analytics,
  remote config and non-critical plugins after the first frame.
- Show cached data on the first screen, then refresh.
- Measure in profile mode: the DevTools CPU profiler has an app start-up profile (Dart VM start to
  first frame), and `WidgetsBinding.instance.waitUntilFirstFrameRasterized` completes at the first frame.

## App size

- Measure: `flutter build appbundle --analyze-size` (also `apk --analyze-size --target-platform
  android-arm64` or `ios --analyze-size`), then open the JSON in DevTools' App Size tool and diff
  two builds.
- Release builds use `--split-debug-info` (see release.md); it removes debug symbols from the app.
- Upload an App Bundle to Play: Play serves each device only its ABI and density.
  `flutter build apk --split-per-abi` is only for APKs distributed outside Play.
- Biggest wins are usually assets (resize, compress, drop unused files and fonts) and unused
  packages. Deferred components (Android and web only) can split off large, rarely used features.

## Checklist

- [ ] Measured in profile mode on a low-end Android phone and an older iPhone.
- [ ] Main flows have no frames over budget in the DevTools frame chart.
- [ ] No widget rebuilds on every frame or scroll without a reason.
- [ ] No animated `Opacity`, no needless `saveLayer`; `RepaintBoundary` only where measured.
- [ ] Long lists are lazy, use fixed extents where possible, and never `shrinkWrap`.
- [ ] Images decoded at display size; "Highlight oversized images" shows nothing.
- [ ] Large JSON is parsed in an isolate.
- [ ] Nothing non-essential runs before the first frame.
- [ ] App size measured with `--analyze-size` for each release.

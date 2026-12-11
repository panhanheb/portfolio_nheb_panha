---
name: flutter-development
description: Build production Flutter apps the way Nheb Panha ships them - feature-first folders, BLoC/Cubit state, a repository layer over Supabase or REST, offline caching, typed errors, theming and tests. Use when creating a new Flutter app or feature, adding a screen, wiring an API, choosing state management, or reviewing Flutter/Dart code for structure and performance.
license: MIT
metadata:
  version: "1.3.0"
  author: Nheb Panha
  category: Mobile Development
  tags: flutter, dart, bloc, supabase, mobile, testing
  featured: "true"
---

# Flutter development

Build Flutter apps that stay easy to change after the first release: clear layers, predictable
state, typed errors and tests on the logic that matters. These rules come from shipping the
RED ANT Express customer, merchant and driver apps.

## When to use

- Starting a new Flutter app or adding a feature to an existing one.
- Wiring a screen to an API (Supabase, REST, GraphQL).
- Choosing or reviewing state management.
- Reviewing Flutter code for structure, performance or testability.

For deeper detail, read the files in `references/` only when the task needs them:

- `references/architecture.md` - folder layout, layers and dependency rules.
- `references/state-management.md` - BLoC/Cubit patterns, events, side effects.
- `references/testing.md` - unit, bloc, widget and golden tests.
- `references/navigation.md` - go_router setup, tabs that keep state, auth redirects, deep links, back handling.
- `references/networking.md` - dio client, token refresh, errors to `AppFailure`, JSON models, retries.
- `references/performance.md` - profiling with DevTools, rebuilds, painting, lists, images, startup, app size.
- `references/release.md` - flavors, signing, versioning, obfuscation, CI and the store checklist.

## Workflow

1. **Read the project first.** Check `pubspec.yaml` (Flutter/Dart SDK, state library, router),
   `analysis_options.yaml` and one existing feature. Follow what is there before adding anything new.
2. **Plan the feature as layers:** `data` (DTOs, data sources, repository implementation),
   `domain` (entities, repository interface, use cases when logic is non-trivial),
   `presentation` (cubit/bloc, pages, widgets).
3. **Model the data** with immutable classes (`freezed` or hand-written `==`/`hashCode`/`copyWith`).
   Parse JSON in the data layer only; widgets never see raw maps.
4. **Write the repository** returning a result type, not throwing across layers:
   `Future<Result<Order, AppFailure>>`. Map exceptions (network, auth, parsing) to typed failures once.
   For REST APIs, see `references/networking.md`.
5. **Write the cubit/bloc** with an explicit state type (initial / loading / success / failure).
   Keep it free of `BuildContext` and widgets.
6. **Build the UI** from small widgets. Use `BlocBuilder` with `buildWhen` / `BlocSelector` so
   only the parts that change rebuild. Side effects (snackbars, navigation) go in `BlocListener`.
7. **Test** the repository mapping and the cubit transitions (see `references/testing.md`), then
   run `flutter analyze` and `dart format`.

## Rules

- **Feature-first folders.** `lib/features/<feature>/{data,domain,presentation}`; shared code in
  `lib/core/` (theme, router, network, errors, utils). Features never import each other's internals.
- **Dependency direction:** presentation -> domain <- data. Domain has no Flutter imports.
- **One source of truth per piece of state.** Server data lives in the repository/cache; UI state
  lives in the cubit. Do not mirror the same list in two places.
- **No logic in `build()`.** No network calls, no parsing, no heavy sorting. Precompute in the cubit.
- **Const everything you can** and give list items stable `Key`s.
- **Typed errors.** A sealed `AppFailure` (`NetworkFailure`, `AuthFailure`, `ValidationFailure`,
  `UnknownFailure`) with a user-facing message. Never show raw exception text to users.
- **Secrets stay off the device.** The app may hold a Supabase anon key; never a service-role key or
  third-party secret. Privileged work goes through an Edge Function or your API.
- **Theme tokens, not literals.** Colors, spacing and text styles come from `ThemeData` /
  `ThemeExtension`; support light and dark from day one.
- **Accessibility:** tap targets >= 48 dp, `Semantics` labels on icon buttons, text scales without
  overflow (test at 200%).

## Supabase specifics

- Initialize once in `main()`; read the client through a provider/locator, never a global in widgets.
- Rely on **Row Level Security** for authorization. The app filters for UX, the database enforces.
- Use `.select()` with explicit columns; paginate with `.range(from, to)`.
- Realtime: subscribe in the repository, expose a `Stream`, cancel the channel in `close()`.
- Store the session with the default secure storage; handle `AuthChangeEvent.signedOut` globally
  (clear caches, route to sign-in).

## Offline and caching

- Cache read models locally (Hive/Isar/Drift). Show cached data immediately, then refresh.
- Queue writes made offline with an idempotency key; replay on reconnect; surface conflicts.
- Timestamps in UTC; format in the UI with the device locale.

## Performance checklist

- [ ] Lists use `ListView.builder` / slivers, never a `Column` of hundreds of children.
- [ ] Images sized with `cacheWidth`/`cacheHeight` and cached (`cached_network_image`).
- [ ] No `setState` or rebuild on every scroll frame; use `ValueListenableBuilder` for tiny bits.
- [ ] Heavy JSON parsing for large payloads runs in `compute()` / an isolate.
- [ ] Profile mode checked in DevTools: no jank frames on the main flows (`references/performance.md`).

## Example: a cubit for an order list

```dart
sealed class OrdersState {
  const OrdersState();
}
class OrdersLoading extends OrdersState { const OrdersLoading(); }
class OrdersLoaded extends OrdersState {
  const OrdersLoaded(this.orders, {this.hasMore = false});
  final List<Order> orders;
  final bool hasMore;
}
class OrdersFailed extends OrdersState {
  const OrdersFailed(this.failure);
  final AppFailure failure;
}

class OrdersCubit extends Cubit<OrdersState> {
  OrdersCubit(this._repo) : super(const OrdersLoading());
  final OrderRepository _repo;
  static const _pageSize = 20;

  Future<void> load() async {
    emit(const OrdersLoading());
    final result = await _repo.fetchOrders(offset: 0, limit: _pageSize);
    emit(result.fold(
      (orders) => OrdersLoaded(orders, hasMore: orders.length == _pageSize),
      OrdersFailed.new,
    ));
  }
}
```

## Done when

- `flutter analyze` is clean and `dart format --set-exit-if-changed .` passes.
- New logic has tests; existing tests pass (`flutter test`).
- The feature works offline-to-online, in dark mode, and at 200% text scale.

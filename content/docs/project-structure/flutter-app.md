---
title: Flutter app
summary: The lib/ folder of a Flutter app, folder by folder, with a worked example feature and a test/ tree that mirrors it.
---

A Flutter app in these docs has two kinds of folders under `lib/`: `core/`, for what every feature
shares, and `features/`, with one folder per feature split into data, domain and presentation
layers. This page shows the full tree, explains what goes in each folder and walks through one
feature from entity to page. For the reasoning behind the layers, the Result type and error
mapping, see [Flutter architecture](/flutter/architecture).

## The full tree

```text
<your-project>/
  lib/
    main.dart                      # bootstrap: env, Supabase, DI, runApp
    app.dart                       # MaterialApp.router, theme, localization
    core/
      di/                          # get_it or provider registrations
      errors/                      # AppFailure, Result, exception-to-failure mapping
      network/                     # HTTP client, interceptors, connectivity
      router/                      # go_router routes and redirects
      theme/                       # ThemeData and ThemeExtension tokens
      utils/                       # small pure helpers: formatting, validation
    features/
      auth/
      orders/
        data/
          dtos/                    # JSON <-> DTO
          sources/                 # remote (Supabase, REST) and local (cache)
          order_repository_impl.dart
        domain/
          order.dart               # immutable entity
          order_repository.dart    # interface the data layer implements
          usecases/                # only when the logic is non-trivial
        presentation/
          cubit/                   # orders_cubit.dart, orders_state.dart
          pages/                   # orders_page.dart
          widgets/                 # order_tile.dart
  test/                            # mirrors lib/
  integration_test/                # end-to-end flows on a device
  env/                             # dev.json, prod.json: public values only
  analysis_options.yaml
  pubspec.yaml
```

## What goes where

| Folder | Put here | Keep out |
| --- | --- | --- |
| `core/di` | Registrations of clients, repositories and cubits | Business logic |
| `core/errors` | The sealed `AppFailure`, `Result`, one `mapError` function | Feature-specific messages |
| `core/network` | The HTTP client, auth headers, retries, connectivity checks | Endpoint calls for one feature |
| `core/router` | Routes, auth redirects, deep links | Widgets for one screen |
| `core/theme` | Colors, spacing and text styles as tokens | Hard-coded values in widgets |
| `features/<feature>/data` | DTOs, JSON parsing, data sources, the repository implementation | Widgets, `BuildContext` |
| `features/<feature>/domain` | Entities, repository interfaces, use cases | Flutter imports, Supabase, JSON |
| `features/<feature>/presentation` | Cubits, pages, widgets | Network calls, parsing |

Three rules keep the tree healthy:

- **Dependencies point one way**: presentation -> domain <- data. The domain layer is plain Dart,
  so it is the easiest code to test.
- **Features don't import each other's internals.** If `orders` needs the signed-in user, it reads
  it through an interface in `core/` or the `auth` feature's domain, never from `auth/data`.
- **`env/*.json` is compiled into the app.** Put only public values there: the API base URL, the
  Supabase URL and the publishable key. Run with `flutter run --dart-define-from-file=env/dev.json`.

## An example feature

The `orders` feature lists a user's orders. Start with the domain: what an order is and what the
feature needs from the outside world.

```dart
// lib/features/orders/domain/order.dart
enum OrderStatus { pending, delivering, delivered, cancelled }

class Order {
  const Order({
    required this.id,
    required this.status,
    required this.totalCents,
    required this.createdAt,
  });

  final String id;
  final OrderStatus status;
  final int totalCents;
  final DateTime createdAt;
}

// lib/features/orders/domain/order_repository.dart
abstract interface class OrderRepository {
  Future<Result<List<Order>, AppFailure>> fetchOrders({
    required int offset,
    required int limit,
  });
}
```

The data layer implements the interface. It is the only place that knows about JSON and the
backend, and it turns every exception into a typed failure once:

```dart
// lib/features/orders/data/order_repository_impl.dart
class OrderRepositoryImpl implements OrderRepository {
  OrderRepositoryImpl(this._remote);

  final OrderRemoteSource _remote;

  @override
  Future<Result<List<Order>, AppFailure>> fetchOrders({
    required int offset,
    required int limit,
  }) async {
    try {
      final dtos = await _remote.fetchOrders(offset: offset, limit: limit);
      return Ok(dtos.map((dto) => dto.toEntity()).toList());
    } catch (error) {
      return Err(mapError(error));
    }
  }
}
```

The presentation layer comes last. `OrdersCubit` receives an `OrderRepository` (registered in
`core/di`), calls `fetchOrders` and emits loading, loaded or failed states; `OrdersPage` provides the
cubit and renders each state. Both are shown in full in [State management](/flutter/state-management).

## Tests mirror lib/

Each test file sits at the same path as the file it tests, with `_test` added to the name. You can
find a test without searching, and run the tests of one feature by its folder.

```text
test/
  core/
    errors/map_error_test.dart
  features/
    orders/
      data/order_repository_impl_test.dart
      presentation/cubit/orders_cubit_test.dart
      presentation/widgets/order_tile_test.dart
```

```bash
# Run the tests of one feature, then the whole suite
flutter test test/features/orders
flutter test
```

Test the repository mapping and the cubit transitions first: that is where most bugs hide. Widget
tests are worth it for forms and for loading, empty and error states.

## Add a new feature

:::steps
1. **Create the folders**
   One folder under `lib/features/`, with `data`, `domain` and `presentation` inside, and the same path under `test/`.
2. **Write the domain first**
   The entity and the repository interface. They decide what the rest of the feature needs.
3. **Implement data, then presentation**
   The repository maps JSON and exceptions; the cubit exposes explicit states; widgets render them.
4. **Wire it up**
   Register the repository and cubit in `core/di`, add the route in `core/router`, then run `flutter analyze` and the tests.

```bash
# Create the folders for a new feature (replace <feature>)
mkdir -p lib/features/<feature>/{data,domain,presentation}
mkdir -p test/features/<feature>
```
:::

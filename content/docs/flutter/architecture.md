---
title: Architecture
summary: Structure a Flutter app in data, domain and presentation layers, with repositories that return a Result, typed failures and injected dependencies.
---

A Flutter app stays easy to change when each part has one job: widgets draw, cubits hold screen
state, repositories fetch and save data. This page shows the structure used across these docs:
feature-first folders, three layers per feature, a `Result` type instead of exceptions crossing
layers, and dependencies passed in rather than looked up.

## Three layers per feature

Every feature in `lib/features/<feature>/` has the same three folders, `data/`, `domain/` and
`presentation/`, as in the [project structure](/flutter/introduction#project-structure). Code
shared by features, such as `Result` and `AppFailure` in `core/errors/`, lives in `lib/core/`.

| Layer | Contains | May import | Must not import |
| --- | --- | --- | --- |
| presentation | Pages, widgets, cubits | domain, core | DTOs, the Supabase client, dio |
| domain | Entities, repository interfaces | pure Dart, core/errors | Flutter, data, I/O packages |
| data | DTOs, data sources, repository implementations | domain, core | presentation |

Dependencies point inward: **presentation -> domain <- data**. The domain layer has no Flutter
imports, so it is plain Dart and quick to test. You can swap Supabase for a REST API by writing a
new class in `data/`, and no page or cubit changes. Features never import each other's
internals; move shared code to `core/`.

## Domain: entities, Result and failures

An entity is an immutable class with the fields the app needs, in the types the app uses. The
repository interface says what the feature can do, and returns a `Result` instead of throwing.

```dart
enum OrderStatus { pending, delivering, delivered, cancelled }

class Order {
  const Order({required this.id, required this.status, required this.totalCents, required this.createdAt});

  final String id;
  final OrderStatus status;
  final int totalCents;
  final DateTime createdAt;
}

abstract interface class OrderRepository {
  Future<Result<List<Order>, AppFailure>> fetchOrders({int offset = 0, int limit = 20});
}
```

`Result` is a small sealed type in `core/errors/`. A caller must handle both cases, either with
`fold` or with a `switch` on `Ok` and `Err`.

```dart
sealed class Result<T, F> {
  const Result();
  R fold<R>(R Function(T value) ok, R Function(F failure) err);
}

final class Ok<T, F> extends Result<T, F> {
  const Ok(this.value);
  final T value;
  @override
  R fold<R>(R Function(T) ok, R Function(F) err) => ok(value);
}

final class Err<T, F> extends Result<T, F> {
  const Err(this.failure);
  final F failure;
  @override
  R fold<R>(R Function(T) ok, R Function(F) err) => err(failure);
}
```

`AppFailure` is sealed too, and each failure carries a message that is safe to show to users.
Never show raw exception text.

```dart
sealed class AppFailure {
  const AppFailure(this.message);
  final String message;
}

final class NetworkFailure extends AppFailure {
  const NetworkFailure() : super('No connection. Check your internet and try again.');
}

final class AuthFailure extends AppFailure {
  const AuthFailure([super.message = 'Your session expired. Please sign in again.']);
}

final class ValidationFailure extends AppFailure {
  const ValidationFailure(super.message);
}

final class UnknownFailure extends AppFailure {
  const UnknownFailure([super.message = 'Something went wrong. Please try again.']);
}
```

## Data: DTOs and repositories

A DTO mirrors the JSON exactly (snake_case keys, strings for enums) and maps itself to an entity.
Widgets and cubits only ever see entities. For bigger models, generate `fromJson` with
`json_serializable` instead of writing it by hand.

```dart
class OrderDto {
  const OrderDto({required this.id, required this.status, required this.totalCents, required this.createdAt});

  factory OrderDto.fromJson(Map<String, dynamic> json) => OrderDto(
        id: json['id'] as String,
        status: json['status'] as String,
        totalCents: json['total_cents'] as int,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  final String id;
  final String status;
  final int totalCents;
  final DateTime createdAt;

  Order toDomain() => Order(
        id: id,
        status: OrderStatus.values.byName(status),
        totalCents: totalCents,
        createdAt: createdAt.toUtc(),
      );
}
```

The repository implementation is the only place that knows about Supabase. It catches errors
once and turns them into an `AppFailure` with a single `mapError` function in `core/errors/`.

```dart
class SupabaseOrderRepository implements OrderRepository {
  SupabaseOrderRepository(this._client);

  final SupabaseClient _client;

  @override
  Future<Result<List<Order>, AppFailure>> fetchOrders({int offset = 0, int limit = 20}) async {
    try {
      final rows = await _client
          .from('orders')
          .select('id, status, total_cents, created_at')
          .order('created_at', ascending: false)
          .range(offset, offset + limit - 1);
      return Ok(rows.map((row) => OrderDto.fromJson(row).toDomain()).toList());
    } catch (error) {
      return Err(mapError(error));
    }
  }
}
```

Select only the columns you need and let [Row Level Security](/supabase/row-level-security) decide
which rows the user may read. For a REST API, the same class wraps one shared `Dio` client.
Cubits then consume the `Result`, as shown in [State management](/flutter/state-management).

## Dependency injection

Classes receive their dependencies through the constructor and never create them. That is what
lets a test pass a fake repository into a cubit. Wire the real objects once at startup, here with
[get_it](https://pub.dev/packages/get_it):

```dart
final getIt = GetIt.instance;

void setupDependencies() {
  getIt
    ..registerSingleton<SupabaseClient>(Supabase.instance.client)
    ..registerLazySingleton<OrderRepository>(() => SupabaseOrderRepository(getIt()))
    ..registerFactory<OrdersCubit>(() => OrdersCubit(getIt()));
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(url: Env.supabaseUrl, anonKey: Env.supabaseAnonKey);
  setupDependencies();
  runApp(const App());
}
```

Call `getIt` only where objects are created (`main`, route builders, `BlocProvider.create`), not
deep inside widgets. In a small app, `RepositoryProvider` from flutter_bloc does the same job.
`Env` reads `String.fromEnvironment` constants that you pass at build time with
`flutter run --dart-define-from-file=env/dev.json`. Only public values go there: the anon key is
fine, a service-role key never is.

## Testing

The layers make the important tests short:

- **Repositories:** feed in JSON or throw an exception, and check the `Ok` or `AppFailure` back.
- **Cubits:** with `bloc_test` and `mocktail`, mock the repository interface and assert the
  states for every branch: success, empty, failure, last page.
- **Widgets:** pump a page with a mocked cubit and check the loading, error and empty states.

Run `flutter analyze`, `dart format --output=none --set-exit-if-changed .` and `flutter test`
before you push and in CI on every pull request (see [GitHub Actions](/git/github-actions)).

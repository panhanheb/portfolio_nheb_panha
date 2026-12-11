# Flutter architecture reference

## Folder layout

```text
lib/
  main.dart                 # bootstrap: env, Supabase, DI, runApp
  app.dart                  # MaterialApp.router, theme, localization
  core/
    di/                     # get_it / provider setup
    errors/                 # AppFailure, exception -> failure mapping
    network/                # HTTP client, interceptors, connectivity
    router/                 # go_router config and guards
    theme/                  # ThemeData, ThemeExtension tokens
    utils/
  features/
    orders/
      data/
        dtos/               # JSON <-> DTO
        sources/            # remote (Supabase/REST) and local (cache) data sources
        order_repository_impl.dart
      domain/
        order.dart          # entity (immutable)
        order_repository.dart
        usecases/           # only when logic is non-trivial
      presentation/
        cubit/
        pages/
        widgets/
test/                       # mirrors lib/
```

## Layer rules

| Layer | May import | Must not import |
| --- | --- | --- |
| presentation | domain, core | data sources, DTOs, Supabase client |
| domain | core/errors, pure Dart | Flutter, data, packages with I/O |
| data | domain, core | presentation |

## Result type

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

## Mapping exceptions once

```dart
AppFailure mapError(Object error) => switch (error) {
      SocketException() || TimeoutException() => const NetworkFailure(),
      AuthException(:final message) => AuthFailure(message),
      PostgrestException(:final code) when code == '42501' => const PermissionFailure(),
      FormatException() => const UnknownFailure('Unexpected response from the server.'),
      _ => const UnknownFailure(),
    };
```

## Environment configuration

Pass build-time values with `--dart-define-from-file=env/prod.json` and read them with
`String.fromEnvironment`. Keep only public values there (API base URL, Supabase URL and anon key).

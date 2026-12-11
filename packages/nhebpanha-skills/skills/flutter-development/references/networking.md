# Networking reference (REST with dio)

Supabase calls go through the Supabase client (see SKILL.md). This file covers REST APIs.

## One client

`lib/core/network/api_client.dart` builds one `Dio` per API and registers it in DI. Features never
create their own `Dio`; repositories receive it.

```dart
Dio createApiClient({required String baseUrl, required TokenStore tokens, required AuthApi authApi}) {
  final dio = Dio(BaseOptions(
    baseUrl: baseUrl, // from --dart-define-from-file, see release.md
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 20),
    headers: {'Accept': 'application/json'},
  ));
  dio.interceptors.add(AuthInterceptor(dio, tokens, authApi));
  if (kDebugMode) {
    // Headers carry the token and bodies carry personal data: log neither.
    dio.interceptors.add(LogInterceptor(requestHeader: false, responseHeader: false));
  }
  return dio;
}
```

## Auth header and token refresh

- Add the access token in `onRequest`.
- On a 401: refresh **once** for all requests that failed together, retry the request **once**, and
  if the refresh fails, clear the tokens (the auth cubit listens and routes to sign-in).
- The refresh call uses its own `Dio` without this interceptor, so it can't recurse.
- A plain `Interceptor` with one shared refresh future is easier to reason about than
  `QueuedInterceptor`, and still refreshes only once when many requests fail at the same time.

```dart
class AuthInterceptor extends Interceptor {
  AuthInterceptor(this._dio, this._tokens, this._authApi);
  final Dio _dio;
  final TokenStore _tokens; // platform secure storage, never SharedPreferences
  final AuthApi _authApi;   // has its own Dio
  Future<String?>? _refreshing;

  @override
  Future<void> onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final token = await _tokens.accessToken();
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final request = err.requestOptions;
    if (err.response?.statusCode != 401 || request.extra['retried'] == true) return handler.next(err);

    // Another request may already have refreshed: reuse that token instead of refreshing again.
    final current = await _tokens.accessToken();
    final token = current != null && request.headers['Authorization'] != 'Bearer $current'
        ? current
        : await (_refreshing ??= _refresh().whenComplete(() => _refreshing = null));
    if (token == null) return handler.next(err);

    try {
      request.extra['retried'] = true;
      handler.resolve(await _dio.fetch(request)); // onRequest adds the new token
    } on DioException catch (e) {
      handler.next(e);
    }
  }

  Future<String?> _refresh() async {
    try {
      final pair = await _authApi.refresh(await _tokens.refreshToken());
      await _tokens.save(pair);
      return pair.accessToken;
    } catch (_) {
      await _tokens.clear();
      return null;
    }
  }
}
```

## Errors become AppFailure once

```dart
AppFailure mapDioError(DioException e) => switch (e.type) {
      DioExceptionType.connectionTimeout ||
      DioExceptionType.sendTimeout ||
      DioExceptionType.receiveTimeout ||
      DioExceptionType.connectionError => const NetworkFailure(),
      DioExceptionType.badResponse => switch (e.response?.statusCode) {
          401 => const AuthFailure('Your session expired. Please sign in again.'),
          403 => const PermissionFailure(),
          400 || 422 => ValidationFailure(serverMessage(e.response?.data)),
          _ => const UnknownFailure(),
        },
      DioExceptionType.cancel => const CancelledFailure(), // cubits ignore it: nobody is waiting
      DioExceptionType.badCertificate || DioExceptionType.unknown => const UnknownFailure(),
    };
```

`serverMessage` reads your API's error body; never show raw exception text. Add `CancelledFailure`
to the sealed `AppFailure` if you cancel requests.

## Repository

```dart
@override
Future<Result<Paged<Order>, AppFailure>> fetchOrders({String? cursor, CancelToken? cancel}) async {
  try {
    final res = await _dio.get<String>(
      '/orders',
      queryParameters: {'limit': 20, if (cursor != null) 'cursor': cursor},
      options: Options(responseType: ResponseType.plain),
      cancelToken: cancel,
    );
    final body = res.data!;
    // Decode and map in a background isolate: the UI thread only receives the result.
    final page = await Isolate.run(() => OrderPageDto.fromJson(jsonDecode(body) as Map<String, dynamic>));
    return Ok(page.toDomain());
  } on DioException catch (e) {
    return Err(mapDioError(e));
  } on FormatException {
    return const Err(UnknownFailure('Unexpected response from the server.'));
  }
}
```

- Use an isolate only for big payloads (long lists, large documents); small responses are cheaper
  to parse in place. The closure must capture only plain data (`body`), never `this`: a repository
  holding a `Dio` can't be sent to another isolate. `compute` does the same job and also runs on the web, where it stays on the
  main thread; `Isolate.run` is not available on the web.
- Pagination: prefer cursors (stable while new rows arrive), else offset/limit. The cubit keeps
  `items`, `cursor` and `hasMore`, and ignores `loadMore` while a page is loading.

## JSON models

DTOs live in `data/dtos/`, are generated, and convert to domain entities; widgets never see JSON.

```dart
part 'order_dto.g.dart';

@JsonSerializable(fieldRename: FieldRename.snake)
class OrderDto {
  const OrderDto({required this.id, required this.status, required this.totalCents, required this.createdAt});
  factory OrderDto.fromJson(Map<String, dynamic> json) => _$OrderDtoFromJson(json);

  final String id;
  final String status;
  final int totalCents;
  final DateTime createdAt;

  Order toDomain() => Order(id: id, status: status, totalCents: totalCents, createdAt: createdAt.toUtc());
}
```

Generate with `dart run build_runner build --delete-conflicting-outputs`. With `freezed` 3, model
classes must be declared `abstract` (or `sealed` for unions).

## Retries and cancellation

- Retry only idempotent requests (GET, PUT, DELETE, or POST with an idempotency key), only on
  connection errors, timeouts and 502/503/504, at most 2-3 times, with exponential backoff and
  jitter. Respect `Retry-After` on 429/503. Never retry other 4xx responses.
- Give each screen load a `CancelToken` and cancel it in the cubit's `close()`. Bloc's
  `restartable()` drops the old handler but does not cancel its HTTP request; cancel it yourself.

## Security

- HTTPS only. Never add a `badCertificateCallback` that returns true, not even in dev builds.
- Never log tokens, `Authorization` headers or personal data, and strip them from crash reports.
- Store tokens in platform secure storage (Keychain or Keystore), never in SharedPreferences.

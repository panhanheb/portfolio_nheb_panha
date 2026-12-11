---
title: Async Programming
summary: Write asynchronous Dart with Futures, async/await and Streams, handle errors, run work in parallel and move heavy work to an isolate.
---

Network calls, database queries and timers take time. Dart runs your code on a single thread with
an event loop: instead of blocking while it waits, a function hands back a `Future` or a `Stream`
and the app keeps drawing frames. This page covers the tools you use for that in every Flutter
app.

## Futures and async/await

A `Future<T>` is a value of type `T` that will be ready later. Mark a function `async` and use
`await` to wait for a future as if it were a normal value. `await` pauses only that function;
the rest of the app keeps running.

```dart
Future<int> fetchStock(String sku) async {
  await Future.delayed(const Duration(milliseconds: 300)); // stands in for a network call
  if (sku.isEmpty) throw ArgumentError.value(sku, 'sku', 'must not be empty');
  return 12;
}

Future<void> main() async {
  print('Loading...');
  final stock = await fetchStock('MANGO-1');
  print('In stock: $stock');
}
```

An `async` function always returns a `Future`, even when it returns a plain value. Use
`Future<void>` for functions that return nothing, so callers can await them.

## Handling errors

When an awaited future fails, the error is thrown at the `await`, so a normal `try`/`catch`
handles it. Catch specific types with `on`, and use `finally` for cleanup that must always run.

```dart
import 'dart:async';

Future<void> main() async {
  try {
    final stock = await fetchStock('').timeout(const Duration(seconds: 2));
    print('In stock: $stock');
  } on TimeoutException {
    print('The server took too long.');
  } on ArgumentError catch (error) {
    print('Bad input: ${error.message}');
  } catch (error, stackTrace) {
    print('Unexpected: $error\n$stackTrace');
  } finally {
    print('Done'); // runs after success and after failure
  }
}
```

A future you don't `await` can still fail, and nothing will catch it. Turn on the
`unawaited_futures` lint, and wrap the rare fire-and-forget call in `unawaited(...)` from
`dart:async` to show it is on purpose. In an app, catch errors in the repository and return a
typed failure instead of letting them reach the UI (see [Architecture](/flutter/architecture)).

## Running futures in parallel

Awaiting one call after another makes them run one at a time. When the calls don't depend on
each other, start them all first and wait for them together.

```dart
import 'dart:async'; // for .wait on records

Future<void> loadDashboard() async {
  // Different types: await a record of futures and destructure the results.
  final (user, orders) = await (fetchUser(), fetchOrders()).wait;

  // The same type: Future.wait returns a list in the same order.
  final stocks = await Future.wait([fetchStock('A-1'), fetchStock('B-2'), fetchStock('C-3')]);

  print('${user.name}: ${orders.length} orders, stock $stocks');
}
```

Both forms fail if any of the futures fails. The record form throws a `ParallelWaitError` that
holds every result and error, which helps when you want to show partial data.

## Streams

A `Stream<T>` delivers many values over time: realtime database rows, auth changes, a countdown.
Write one with an `async*` function and `yield`, and read it with `await for`.

```dart
Stream<int> countdown(int from) async* {
  for (var i = from; i > 0; i--) {
    yield i;
    await Future.delayed(const Duration(seconds: 1));
  }
}

Future<void> main() async {
  await for (final n in countdown(3)) {
    print(n); // 3, 2, 1
  }
  print('Go!');
}
```

`await for` waits until the stream ends. For a stream that never ends, such as auth state, call
`listen` instead and keep the `StreamSubscription` so you can cancel it when the screen or cubit
closes. To push your own events into a stream, use a `StreamController`:

```dart
import 'dart:async';

class CartBadge {
  // broadcast() allows several listeners; a plain controller allows exactly one.
  final _controller = StreamController<int>.broadcast();

  Stream<int> get count => _controller.stream;

  void update(int items) => _controller.add(items);

  Future<void> dispose() => _controller.close();
}

Future<void> main() async {
  final badge = CartBadge();
  final subscription = badge.count.listen(
    (count) => print('Cart: $count'),
    onError: (Object error) => print('Error: $error'),
  );
  badge.update(2);
  await Future<void>.delayed(Duration.zero); // let the listener run

  // When the screen or cubit closes:
  await subscription.cancel();
  await badge.dispose();
}
```

## Isolates for heavy work

`async` does not make CPU work faster or move it off the UI thread: parsing a 5 MB JSON file
inside an `async` function still freezes the screen. An isolate is a separate worker with its own
memory. `Isolate.run` runs one function there and returns its result.

```dart
import 'dart:convert';
import 'dart:isolate';

Future<List<Product>> parseProducts(String body) {
  return Isolate.run(() {
    final list = jsonDecode(body) as List<Object?>;
    return [for (final item in list) Product.fromJson(item as Map<String, dynamic>)];
  });
}
```

- The function captures only `body`, a plain string. Don't capture `this` or objects holding
  sockets or clients: they can't be sent to another isolate.
- Use an isolate for big payloads, image processing or heavy sorting. For small responses,
  starting an isolate costs more than it saves.
- Isolates don't exist on the web. In Flutter, `compute(parse, body)` runs the work in an isolate
  on mobile and desktop and on the main thread on the web.

## Async in Flutter

Keep async work out of `build`: a `build` method can run many times, and a future created there
starts again each time. Start loading in a Cubit and let the widget show its state, as in
[State management](/flutter/state-management). If a widget awaits something itself, check that
it is still on screen before using its `context`:

```dart
Future<void> _save() async {
  final saved = await context.read<ProfileCubit>().save();
  if (!context.mounted) return; // the user may have left the page
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(saved ? 'Profile saved' : 'Could not save your profile')),
  );
}
```

Cancel subscriptions and close controllers in `dispose` or in a cubit's `close`. A stream that
is never cancelled keeps running, and keeps its listeners in memory, after the page is gone.

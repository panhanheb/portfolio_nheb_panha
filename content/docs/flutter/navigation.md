---
title: Navigation
summary: Route between screens with go_router - paths and parameters, go versus push, tabs that keep their state, auth redirects and deep links.
---

Flutter's built-in `Navigator` works for a few screens, but real apps need URLs, deep links,
tabs and an auth guard. [go_router](https://pub.dev/packages/go_router), maintained by the
Flutter team, maps URL paths to pages and handles all of that. Add it with
`flutter pub add go_router`.

## Set up the router

Define the router once in `lib/core/router/app_router.dart`, outside any `build` method, and
pass it to `MaterialApp.router`. Give routes names so a path changes in one place only.

```dart
final router = GoRouter(
  initialLocation: '/orders',
  routes: [
    GoRoute(
      path: '/orders',
      name: 'orders',
      builder: (context, state) => const OrdersPage(),
      routes: [
        // A child route: /orders/42
        GoRoute(
          path: ':orderId',
          name: 'order',
          builder: (context, state) => OrderPage(id: state.pathParameters['orderId']!),
        ),
      ],
    ),
    GoRoute(path: '/sign-in', name: 'signIn', builder: (context, state) => const SignInPage()),
  ],
);

class App extends StatelessWidget {
  const App({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp.router(routerConfig: router);
}
```

Paths are case sensitive, so keep them lowercase with hyphens, the same style as your URLs.

## Path and query parameters

Use a **path parameter** for which resource a page shows, and **query parameters** for optional
view state such as filters. Both are part of the URL, so they survive deep links and a browser
refresh.

```dart
// Navigate: /orders/42 and /orders?status=pending
context.goNamed('order', pathParameters: {'orderId': order.id});
context.goNamed('orders', queryParameters: {'status': 'pending'});

// Read them in the route builder
GoRoute(
  path: '/orders',
  name: 'orders',
  builder: (context, state) => OrdersPage(status: state.uri.queryParameters['status']),
)
```

Pass IDs, not objects. The page loads the order from the repository, so it also opens from a
notification or a link. `extra` can carry an object, but it is not part of the URL and is lost on
deep links and refresh. Treat every parameter as untrusted input and validate it.

## go versus push

| Method | What it does | Use it for |
| --- | --- | --- |
| `context.go('/orders/42')` | Replaces the stack to match the URL | Moving to another place in the app |
| `context.push('/orders/42')` | Adds a page on top of the current stack | A detail or picker the user returns from |
| `context.pop(result)` | Closes the top page, optionally with a result | Leaving a pushed page |

`push` returns a `Future` that completes with the value passed to `pop`, which is handy for
pickers:

```dart
final address = await context.push<Address>('/addresses/pick');
if (address != null && context.mounted) {
  context.read<CheckoutCubit>().setAddress(address);
}
```

## Tabs with StatefulShellRoute

A `ShellRoute` wraps its child routes in a shared layout, such as a scaffold with a navigation
bar. `StatefulShellRoute.indexedStack` goes further: every tab gets its own navigator, so each
one keeps its stack and scroll position when you switch away and back.

```dart
StatefulShellRoute.indexedStack(
  builder: (context, state, shell) => HomeShell(shell: shell),
  branches: [
    StatefulShellBranch(routes: [
      GoRoute(path: '/orders', builder: (context, state) => const OrdersPage()),
    ]),
    StatefulShellBranch(routes: [
      GoRoute(path: '/profile', builder: (context, state) => const ProfilePage()),
    ]),
  ],
)

class HomeShell extends StatelessWidget {
  const HomeShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: shell,
        bottomNavigationBar: NavigationBar(
          selectedIndex: shell.currentIndex,
          // Tapping the active tab again goes back to its first page.
          onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.receipt_long), label: 'Orders'),
            NavigationDestination(icon: Icon(Icons.person), label: 'Profile'),
          ],
        ),
      );
}
```

Switch tabs with `shell.goBranch`, not `context.go('/profile')`, so the tab's last location is
restored.

## Redirect signed-out users

A top-level `redirect` runs before every navigation. Return a new location to send the user
elsewhere, or `null` to let the navigation through. `refreshListenable` re-runs it whenever the
auth state changes, so signing out moves the user to the sign-in page by itself.

```dart
GoRouter createRouter(AuthCubit auth) => GoRouter(
      initialLocation: '/orders',
      refreshListenable: StreamListenable(auth.stream),
      redirect: (context, state) {
        final signedIn = auth.state is Authenticated;
        final onSignIn = state.uri.path == '/sign-in';
        if (!signedIn) return onSignIn ? null : '/sign-in';
        if (onSignIn) return '/orders';
        return null;
      },
      routes: appRoutes,
    );

/// Turns a stream into the Listenable that go_router listens to.
class StreamListenable extends ChangeNotifier {
  StreamListenable(Stream<Object?> stream) {
    _subscription = stream.listen((_) => notifyListeners());
  }

  late final StreamSubscription<Object?> _subscription;

  @override
  void dispose() {
    _subscription.cancel();
    super.dispose();
  }
}
```

Keep the redirect synchronous and free of network calls: read the state your auth cubit already
holds. Every branch must return `null` for its own target, or go_router reports a redirect loop.
While the session is still being restored, send users to a splash route instead of guessing.
With Supabase, the auth cubit listens to the client's auth events (see
[Supabase auth](/supabase/auth)).

## Deep links

Because every screen has a URL, a link such as `https://app.example.com/orders/42` can open the
order page directly, and the redirect above still applies. Flutter handles incoming links itself
by default; you only add the platform setup:

- **Android App Links:** an `https` intent filter with `android:autoVerify="true"` in
  `AndroidManifest.xml`, and an `assetlinks.json` file at `https://<host>/.well-known/`.
- **iOS Universal Links:** the Associated Domains capability with `applinks:<host>`, and an
  `apple-app-site-association` file at `https://<host>/.well-known/`.

Test a link on an Android emulator without a browser:

```bash
adb shell am start -a android.intent.action.VIEW -d "https://app.example.com/orders/42"
```

Next, see how pages, cubits and repositories fit together in [Architecture](/flutter/architecture).

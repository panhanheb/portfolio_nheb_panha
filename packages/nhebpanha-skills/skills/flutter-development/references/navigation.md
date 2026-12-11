# Navigation reference (go_router)

## Router setup

One router for the app in `lib/core/router/app_router.dart`, created once (never inside `build()`)
and passed to `MaterialApp.router(routerConfig: router)`. Navigate by name so paths change in one place.

```dart
GoRouter createRouter(AuthCubit auth) => GoRouter(
      initialLocation: '/orders',
      refreshListenable: StreamListenable(auth.stream), // re-runs redirect on every auth change
      redirect: (context, state) => authRedirect(signedIn: auth.state is Authenticated, uri: state.uri),
      routes: [
        GoRoute(path: '/sign-in', name: 'signIn', builder: (_, __) => const SignInPage()),
        StatefulShellRoute.indexedStack(
          builder: (context, state, shell) => HomeShell(shell: shell),
          branches: [
            StatefulShellBranch(routes: [
              GoRoute(
                path: '/orders',
                name: 'orders',
                builder: (_, __) => const OrdersPage(),
                routes: [
                  GoRoute(
                    path: ':orderId',
                    name: 'order',
                    builder: (_, state) => OrderPage(id: state.pathParameters['orderId']!),
                  ),
                ],
              ),
            ]),
            StatefulShellBranch(routes: [
              GoRoute(path: '/profile', name: 'profile', builder: (_, __) => const ProfilePage()),
            ]),
          ],
        ),
      ],
    );

/// Turns the auth cubit's stream into the Listenable go_router listens to.
class StreamListenable extends ChangeNotifier {
  StreamListenable(Stream<Object?> stream) {
    _sub = stream.listen((_) => notifyListeners());
  }
  late final StreamSubscription<Object?> _sub;

  @override
  void dispose() {
    _sub.cancel();
    super.dispose();
  }
}
```

- `context.goNamed('order', pathParameters: {'orderId': id})` replaces the stack to match the URL;
  `context.pushNamed(...)` adds a page on top (use it when the user should come back with Back).
- Typed routes (`go_router_builder`, `@TypedGoRoute`) give compile-checked parameters in larger apps.
  Follow the generator's README for the class shape: it has changed between major versions.

## Bottom navigation that keeps state

```dart
class HomeShell extends StatelessWidget {
  const HomeShell({super.key, required this.shell});
  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: shell,
        bottomNavigationBar: NavigationBar(
          selectedIndex: shell.currentIndex,
          // Tapping the active tab goes back to that tab's first page.
          onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.receipt_long), label: 'Orders'),
            NavigationDestination(icon: Icon(Icons.person), label: 'Profile'),
          ],
        ),
      );
}
```

Each branch keeps its own navigator, stack and scroll position. Switch tabs with `goBranch`, not
`context.go('/profile')`, so the branch's last location is restored.

## Auth redirect

Keep the redirect a pure function of the auth state and the URL: synchronous, no network calls.

```dart
String? authRedirect({required bool signedIn, required Uri uri}) {
  final onSignIn = uri.path == '/sign-in';
  if (!signedIn) {
    return onSignIn ? null : Uri(path: '/sign-in', queryParameters: {'from': uri.toString()}).toString();
  }
  if (!onSignIn) return null;
  final from = uri.queryParameters['from'];
  final inApp = from != null && from.startsWith('/') && !from.startsWith('//');
  return inApp ? from : '/orders'; // never redirect to another host
}
```

- While the session is still being restored, send users to a `/splash` route; don't guess.
- Every branch must return `null` for its own target, or go_router reports a redirect loop.

## Passing parameters

| Kind | Use for | Survives deep links and web refresh |
| --- | --- | --- |
| Path (`/orders/:orderId`) | Which resource | Yes |
| Query (`?tab=items&page=2`) | Optional view state, filters | Yes |
| `extra` | An object already in memory, as a shortcut | No |

- Pass IDs, not objects. The page loads the entity from the repository (cache first), so it also
  opens from a notification, a link or a browser refresh.
- `extra` is not part of the URL: it is lost on deep links and refresh, and on the web it needs a
  codec to survive. Use it only as a hint (show cached data while loading), never as the only source.
- Treat route parameters as untrusted input: validate them; RLS or your API decides access.

## Deep links

- Flutter handles deep links by default since 3.27. If you use a plugin such as `app_links`, turn
  Flutter's handler off (`flutter_deeplinking_enabled` in AndroidManifest.xml,
  `FlutterDeepLinkingEnabled` in Info.plist).
- **Android App Links:** an `https` intent filter with `android:autoVerify="true"`, plus
  `https://<host>/.well-known/assetlinks.json` (served as JSON over HTTPS, no redirects) listing the
  package name and the SHA-256 of the key that signs installed builds (for Play, the app signing
  key shown in Play Console). Add one entry per flavor's application ID.

```xml
<intent-filter android:autoVerify="true">
  <action android:name="android.intent.action.VIEW" />
  <category android:name="android.intent.category.DEFAULT" />
  <category android:name="android.intent.category.BROWSABLE" />
  <data android:scheme="https" android:host="app.example.com" />
</intent-filter>
```

- **iOS Universal Links:** the Associated Domains capability with `applinks:app.example.com`, plus
  `https://<host>/.well-known/apple-app-site-association` (JSON, no file extension, no redirects).
- Check the setup with the DevTools deep link validator, and on Android with
  `adb shell am start -a android.intent.action.VIEW -d "https://app.example.com/orders/42"`.

## Back handling

Use `PopScope` (`WillPopScope` is deprecated). `canPop` decides whether Back pops;
`onPopInvokedWithResult` runs afterwards and cannot cancel a pop.

```dart
PopScope<Object?>(
  canPop: !state.isDirty, // a value from the form cubit, known before the gesture starts
  onPopInvokedWithResult: (didPop, _) async {
    if (didPop) return;
    final leave = await confirmDiscard(context);
    if (leave && context.mounted) context.pop();
  },
  child: form,
)
```

## Testing a redirect

```dart
test('signed-out users go to sign-in and return afterwards', () {
  final target = Uri.parse('/orders/42');
  final toSignIn = authRedirect(signedIn: false, uri: target)!;
  expect(Uri.parse(toSignIn).path, '/sign-in');
  expect(Uri.parse(toSignIn).queryParameters['from'], '/orders/42');

  expect(authRedirect(signedIn: true, uri: Uri.parse(toSignIn)), '/orders/42');
  expect(authRedirect(signedIn: true, uri: target), isNull);
  expect(authRedirect(signedIn: true, uri: Uri.parse('/sign-in?from=https://evil.example')), '/orders');
});
```

Add one widget test that pumps `MaterialApp.router` with the real router and a mocked `AuthCubit`,
emits `Authenticated`, and expects the orders page.

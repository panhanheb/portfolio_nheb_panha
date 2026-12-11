# Testing reference

## What to test first

1. Repository mapping: JSON -> entity, exceptions -> failures.
2. Cubit/bloc transitions for every branch (success, empty, failure, pagination end).
3. Widgets with real logic: forms, conditional layouts, error/empty states.

## Cubit test (bloc_test + mocktail)

```dart
class MockOrderRepository extends Mock implements OrderRepository {}

void main() {
  late MockOrderRepository repo;
  setUp(() => repo = MockOrderRepository());

  blocTest<OrdersCubit, OrdersState>(
    'emits loaded with hasMore when a full page arrives',
    build: () {
      when(() => repo.fetchOrders(offset: 0, limit: 20))
          .thenAnswer((_) async => Ok(List.generate(20, Order.fake)));
      return OrdersCubit(repo);
    },
    act: (cubit) => cubit.load(),
    expect: () => [
      isA<OrdersLoading>(),
      isA<OrdersLoaded>().having((s) => s.hasMore, 'hasMore', true),
    ],
  );
}
```

## Widget test

```dart
testWidgets('shows the retry button on failure', (tester) async {
  final cubit = MockOrdersCubit();
  whenListen(cubit, Stream.value(const OrdersFailed(NetworkFailure())),
      initialState: const OrdersLoading());

  await tester.pumpWidget(MaterialApp(
    home: BlocProvider<OrdersCubit>.value(value: cubit, child: const OrdersPage()),
  ));
  await tester.pump();

  expect(find.text('Try again'), findsOneWidget);
});
```

## Golden tests

Use golden tests for design-system widgets only (buttons, cards, chips) and render them in
light and dark themes at two text scales. Update goldens deliberately with
`flutter test --update-goldens` and review the image diff in the pull request.

## CI

```bash
flutter pub get
dart format --output=none --set-exit-if-changed .
flutter analyze
flutter test --coverage
```

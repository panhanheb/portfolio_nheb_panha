---
title: State Management
summary: Keep local UI state in setState and shared or async state in a Cubit or Bloc, with BlocBuilder for UI and BlocListener for side effects.
---

State is any data that can change while the app runs: a text field's value, the signed-in user,
a list of orders loading from the server. Where you keep each piece decides how easy the screen
is to test and change. These docs use `setState` for state that belongs to one widget and
[flutter_bloc](https://pub.dev/packages/flutter_bloc) for everything else.

## Local UI state with setState

If only one widget cares about a value and it doesn't come from the network, keep it in a
`StatefulWidget`: whether a password is visible, the selected chip, an animation.

```dart
class _PasswordFieldState extends State<PasswordField> {
  bool _obscured = true;

  @override
  Widget build(BuildContext context) => TextField(
        controller: widget.controller,
        obscureText: _obscured,
        decoration: InputDecoration(
          labelText: 'Password',
          suffixIcon: IconButton(
            tooltip: _obscured ? 'Show password' : 'Hide password',
            icon: Icon(_obscured ? Icons.visibility : Icons.visibility_off),
            onPressed: () => setState(() => _obscured = !_obscured),
          ),
        ),
      );
}
```

When data is loaded, shared between widgets or needs tests, move it out of the widget.

## A Cubit with a sealed state

A Cubit holds one state object and exposes methods that `emit` new states. Model the state as a
sealed class so the UI must handle every case. Add the package with `flutter pub add flutter_bloc`.

```dart
sealed class OrdersState {
  const OrdersState();
}

final class OrdersLoading extends OrdersState {
  const OrdersLoading();
}

final class OrdersLoaded extends OrdersState {
  const OrdersLoaded(this.orders);
  final List<Order> orders;
}

final class OrdersFailed extends OrdersState {
  const OrdersFailed(this.failure);
  final AppFailure failure;
}

class OrdersCubit extends Cubit<OrdersState> {
  OrdersCubit(this._repository) : super(const OrdersLoading());

  final OrderRepository _repository;

  Future<void> load() async {
    emit(const OrdersLoading());
    final result = await _repository.fetchOrders();
    if (isClosed) return; // the user left the screen while the request ran
    emit(switch (result) {
      Ok(:final value) => OrdersLoaded(value),
      Err(:final failure) => OrdersFailed(failure),
    });
  }
}
```

The cubit never touches widgets or `BuildContext`. The `Result` the repository returns and the
user-facing `AppFailure` are explained in [Architecture](/flutter/architecture).

## Provide it and rebuild with BlocBuilder

Create the cubit with `BlocProvider` at the page that owns it. The provider closes the cubit when
the page leaves the tree.

```dart
class OrdersPage extends StatelessWidget {
  const OrdersPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => OrdersCubit(context.read<OrderRepository>())..load(),
      child: Scaffold(
        appBar: AppBar(title: const OrdersTitle()),
        body: BlocBuilder<OrdersCubit, OrdersState>(
          builder: (context, state) => switch (state) {
            OrdersLoading() => const Center(child: CircularProgressIndicator()),
            OrdersLoaded(:final orders) when orders.isEmpty => const Center(child: Text('No orders yet')),
            OrdersLoaded(:final orders) => OrderList(orders: orders),
            OrdersFailed(:final failure) => ErrorView(
                message: failure.message,
                onRetry: () => context.read<OrdersCubit>().load(),
              ),
          },
        ),
      ),
    );
  }
}
```

Use `context.read<T>()` in callbacks and `BlocBuilder` (or `context.watch<T>()`) to rebuild.
`buildWhen` limits rebuilds to the changes a widget cares about. The `OrdersTitle` widget keeps
the last count on screen while a refresh is loading:

```dart
// The build method of OrdersTitle
BlocBuilder<OrdersCubit, OrdersState>(
  buildWhen: (previous, current) => current is! OrdersLoading,
  builder: (context, state) {
    final count = state is OrdersLoaded ? state.orders.length : 0;
    return Text('Orders ($count)');
  },
)
```

For one derived value, `BlocSelector` rebuilds only when that value changes.

## Side effects with BlocListener

Navigation, snackbars and dialogs happen once per change, not on every build. Put them in a
`BlocListener`, never in `builder` and never in the cubit. `BlocConsumer` combines a builder and
a listener when one widget needs both.

```dart
BlocListener<CheckoutCubit, CheckoutState>(
  listenWhen: (previous, current) => current is CheckoutSucceeded || current is CheckoutFailed,
  listener: (context, state) {
    if (state is CheckoutSucceeded) {
      context.go('/orders/${state.orderId}');
    } else if (state is CheckoutFailed) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(state.failure.message)));
    }
  },
  child: const CheckoutForm(),
)
```

## Cubit or Bloc?

Start with a Cubit: load, refresh, paginate and submit a form are all plain method calls. Switch
to a `Bloc` when you need to control how events arrive over time, such as a search that cancels
the previous request when the user keeps typing. A Bloc receives event objects, and
[bloc_concurrency](https://pub.dev/packages/bloc_concurrency) transformers decide how they run.

```dart
sealed class SearchEvent {}

final class QueryChanged extends SearchEvent {
  QueryChanged(this.query);
  final String query;
}

// SearchState is one immutable class: status, query, items and failure, with copyWith.
class SearchBloc extends Bloc<SearchEvent, SearchState> {
  SearchBloc(this._repository) : super(const SearchState()) {
    // restartable(): a new query cancels the handler still running for the old one.
    on<QueryChanged>(_onQueryChanged, transformer: restartable());
  }

  final ProductRepository _repository;

  Future<void> _onQueryChanged(QueryChanged event, Emitter<SearchState> emit) async {
    emit(state.copyWith(status: Status.loading, query: event.query));
    final result = await _repository.search(event.query);
    emit(switch (result) {
      Ok(:final value) => state.copyWith(status: Status.success, items: value),
      Err(:final failure) => state.copyWith(status: Status.failure, failure: failure),
    });
  }
}
```

The widget sends events with `context.read<SearchBloc>().add(QueryChanged(text))`. Use
`droppable()` to ignore repeated taps on a submit button while the first request runs.

## Where each piece of state lives

| State | Where | Example |
| --- | --- | --- |
| One widget's UI state | `setState`, controllers | Password visibility, selected tab |
| One screen's data | A Cubit provided by the page | The orders list, a form submission |
| App-wide state | A top-level cubit above `MaterialApp` | Auth session, theme mode |
| Server data | The repository and its cache | Orders, products, profile |

Keep one source of truth for each piece: don't copy the same list into two cubits. Test cubits
with [bloc_test](https://pub.dev/packages/bloc_test), and see [Architecture](/flutter/architecture)
for how repositories feed them and [Async programming](/dart/async) for the Futures behind them.

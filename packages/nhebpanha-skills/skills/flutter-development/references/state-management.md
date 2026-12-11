# State management reference (BLoC / Cubit)

## Cubit or Bloc?

- **Cubit** for straightforward flows: load, refresh, paginate, submit a form.
- **Bloc** when events need transformations: debounced search (`restartable()`), drop
  duplicate taps (`droppable()`), or an audit trail of user intents.

## State shape

Prefer a sealed class per screen state, or one immutable class with a status enum when the
screen keeps data while loading more:

```dart
enum Status { initial, loading, success, failure }

class SearchState {
  const SearchState({this.status = Status.initial, this.items = const [], this.query = '', this.failure});
  final Status status;
  final List<Product> items;
  final String query;
  final AppFailure? failure;

  SearchState copyWith({Status? status, List<Product>? items, String? query, AppFailure? failure}) =>
      SearchState(
        status: status ?? this.status,
        items: items ?? this.items,
        query: query ?? this.query,
        failure: failure,
      );
}
```

## Debounced search with bloc_concurrency

```dart
on<QueryChanged>(
  (event, emit) async {
    emit(state.copyWith(status: Status.loading, query: event.query));
    final result = await _repo.search(event.query);
    emit(result.fold(
      (items) => state.copyWith(status: Status.success, items: items),
      (f) => state.copyWith(status: Status.failure, failure: f),
    ));
  },
  transformer: (events, mapper) => restartable<QueryChanged>()(
    events.debounce(const Duration(milliseconds: 300)),
    mapper,
  ),
);
```

## Side effects

- Navigation, snackbars and dialogs belong in `BlocListener` with `listenWhen`.
- Never call `Navigator` or `ScaffoldMessenger` from inside a cubit.

## Lifetime

- Provide a cubit at the route that owns it (`BlocProvider` in the route builder).
- Close streams and realtime channels in `close()`.
- Global app state (auth session, theme) lives in a small number of top-level cubits.

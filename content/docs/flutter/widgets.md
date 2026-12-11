---
title: Widgets
summary: Build Flutter UI from small widgets - stateless and stateful widgets, layout, constraints, lists, keys, const and theming.
---

Everything on screen in Flutter is a widget: text, padding, a row, a whole page. A widget is an
immutable description of part of the UI. You build screens by combining small widgets, and
Flutter rebuilds them cheaply whenever the data they show changes.

## Stateless and stateful widgets

A `StatelessWidget` shows only what it receives through its constructor. Most of your widgets
should be stateless.

```dart
class Greeting extends StatelessWidget {
  const Greeting({super.key, required this.name});

  final String name;

  @override
  Widget build(BuildContext context) => Text('Hello, $name');
}
```

A `StatefulWidget` keeps mutable state in a separate `State` object that survives rebuilds. Call
`setState` to change it; Flutter then calls `build` again.

```dart
class Counter extends StatefulWidget {
  const Counter({super.key});

  @override
  State<Counter> createState() => _CounterState();
}

class _CounterState extends State<Counter> {
  int _count = 0;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text('$_count'),
        IconButton(
          icon: const Icon(Icons.add),
          tooltip: 'Add one',
          onPressed: () => setState(() => _count++),
        ),
      ],
    );
  }
}
```

Create controllers (`TextEditingController`, `AnimationController`, `ScrollController`) in
`initState` and release them in `dispose`. State that other screens need, or that comes from the
network, belongs in a Cubit instead: see [State management](/flutter/state-management).

## Compose small widgets

Split a screen into widget classes rather than helper methods that return widgets. A class can
be `const`, gets its own `BuildContext`, and rebuilds on its own instead of with the whole page.

```dart
class OrderTile extends StatelessWidget {
  const OrderTile({super.key, required this.order, this.onTap});

  final Order order;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return ListTile(
      onTap: onTap,
      leading: const CircleAvatar(child: Icon(Icons.receipt_long)),
      title: Text(order.customerName, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text(order.address, maxLines: 1, overflow: TextOverflow.ellipsis),
      trailing: Text(order.totalLabel, style: textTheme.titleMedium),
    );
  }
}
```

Keep `build` fast and free of side effects: no network calls, parsing or sorting. Flutter may
call it many times per second.

## Layout: Row, Column, Expanded and Stack

`Row` and `Column` lay children out along one axis. `Expanded` makes a child fill the remaining
space; `Flexible` lets it take up to its share but stay smaller if its content is smaller.
`Stack` places children on top of each other, positioned with `Positioned`.

```dart
Row(
  spacing: 12,
  children: [
    const Icon(Icons.local_shipping),
    // Takes the width left after the icon and the price.
    Expanded(child: Text(order.address, overflow: TextOverflow.ellipsis)),
    Text(order.totalLabel),
  ],
)

Stack(
  children: [
    Positioned.fill(child: Image.network(product.imageUrl, fit: BoxFit.cover)),
    const Positioned(top: 8, right: 8, child: Chip(label: Text('New'))),
  ],
)
```

Use `Padding` and `SizedBox` for space, `Align` and `Center` for position, and `Wrap` when items
should flow onto the next line.

## Constraints go down, sizes go up

Every layout follows one rule: **constraints go down, sizes go up, and the parent sets the
position.** A parent tells each child the minimum and maximum width and height it may use. The
child picks a size within those limits and reports it back. The parent then places the child.

Most layout errors are a child that was given no limit:

- **"Vertical viewport was given unbounded height"**: a `ListView` inside a `Column`. The column
  lets children be as tall as they like, and a list wants all the height it can get. Wrap the
  list in `Expanded`.
- **"A RenderFlex overflowed by N pixels"**: a long `Text` in a `Row`. Wrap it in `Expanded` or
  `Flexible` so it gets a maximum width and can ellipsize or wrap.

```dart
Column(
  children: [
    const SearchField(),
    // The list gets exactly the height left below the search field.
    Expanded(child: OrderList(orders: orders)),
  ],
)
```

## Lists, keys and const

Build long or growing lists with `ListView.builder`. It creates only the items on screen, so ten
thousand orders cost the same as twenty.

```dart
ListView.builder(
  itemCount: orders.length,
  itemBuilder: (context, index) {
    final order = orders[index];
    return OrderTile(key: ValueKey(order.id), order: order);
  },
)
```

- **Keys** tell Flutter which widget is which when a list changes. Give items a `ValueKey` from a
  stable ID so state and animations stay with the right row after an insert, delete or reorder.
  Never create a `UniqueKey()` inside `build`: it throws the state away on every rebuild.
- **`const`** widgets are created once at compile time, and Flutter skips rebuilding them. Write
  `const` wherever the analyzer allows it, and turn on the lint so it reminds you.

```yaml
# analysis_options.yaml
include: package:flutter_lints/flutter.yaml

linter:
  rules:
    prefer_const_constructors: true
```

## Theming with Theme.of(context)

Define colors and text styles once in `ThemeData` and read them with `Theme.of(context)`, so
light and dark mode both work without changes to your widgets.

```dart
MaterialApp(
  theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo)),
  darkTheme: ThemeData(
    colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo, brightness: Brightness.dark),
  ),
  themeMode: ThemeMode.system,
  home: const OrdersPage(),
)
```

```dart
final theme = Theme.of(context);

Text(
  'Total',
  style: theme.textTheme.titleMedium?.copyWith(color: theme.colorScheme.primary),
)
```

Avoid hard-coded `Color(0xFF...)` values and font sizes in widgets. For tokens Material doesn't
have, such as a brand spacing scale, add a `ThemeExtension` to `ThemeData.extensions`. Next, give
these widgets data in [State management](/flutter/state-management).

---
title: Basics
summary: The Dart you use every day - variables, types, functions, collections, control flow, classes, records and patterns.
---

This page is a tour of the Dart syntax you meet in every Flutter file. Each example runs as is
in [DartPad](https://dartpad.dev) or inside a `main()` function.

## Variables: var, final and const

Use `final` for a value that is set once, `const` for a value known at compile time, and `var`
only when the variable really changes. Dart infers the type from the value.

```dart
const taxRate = 0.1; // compile-time constant
final createdAt = DateTime.now(); // set once, at runtime
var attempts = 0; // changes later
attempts++;

String name = 'Panha'; // explicit type, when it helps the reader
```

Prefer `final` by default. A `const` value is created once and shared, which is why Flutter
widgets marked `const` are cheap.

## Types and strings

The everyday types are `int`, `double`, `num`, `String`, `bool`, `List`, `Set`, `Map` and
`DateTime`. Every type is non-nullable unless you add `?` (see [Null safety](/dart/null-safety)).
Use `Object?` for "any value" and avoid `dynamic`, which turns off type checking.

```dart
final price = 12.5;
final quantity = 3;
final customer = 'Dara';

// Interpolation: $name for a variable, ${...} for an expression
print('$customer ordered $quantity items for \$${(price * quantity).toStringAsFixed(2)}');

final parsed = int.tryParse('42') ?? 0; // null if the text isn't a number
final multiline = '''
Line one
Line two''';
```

## Functions

Functions are values: you can store them, pass them and return them. Use `=>` for a body that is
one expression. Named parameters, in braces, make calls readable; mark the ones a caller must
pass with `required`.

```dart
int add(int a, int b) => a + b;

String greet(String name, {String greeting = 'Hello', required bool excited}) {
  return '$greeting, $name${excited ? '!' : '.'}';
}

// Optional positional parameters go in square brackets.
String label(String text, [int? count]) => count == null ? text : '$text ($count)';

void main() {
  print(add(2, 3)); // 5
  print(greet('Dara', excited: true)); // Hello, Dara!
  print(label('Orders', 4)); // Orders (4)

  final twice = (int x) => x * 2; // an anonymous function
  print([1, 2, 3].map(twice).toList()); // [2, 4, 6]
}
```

## Collections

Lists, sets and maps have literal syntax. Collection `if`, `for` and the spread operator `...`
build them without temporary variables, which is how Flutter builds lists of children.

```dart
final scores = [72, 95, 58, 88];
final tags = {'flutter', 'dart'}; // a Set: no duplicates
final stock = {'apple': 4, 'mango': 0}; // a Map<String, int>

final passed = scores.where((s) => s >= 60).toList(); // [72, 95, 88]
final total = scores.fold(0, (sum, s) => sum + s); // 313
final inStock = [for (final entry in stock.entries) if (entry.value > 0) entry.key]; // [apple]

final isAdmin = true;
final menu = ['Home', 'Orders', if (isAdmin) 'Admin', ...['Settings', 'Help']];
```

Reading a missing key from a map gives `null`, so `stock['pear']` has the type `int?`.

## Control flow

`if`, `for`, `while` and `switch` work as in other C-style languages. A `switch` expression
returns a value, and the compiler checks that every case is covered.

```dart
for (final score in scores) {
  if (score >= 90) {
    print('$score: excellent');
  } else if (score >= 60) {
    print('$score: passed');
  } else {
    print('$score: failed');
  }
}

String describe(int code) => switch (code) {
      200 => 'OK',
      401 || 403 => 'Not allowed',
      >= 500 => 'Server error',
      _ => 'Unexpected status $code',
    };
```

## Classes and constructors

Fields are usually `final`. `this.name` in a constructor assigns the field directly, named
constructors give alternative ways to create an object, and a `factory` constructor can return a
value it computed, such as one parsed from JSON.

```dart
class Product {
  const Product({required this.id, required this.name, this.priceCents = 0});

  // A named constructor that delegates to the main one.
  const Product.free({required String id, required String name}) : this(id: id, name: name);

  factory Product.fromJson(Map<String, dynamic> json) => Product(
        id: json['id'] as String,
        name: json['name'] as String,
        priceCents: json['price_cents'] as int? ?? 0,
      );

  final String id;
  final String name;
  final int priceCents;

  String get price => '\$${(priceCents / 100).toStringAsFixed(2)}'; // a getter

  Product copyWith({String? name, int? priceCents}) =>
      Product(id: id, name: name ?? this.name, priceCents: priceCents ?? this.priceCents);
}
```

Use `extends` to inherit, `implements` to promise an interface, and `with` to mix in a mixin.
A `sealed` class can only be extended in its own file, so a `switch` over its subclasses is
checked for completeness. That is how app states and failures are modelled in
[State management](/flutter/state-management).

## Records and patterns

A record groups a few values without a class. Patterns take values apart: in a declaration, in a
`switch` or in an `if-case`.

```dart
(double lat, double lng) center() => (11.5564, 104.9282);

void main() {
  final (lat, lng) = center(); // destructure a record

  final user = (name: 'Dara', role: 'admin'); // a record with named fields
  print(user.name);

  final json = <String, Object?>{'name': 'Mango', 'stock': 3};
  if (json case {'name': String name, 'stock': int stock} when stock > 0) {
    print('$name is in stock ($stock)');
  }
  print('$lat, $lng');
}
```

Use a record for a small, local result such as two values from one function. When the data has
a meaning in your app or travels between layers, give it a class. Next, see how Dart handles
missing values in [Null safety](/dart/null-safety).

---
title: Null Safety
summary: Work with Dart's sound null safety - nullable types, the null-aware operators, flow analysis, late, required and the mistakes to avoid.
---

In Dart, a variable can't hold `null` unless its type says so. The compiler checks this before
your code runs, so the classic "null is not an object" crash becomes a compile error you fix
while writing the code. Dart 3 only runs null-safe code, so every package you use follows these
rules too.

## Nullable and non-nullable types

A type without `?` never holds `null`. Add `?` when "no value" is a real, expected state, such as
an optional phone number or a user who hasn't signed in.

```dart
String name = 'Dara'; // can never be null
String? phone; // null until the user adds one

// name = null; // compile error
phone = '012 345 678'; // fine
phone = null; // also fine
```

You can't call a member on a nullable value directly, because it might not be there:
`phone.length` is a compile error. Handle the `null` case first, with the operators below or a
check the compiler can follow.

## The null-aware operators

| Operator | Meaning | Example |
| --- | --- | --- |
| `?.` | Call the member only if the value isn't null, otherwise give `null` | `phone?.length` |
| `??` | Use the right side when the left side is null | `phone ?? 'No phone'` |
| `??=` | Assign only if the variable is null | `cache ??= loadCache()` |
| `!` | Assert the value isn't null; throws if it is | `phone!.length` |
| `...?` | Spread a collection only if it isn't null | `[...?extraTags]` |

```dart
String? nickname;
final display = nickname?.trim() ?? 'Guest'; // 'Guest'

int? page;
page ??= 1; // page is now 1

// Null-aware elements (Dart 3.8 and later): left out when null
String? coupon;
final query = {'q': 'mango', 'coupon': ?coupon}; // {q: mango}
final tags = ['fruit', ?coupon]; // [fruit]
```

Null-aware elements need `sdk: ^3.8.0` (or later) in the `environment` section of
`pubspec.yaml`. They replace the older `if (coupon != null) 'coupon': coupon` pattern.

## Flow analysis and type promotion

The compiler follows your `if` statements and early returns. After a check proves a local
variable isn't null, its type is promoted from `String?` to `String` for the rest of that path.

```dart
int phoneLength(String? phone) {
  if (phone == null) return 0;
  return phone.length; // phone is a String here, no ! needed
}

void greet(Map<String, String> profile) {
  final name = profile['name']; // String? because the key may be missing
  if (name == null || name.isEmpty) {
    print('Hello!');
    return;
  }
  print('Hello, ${name.toUpperCase()}!'); // promoted to String
}
```

Promotion works on local variables, parameters and private `final` fields. It does not work on
public fields or getters, because another class could override them to return a different
value on the next read. Copy the value into a local variable, or match it with a pattern:

```dart
class Cart {
  Coupon? coupon;

  int discountCents(int totalCents) {
    if (coupon case final c?) return c.apply(totalCents); // c is a Coupon
    return 0;
  }
}
```

## late and required

`required` makes a named parameter mandatory, so it can be non-nullable without a default. Use
it instead of making the parameter nullable "just in case".

```dart
class OrderCard {
  const OrderCard({required this.orderId, this.note}); // note is truly optional

  final String orderId;
  final String? note;
}
```

`late` tells the compiler a non-nullable variable will be set before it is read. Use it for two
things: a field you initialize in `initState` or a setup method, and a value that should be
computed lazily, only on first use.

```dart
class _MapPageState extends State<MapPage> {
  late final TextEditingController _search; // set in initState, before build reads it
  late final _formatter = NumberFormat.currency(symbol: '\$'); // created on first use

  @override
  void initState() {
    super.initState();
    _search = TextEditingController();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }
}
```

If you read a `late` variable before it is set, it throws a `LateInitializationError` at
runtime. The compiler can't help you there, so keep `late` for these clear cases.

## Common mistakes

- **Using `!` to silence the compiler.** Every `!` is a crash waiting for the one case you didn't
  think of. Prefer an early return, a `??` default or a pattern. Keep `!` for values you know
  exist, such as a path parameter your route always defines.
- **Making everything nullable.** A nullable field pushes null checks into every caller. Make
  fields non-nullable and `required`, and use `?` only when "missing" is a real state.
- **Hiding bugs with defaults.** `name ?? ''` stops the error but shows an empty label. If the
  value must exist, fail loudly where the data enters the app, in the DTO.
- **Casting JSON as non-nullable.** `json['phone'] as String` throws when the key is missing or
  `null`. Cast optional fields with `as String?`.
- **Using a `bool?` as a condition.** `if (user?.isAdmin)` doesn't compile. Write
  `if (user?.isAdmin ?? false)` or `if (user?.isAdmin == true)`.
- **Migrating old code mechanically.** Dart 3 removed the automatic `dart migrate` tool, and
  adding `?` and `!` everywhere just moves the crashes. Decide for each field whether it can
  really be missing.

Next, learn how Dart waits for network calls and timers in [Async programming](/dart/async).

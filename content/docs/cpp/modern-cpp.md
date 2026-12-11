---
title: Modern C++
summary: RAII, smart pointers, move semantics, vocabulary types, the STL with ranges, and the C++20/23 features you can use today, with short examples.
---

Modern C++ is less about new syntax than about letting types manage resources for you. If you never
write `new` or `delete`, pass views instead of raw pointers and keep data `const` by default, most of
the classic C++ bugs disappear. The examples assume C++20 and mark what needs C++23; `#include` lines
are left out to keep them short.

## Ownership and RAII

RAII (Resource Acquisition Is Initialization) ties a resource to an object: the constructor acquires
it, the destructor releases it, and scope decides when. It works for memory, files, locks and sockets,
and it still runs when an exception unwinds the stack.

```cpp
struct FileCloser {
    void operator()(std::FILE* file) const noexcept { std::fclose(file); }
};
using File = std::unique_ptr<std::FILE, FileCloser>;

File open_file(const char* path, const char* mode) {
    File file{std::fopen(path, mode)};
    if (!file) throw std::runtime_error("cannot open file");
    return file;  // closed automatically when the last owner goes out of scope
}
```

Pick the owner type by how many owners there are:

- `std::unique_ptr<T>` from `std::make_unique<T>(...)`: one owner, no overhead. This is the default.
- `std::shared_ptr<T>` from `std::make_shared<T>(...)`: several owners with a reference count. Use it
  only when ownership is really shared, and break cycles with `std::weak_ptr`.
- Plain `const T&` (or `T*` when it may be null): borrowing. A function that only uses an object
  takes a reference, not a smart pointer.
- Containers: `std::vector<Order>` frees its elements, so most classes need no destructor at all
  (the "rule of zero").

## Move semantics

Copying a large object duplicates its data; moving hands over its buffer instead. `std::move` does not
move anything by itself: it marks a value as "you may steal from me". Return local objects plainly
(`return result;`): the compiler elides or moves the copy, and `return std::move(result);` can block that.

```cpp
class Report {
public:
    // Take by value, then move into the member: callers can copy or move in
    explicit Report(std::vector<std::string> lines) : lines_(std::move(lines)) {}
private:
    std::vector<std::string> lines_;
};

std::vector<std::string> lines = read_lines("server.log");
Report report{std::move(lines)};  // no copy of the strings
// lines is now valid but unspecified: assign to it or let it go, don't read it
```

## Everyday syntax

```cpp
const auto total = compute_total(cart);             // auto: when the type is obvious or long
for (const auto& order : orders) { print(order); }  // range-for: const auto& avoids copies

std::map<std::string, int> stock{{"apple", 3}, {"pear", 0}};
for (const auto& [name, qty] : stock) {             // structured bindings
    if (qty == 0) std::cout << name << " is sold out\n";
}
int threshold = 10'000;
auto is_large = [threshold](const Order& o) { return o.total_cents >= threshold; };
auto large_count = std::ranges::count_if(orders, is_large);
```

A lambda's capture list is explicit: `[threshold]` copies, `[&threshold]` references. Capture by
reference only when the lambda cannot outlive the variable, never in a callback that runs later.

## Vocabulary types

These standard types say what a value means, so the reader does not have to guess:

```cpp
// std::optional: a value or nothing, instead of -1 or nullptr
std::optional<int> parse_port(std::string_view text) {
    int port = 0;
    const char* end = text.data() + text.size();
    auto [ptr, ec] = std::from_chars(text.data(), end, port);
    if (ec != std::errc{} || ptr != end || port < 1 || port > 65535) return std::nullopt;
    return port;
}
const int port = parse_port(port_text).value_or(8080);

// std::span: a view over contiguous data (vector, array, C array) without copying
double average(std::span<const double> values) {
    if (values.empty()) return 0.0;
    double sum = 0.0;
    for (double v : values) sum += v;
    return sum / static_cast<double>(values.size());
}
```

`std::variant` holds exactly one of several types, like a sealed class in Dart:

```cpp
struct Loading {};
struct Loaded { std::vector<Order> orders; };
struct Failed { std::string message; };
using State = std::variant<Loading, Loaded, Failed>;

// Lets std::visit take one lambda per alternative
template <class... Ts> struct overloaded : Ts... { using Ts::operator()...; };
template <class... Ts> overloaded(Ts...) -> overloaded<Ts...>;
std::string describe(const State& state) {
    return std::visit(overloaded{
        [](const Loading&) { return std::string{"Loading"}; },
        [](const Loaded& s) { return std::format("{} orders", s.orders.size()); },
        [](const Failed& s) { return "Error: " + s.message; },
    }, state);
}
```

In C++23, `std::expected<T, E>` returns either a value or an error, which suits code that must not
throw. A `std::string_view` or `std::span` owns nothing: it points at memory someone else owns, which
makes it ideal as a function parameter and dangerous to store:

```cpp
std::string_view bad = make_greeting();  // returns std::string: the temporary dies at the semicolon
std::string good = make_greeting();      // own the data instead
```

Don't keep views in class members unless the owner clearly outlives the object, and don't pass a
`string_view` to a C API that expects a null-terminated string.

## Containers and algorithms

Default to `std::vector`; it is contiguous and cache friendly. Use `std::unordered_map` for lookups by
key, `std::map` when you need keys in order, and `std::array` for a fixed size. Call `reserve` when you
know the final size. Prefer algorithms to hand-written loops, and the ranges versions (C++20) to
iterator pairs:

```cpp
std::ranges::sort(orders, {}, &Order::total_cents);    // sort by a member (a projection)
std::erase_if(orders, [](const Order& o) { return o.cancelled; });

auto large_ids = orders
    | std::views::filter([](const Order& o) { return o.total_cents >= 10'000; })
    | std::views::transform(&Order::id);                // lazy: nothing runs yet
for (auto id : large_ids) { notify(id); }
auto ids = large_ids | std::ranges::to<std::vector>(); // C++23: collect into a container
```

Views borrow the underlying container, so never return one over a local vector.

## Const correctness and compile time

Make everything `const` that does not change, and mark member functions that don't modify the object
as `const`, so they can be called on a `const` object:

```cpp
class Cart {
public:
    void add(const Item& item) { items_.push_back(item); }
    [[nodiscard]] int total_cents() const {
        int sum = 0;
        for (const auto& item : items_) sum += item.price_cents * item.quantity;
        return sum;
    }
private:
    std::vector<Item> items_;
};

constexpr int square(int x) { return x * x; }   // usable at compile time and at run time
static_assert(square(4) == 16);
```

## C++20 and C++23 features to use today

Concepts state what a template needs, and turn pages of template errors into one readable line:

```cpp
template <typename T>
concept HasArea = requires(const T& shape) {
    { shape.area() } -> std::convertible_to<double>;
};

void print_area(const HasArea auto& shape) {
    std::cout << std::format("area = {:.2f}\n", shape.area());
}

struct Version {
    int major = 0, minor = 0, patch = 0;
    auto operator<=>(const Version&) const = default;  // ==, <, >, ... in one line
};
const Version v{.major = 2, .minor = 1};                // designated initializers
```

`std::format` brings Python-style formatting, checked at compile time; C++23 adds
`std::println("Saved {} rows", count);` in `<print>`, where your standard library has it. Set up
warnings and sanitizers from the [toolchain page](/cpp/toolchain) so the compiler checks the rules on
this page for you.

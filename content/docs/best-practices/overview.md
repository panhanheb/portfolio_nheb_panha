---
title: Best Practices
summary: Habits that keep a codebase easy to change, from readable code and automatic formatting to small commits, reviews, tests and performance.
---

Most of the cost of a project comes after its first release, when you or someone else has to change
code written months ago. The habits on this page make that cheap: code that explains itself, style
that tools enforce, changes small enough to review, and tests where a mistake would hurt. They apply
to every stack in these docs. Security has its own page, [Security](/best-practices/security).

## Readable code

### Names

A good name makes a comment unnecessary. Name things after what they mean in the product, not after
their type or how they are computed, and replace magic numbers with named constants.

```dart
// Before: what is 7, and what is status 3?
bool check(Order o) =>
    DateTime.now().difference(o.createdAt).inDays <= 7 && o.status == 3;

// After: the names say what the rule is
const refundWindow = Duration(days: 7);

bool canRequestRefund(Order order) =>
    order.status == OrderStatus.delivered &&
    DateTime.now().difference(order.createdAt) <= refundWindow;
```

### Small functions

A function does one thing at one level of detail. When you need a comment to separate its steps,
each step is probably a function of its own. Return early on errors instead of nesting `if` blocks,
and keep side effects (network, storage, navigation) at the edges, so the logic in the middle stays
easy to test.

### Comments and documentation

Code says what happens; comments say why. Write a comment when the reason isn't visible in the code:
a workaround, a business rule, a limit imposed by another system.

```ts
// Bad: repeats the code
// Convert cents to dollars
const amount = cents / 100

// Good: explains a decision
// Prices are stored in cents to avoid floating-point rounding; convert only for display.
const amount = cents / 100
```

Every project also has a README that says how to install, configure (`.env.example`), run, test and
deploy it. Update it in the same pull request that changes any of those steps.

## Formatting and linting

Let tools decide style, so reviews can focus on behavior. Turn on format on save in your editor
([VS Code](/setup/vs-code)) and run the same checks in CI, so nothing unformatted is merged.

| Stack | Format | Lint and type check |
| --- | --- | --- |
| Flutter | `dart format .` | `flutter analyze` |
| Nuxt | `npx prettier --write .`, or the project's formatter | `npx eslint .` and `npx nuxi typecheck` |
| Laravel | `./vendor/bin/pint` | `./vendor/bin/pint --test` in CI, plus static analysis if the project has it |

Treat warnings as work to do, not noise. A codebase with zero warnings shows a new one immediately; a
codebase with two hundred hides it.

## Small commits and focused pull requests

- **One logical change per commit.** A refactor and a bug fix are two commits, so each can be
  reviewed and reverted on its own.
- **Messages explain why.** The first line is a short summary in the imperative mood; the body says
  what was wrong and why this fixes it. Follow the project's prefix style, such as `feat:` and `fix:`,
  if it has one.
- **Pull requests fit in one review.** If a pull request takes more than one sitting to review, split
  it. The description says what changed, why, and how to test it, with screenshots for UI changes.

```text
fix(orders): keep the scroll position after a refresh

Refreshing rebuilt the list with new keys, so the position jumped to
the top. Items now use the order id as their key.
```

The branch and pull request routine is described in [Git workflow](/git/workflow).

## Review checklist

Read the description first, then the tests, then the code. Check:

- [ ] The change does one thing, and the description says why.
- [ ] Names explain intent; there is no dead code or commented-out code.
- [ ] Errors are handled, and users see a plain message, never a raw exception.
- [ ] Input is validated on the server, and access is checked where data is read or written.
- [ ] No secrets, tokens or personal data in code, logs, fixtures or screenshots.
- [ ] New logic and the fixed bug are covered by tests.
- [ ] Formatter, linter and type checks pass in CI.
- [ ] UI works in light and dark mode, on a small screen and with large text.
- [ ] README, `.env.example` and migrations are updated when setup or schema changes.

Comment on the code, not the person, and mark what blocks the merge and what is only a suggestion.

## Tests and performance

### Tests on the logic that matters

Write tests where a bug would cost the most: business rules, data mapping and parsing, state
transitions, permissions, and every bug you fix (write the failing test first). Skip tests that only
repeat the framework, such as a getter or a plain widget with no logic.

```bash
# Run the test suite of each stack
flutter test
npx vitest run
php artisan test
```

### Performance habits

- **Measure before you optimize**: Flutter DevTools in profile mode, Lighthouse for web pages,
  `explain analyze` for slow queries.
- **Fetch only what you need**: explicit columns, pagination, no unbounded lists.
- **Index what you filter and join on**, and avoid N+1 queries: eager load relations in Laravel with
  `with()`. See [PostgreSQL indexes](/postgresql/indexes).
- **Render less**: lazy lists in Flutter, rebuild only what changed, size and cache images.
- **Cache public responses** for a short time; never cache responses that depend on the user.

## Pages in this topic

:::cards
- :shield: [Security](/best-practices/security) Secrets, input validation, authorization, dependencies and safe logging.
- :merge: [Git workflow](/git/workflow) Branches, commits and pull requests, day to day.
- :play_circle: [GitHub Actions](/git/github-actions) Run formatting, linting and tests on every pull request.
- :stacks: [Project Structure](/project-structure/overview) Feature-first folders and clear layers.
:::

## Next steps

- Lock down secrets and data access with [Security](/best-practices/security).
- Set up branches, commits and reviews with [Git workflow](/git/workflow).
- Automate the checks on this page with [GitHub Actions](/git/github-actions).

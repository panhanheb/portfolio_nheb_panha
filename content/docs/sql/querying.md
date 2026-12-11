---
title: Querying
summary: Select, filter, sort and page rows, then group, join, use CTEs and window functions, change data with returning and handle NULL correctly.
---

Every example on this page uses the same three tables of a small shop, in PostgreSQL syntax. Most of
it is standard SQL; PostgreSQL-only parts are marked.

## The example schema

```sql
create table customers (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  country text,                                   -- may be NULL
  created_at timestamptz not null default now()
);

create table orders (
  id bigint generated always as identity primary key,
  customer_id bigint not null references customers (id),
  status text not null default 'pending',         -- pending, paid, shipped, cancelled
  total_cents integer not null,
  created_at timestamptz not null default now()
);

create table order_items (
  order_id bigint not null references orders (id) on delete cascade,
  sku text not null,
  quantity integer not null,
  unit_price_cents integer not null,
  primary key (order_id, sku)
);
```

## Selecting and filtering

Name the columns you need instead of `select *`: the query keeps working when someone adds a column,
and the database reads less.

```sql
select id, customer_id, total_cents, created_at
from orders
where status in ('paid', 'shipped')
  and created_at >= '2026-11-01'
  and total_cents between 1000 and 50000
order by created_at desc, id desc
limit 20;
```

Combine conditions with `and`, `or` and `not`, and use parentheses whenever you mix `and` with `or`.
`like 'Sok%'` matches a prefix; PostgreSQL also has `ilike` for case-insensitive matching. Without
`order by` the row order is undefined, so always sort, and add a unique column (`id`) as a tie-breaker.

### Pagination: offset or keyset

`limit 20 offset 40` is simple and lets users jump to page 3, but the database still reads and throws
away the first 40 rows, and rows shift between pages when new orders arrive. For feeds and infinite
scroll, use keyset pagination: remember the last row you showed and ask for rows after it.

```sql
-- Next page: pass the created_at and id of the last row on the current page
select id, total_cents, created_at
from orders
where customer_id = 42
  and (created_at, id) < ('2026-11-30 10:15:00+07', 9811)
order by created_at desc, id desc
limit 20;
```

With an index on `(customer_id, created_at, id)` every page costs the same, however deep you go. See
[composite indexes](/postgresql/indexes).

## Aggregates and grouping

Aggregates (`count`, `sum`, `avg`, `min`, `max`) collapse many rows into one value. With `group by`,
you get one result row per group.

```sql
select customer_id,
       count(*) as orders,
       sum(total_cents) as spent_cents,
       count(*) filter (where status = 'cancelled') as cancelled   -- PostgreSQL and SQLite
from orders
where created_at >= now() - interval '90 days'
group by customer_id
having sum(total_cents) > 100000
order by spent_cents desc;
```

`where` filters rows before grouping; `having` filters the groups after. Every selected column must
either be in `group by` or inside an aggregate.

## Joins

A join combines rows of two tables on a condition, usually a foreign key.

- **Inner join** (`join`) keeps only rows that match on both sides. An order always has a customer,
  so this lists every order with its customer's name.
- **Left join** keeps every row of the left table, and fills the right side's columns with NULL when
  nothing matches. Use it for "customers and their orders, including customers with none".

```sql
select o.id, c.name, o.total_cents
from orders o
join customers c on c.id = o.customer_id;

select c.id, c.name, count(o.id) as paid_orders
from customers c
left join orders o on o.customer_id = c.id and o.status = 'paid'
group by c.id, c.name;
```

Two classic mistakes: putting `o.status = 'paid'` in the `where` clause of a left join removes the
customers without orders (their `o.status` is NULL), so filter the right table in the `on` clause.
And joining `orders` to `order_items` repeats each order once per item, so `sum(o.total_cents)` after
that join counts orders several times; aggregate the items first.

## Subqueries, CTEs and window functions

A subquery is a query inside another. `exists` is the clearest way to ask "is there a related row":

```sql
-- Customers who have never ordered
select c.id, c.email
from customers c
where not exists (select 1 from orders o where o.customer_id = c.id);
```

A CTE (`with`) names a subquery so you can read the query top to bottom:

```sql
with item_totals as (
  select order_id, sum(quantity * unit_price_cents) as items_cents
  from order_items
  group by order_id
)
select o.id, o.total_cents, t.items_cents
from orders o
join item_totals t on t.order_id = o.id
where o.total_cents <> t.items_cents;    -- orders whose total doesn't match their items
```

Window functions compute a value across related rows without collapsing them, which `group by` can't.
`rank()`, `lag()` (the previous row's value) and `avg(...) over (...)` work like these two:

```sql
-- Each customer's latest order
select id, customer_id, total_cents
from (
  select o.*, row_number() over (partition by customer_id order by created_at desc) as rn
  from orders o
) ranked
where rn = 1;

-- Running total of each customer's spending
select customer_id, created_at, total_cents,
       sum(total_cents) over (partition by customer_id order by created_at) as running_cents
from orders;
```

## Changing data

In PostgreSQL (and SQLite), `returning` hands back the rows you changed, so you get generated ids and
defaults without a second query:

```sql
insert into customers (name, email) values ('Sok Dara', 'dara@example.com')
returning id, created_at;

update orders set status = 'paid'
where id = 9811 and status = 'pending'    -- only if it is still pending
returning id, status;

delete from orders
where status = 'cancelled' and created_at < now() - interval '1 year'
returning id;

-- Upsert (PostgreSQL): insert, or update the existing row with the same email
insert into customers (name, email) values ('Sok Dara', 'dara@example.com')
on conflict (email) do update set name = excluded.name
returning id;
```

An `update` or `delete` without `where` touches every row. Run risky changes inside `begin`, check the
`returning` output, then `commit` or `rollback`. PostgreSQL 18 and later can also return the values
before the change: `returning old.status, new.status`.

## NULL handling

NULL means "unknown", and any comparison with unknown is unknown, which `where` treats as false.

- `where country = null` never matches. Use `is null` and `is not null`.
- `coalesce(country, 'Unknown')` replaces NULL with a default; `coalesce(sum(total_cents), 0)` turns
  the NULL sum of zero rows into 0.
- `count(*)` counts rows; `count(country)` counts only non-NULL values.
- `a is distinct from b` compares like `<>` but treats two NULLs as equal.
- `not in (select ...)` returns no rows at all if the subquery yields a single NULL. Use `not exists`.
- PostgreSQL sorts NULLs last in ascending order and first in descending order. Say what you want with
  `order by country nulls last`, or avoid NULLs with `not null` columns: see
  [schema design](/sql/schema-design#constraints).

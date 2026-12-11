---
title: Indexes
summary: Speed up queries with B-tree, composite, partial, expression and GIN indexes, read EXPLAIN output, and add or remove indexes without downtime.
---

An index is a separate, sorted structure that lets PostgreSQL find rows without reading the whole
table. The right index turns a 60 ms query into a fraction of a millisecond; the wrong ones only slow
down writes. Index for the queries you actually run, and check the result with `explain`.

## B-tree indexes

`create index` builds a B-tree unless you ask for another type. A B-tree keeps values sorted, so it
serves equality (`=`, `in`), ranges (`<`, `>`, `between`), `order by` and prefix matches. Primary keys
and `unique` constraints create one automatically; foreign keys do not.

```sql
create index orders_customer_id_idx on orders (customer_id);
```

Name indexes `<table>_<columns>_idx` (PostgreSQL picks a similar name if you leave it out), so plans
and error messages tell you what they are. Indexes don't help a query that returns a large share of
the table, or a column with only a few distinct values: reading the table directly is then faster,
and the planner knows it.

## Composite indexes and column order

An index on several columns is sorted by the first column, then the second within it, and so on, like
a phone book sorted by family name, then given name. Order the columns this way:

1. Columns compared with `=` first.
2. Then the column used for a range or for `order by`.

```sql
-- Serves: where customer_id = ? order by created_at desc limit 20
create index orders_customer_created_idx on orders (customer_id, created_at);
```

The same index also serves `where customer_id = ?` alone, but not `where created_at > ?` alone: a
phone book doesn't help you find everyone named Dara. (PostgreSQL 18 can sometimes skip through the
first column when it has few distinct values, but don't design for it.) A B-tree can be read
backwards, so `created_at desc` needs no separate index; declare `desc` only when the query mixes
directions, as in `order by created_at desc, id asc`.

Add `include` to store extra columns in the index so the query never touches the table, an
index-only scan:

```sql
create index orders_customer_created_total_idx on orders (customer_id, created_at) include (total_cents);
```

## Partial and expression indexes

A partial index covers only the rows that match a condition. It is smaller and cheaper to maintain,
and the query must include the same condition for the planner to use it:

```sql
-- Only pending orders, which the dashboard polls; shipped orders are never searched this way
create index orders_pending_created_idx on orders (created_at) where status = 'pending';

-- Unique among rows that aren't soft-deleted
create unique index customers_email_active_key on customers (lower(email)) where deleted_at is null;
```

An expression index stores the result of an expression. The query must use the exact same expression:

```sql
create index customers_email_lower_idx on customers (lower(email));

select id from customers where lower(email) = lower('Dara@Example.com');   -- uses the index
select id from customers where email = 'Dara@Example.com';                 -- does not
```

## GIN for JSONB and full-text search

A GIN index maps each element inside a value (a JSON key, a word) to the rows that contain it.

### JSONB in short

`jsonb` stores JSON in a parsed binary form. `->` returns a JSON value, `->>` returns text, and `@>`
asks "does the document contain this":

```sql
create table products (
  id bigint generated always as identity primary key,
  name text not null,
  attributes jsonb not null default '{}'
);

-- One GIN index answers @> for any key
create index products_attributes_idx on products using gin (attributes jsonb_path_ops);

select id, name from products where attributes @> '{"color": "black", "wireless": true}';

-- A B-tree on one key you filter or sort by often (note the double parentheses)
create index products_brand_idx on products ((attributes ->> 'brand'));
select id, name from products where attributes ->> 'brand' = 'Logitech';
```

`jsonb_path_ops` is smaller and faster for `@>`; use the default operator class
(`using gin (attributes)`) if you also need the key-exists operators `?`, `?|` and `?&`. If you filter
on a key in most queries, it probably wants to be a real column.

### Full-text search

```sql
alter table articles add column search tsvector
  generated always as (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(body, ''))) stored;

create index articles_search_idx on articles using gin (search);

select id, title
from articles
where search @@ websearch_to_tsquery('english', 'flutter riverpod -bloc')
order by ts_rank(search, websearch_to_tsquery('english', 'flutter riverpod -bloc')) desc
limit 10;
```

Keep `stored`: since PostgreSQL 18, generated columns are virtual by default, and virtual columns
can't be indexed. For "contains" searches such as `ilike '%phone%'`, the `pg_trgm` extension adds a
GIN operator class: `create index on products using gin (name gin_trgm_ops);`.

## Reading EXPLAIN

`explain` shows the plan PostgreSQL chose; `explain (analyze, buffers)` also runs the query and
reports real times and how much data it touched. Since PostgreSQL 18, `analyze` includes buffers
automatically.

```sql
explain (analyze, buffers, costs off)
select id, total_cents from orders where customer_id = 42 order by created_at desc limit 20;
```

Without an index (output trimmed; the exact format varies by version):

```text
Limit (actual time=61.420..61.425 rows=20 loops=1)
  Buffers: shared hit=8334
  ->  Sort (actual time=61.418..61.421 rows=20 loops=1)
        Sort Key: created_at DESC
        ->  Seq Scan on orders (actual time=0.019..61.102 rows=1180 loops=1)
              Filter: (customer_id = 42)
              Rows Removed by Filter: 998820
Execution Time: 61.460 ms
```

With `orders_customer_created_idx`:

```text
Limit (actual time=0.031..0.058 rows=20 loops=1)
  Buffers: shared hit=24
  ->  Index Scan Backward using orders_customer_created_idx on orders (actual time=0.030..0.055 rows=20 loops=1)
        Index Cond: (customer_id = 42)
Execution Time: 0.079 ms
```

What to look for:

- Read from the most indented node outwards; each node feeds its parent.
- A `Seq Scan` with a large `Rows Removed by Filter` on a big table is the classic missing index.
- Estimated rows far from actual rows (run without `costs off` to see estimates) mean stale
  statistics: run `analyze orders;`.
- `Buffers: shared hit` pages came from memory, `read` pages from disk. Fewer is better.
- Times are per loop: multiply by `loops` for nodes inside a nested loop.

`explain analyze` really executes the statement. Wrap an `update` or `delete` in `begin` and
`rollback` when you analyze it.

## Adding indexes safely

Every index has a price: each insert, and each update of an indexed column, must update it too, and
it takes disk space and cache memory. A write-heavy table with ten indexes pays ten times.

A plain `create index` blocks writes to the table until it finishes, which can take minutes on a
large table. In production, build it concurrently:

```sql
create index concurrently orders_customer_created_idx on orders (customer_id, created_at);

-- If the build failed, it leaves an INVALID index behind: find it, drop it, try again
select indexrelid::regclass as index_name from pg_index where not indisvalid;
drop index concurrently orders_customer_created_idx;
```

`concurrently` takes longer and can't run inside a transaction block. Many migration tools wrap each
migration in a transaction, so check how yours lets you opt out. `reindex index concurrently` rebuilds
a bloated index the same way.

## Finding unused and missing indexes

PostgreSQL counts how often each index is used. Indexes that are never scanned only cost you writes:

```sql
select s.relname as table_name,
       s.indexrelname as index_name,
       s.idx_scan,
       s.last_idx_scan,                                   -- PostgreSQL 16 and later
       pg_size_pretty(pg_relation_size(s.indexrelid)) as size
from pg_stat_user_indexes s
join pg_index i on i.indexrelid = s.indexrelid
where s.idx_scan = 0
  and not i.indisunique                                   -- keep primary keys and unique indexes
order by pg_relation_size(s.indexrelid) desc;
```

The counters are per server and start from the last statistics reset, so check that they cover a
normal week and any read replicas before you drop an index.

To find missing indexes, start from the slowest queries. The `pg_stat_statements` extension records
them (Supabase enables it by default; self-hosted servers need it in `shared_preload_libraries`):

```sql
select calls, round(mean_exec_time::numeric, 1) as mean_ms, query
from pg_stat_statements
order by total_exec_time desc
limit 10;
```

Run `explain (analyze, buffers)` on the top entries and index what the plans ask for. For query
patterns, see [SQL querying](/sql/querying); for indexes behind row level security policies, see
[Supabase RLS](/supabase/row-level-security#performance).

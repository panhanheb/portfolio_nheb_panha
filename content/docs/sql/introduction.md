---
title: Introduction
summary: What SQL is, how to create and query your first table in SQLite or PostgreSQL, and where SQL shows up in Flutter, Laravel and Supabase projects.
---

Almost every app you build stores its data in a relational database, and SQL is how you talk to it.
Even when an ORM or a client library writes the queries for you, knowing SQL is what lets you read
slow-query logs, design tables that stay correct and fix the bug the ORM can't explain.

## What is SQL?

SQL (Structured Query Language) is a declarative language for relational databases. Data lives in
tables made of rows and columns; you describe the result you want ("paid orders from this month,
newest first") and the database decides how to find it, using indexes when they help. The same
statements create tables, change data and control who may access it.

The core of SQL is standardized, so `select`, `join`, `group by` and `insert` work the same in
PostgreSQL, SQLite, MySQL and SQL Server. Each database adds its own extras. These docs use
PostgreSQL, the database behind Supabase, and say so when a feature is PostgreSQL-specific.

## Getting started

:::steps
1. **Open a database**
   SQLite needs no server: `sqlite3` creates a database file on first use. If you have PostgreSQL installed (see [installation](/postgresql/installation)), create a database and connect with `psql`.
2. **Create a table**
   At the prompt, paste the `create table` and `insert` statements shown below.
3. **Query it**
   Run the `select` and change it: filter by another column, sort the other way, count the rows.

```bash
# Option 1: SQLite opens (or creates) the file shop.db
sqlite3 shop.db

# Option 2: PostgreSQL, with a local server running
createdb shop
psql shop
```
:::

The statements to type at the prompt work in both databases:

```sql
create table customers (
  id integer primary key,
  name text not null,
  email text not null unique,
  created_at timestamp not null default current_timestamp
);

insert into customers (id, name, email) values
  (1, 'Sok Dara', 'dara@example.com'),
  (2, 'Chan Sreyneang', 'sreyneang@example.com');

select id, name, email
from customers
where email like '%@example.com'
order by name;
```

Statements end with a semicolon. Keywords are case-insensitive (`SELECT` and `select` are the same);
these docs write them in lowercase. Type `.quit` to leave SQLite and `\q` to leave psql. Real tables
let the database generate their ids; [schema design](/sql/schema-design#primary-keys) shows how.

## Core concepts

:::cards
- :search: [Querying](/sql/querying) Filter, sort, page, join, group and change data, with NULLs handled correctly.
- :schema: [Schema design](/sql/schema-design) Keys, constraints, types, naming, migrations and soft deletes.
:::

The vocabulary you will see on every page:

- **Table, row, column.** A table holds one kind of thing (customers); each row is one of them; each
  column has a type (`text`, `integer`, `timestamptz`).
- **Primary key.** The column (or columns) that identifies a row, unique and never NULL.
- **Foreign key.** A column that points at another table's primary key, such as `orders.customer_id`.
  The database refuses an order for a customer that does not exist.
- **NULL.** "Unknown or missing", which is not the same as an empty string or zero.
- **Transaction.** A group of statements that succeed or fail together.
- **Index.** A sorted structure that lets the database find rows without reading the whole table.
  See [PostgreSQL indexes](/postgresql/indexes).

## Transactions in one example

Moving money between two accounts must never apply only half the change. A transaction makes the two
updates one unit: if anything fails before `commit`, run `rollback` (or disconnect) and neither change
is kept.

```sql
begin;

update accounts set balance_cents = balance_cents - 5000 where id = 1;
update accounts set balance_cents = balance_cents + 5000 where id = 2;

commit;
```

## SQL in your stack

You rarely type SQL into a production database by hand, but it is underneath every layer:

- **Supabase.** The client turns your calls into SQL through the Data API, and row level security
  policies are SQL expressions. See [Supabase](/supabase/introduction).
- **Laravel.** Eloquent builds SQL from PHP; `toSql()` and the query log show what it sends. See
  [Eloquent](/laravel/eloquent).
- **Flutter.** Apps reach a server database through an API, never directly. On the device itself,
  SQLite (through packages such as sqflite or drift) stores offline data.

This Flutter query with `supabase_flutter`:

```dart
final orders = await supabase
    .from('orders')
    .select('id, total_cents')
    .eq('status', 'paid')
    .order('created_at', ascending: false)
    .limit(20);
```

asks PostgreSQL for the same rows as:

```sql
select id, total_cents
from orders
where status = 'paid'
order by created_at desc
limit 20;
```

## Next steps

- [Querying](/sql/querying): filtering, joins, aggregates, window functions and `returning`.
- [Schema design](/sql/schema-design): tables that keep bad data out.
- [PostgreSQL](/postgresql/introduction): the database these pages use, and how to run it.

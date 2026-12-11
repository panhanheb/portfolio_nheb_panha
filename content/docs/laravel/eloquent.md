---
title: Eloquent
summary: Define Eloquent models and migrations, relate them, load relations without N+1 queries, and paginate and write data safely.
---

Eloquent is Laravel's ORM: each table has a model class and each row is an instance of it. The
examples use a small portfolio schema (users own projects, projects have tags); the patterns are
the same for anything else you store in [PostgreSQL](/postgresql/introduction).

## Models and migrations

`php artisan make:model Project -mf` creates the model, a migration (`-m`) and a factory (`-f`).
Describe the table in the migration: foreign keys, defaults and indexes belong in the database.

```php
// database/migrations/xxxx_xx_xx_xxxxxx_create_projects_table.php
Schema::create('projects', function (Blueprint $table) {
    $table->id();
    $table->foreignId('user_id')->constrained()->cascadeOnDelete();
    $table->string('title');
    $table->string('slug')->unique();
    $table->text('summary')->nullable();
    $table->string('status')->default('draft');
    $table->jsonb('meta')->nullable();
    $table->timestamp('published_at')->nullable();
    $table->timestamps();
    $table->index(['status', 'published_at']);
});
```

### Mass assignment and casts

```php
// app/Models/Project.php
class Project extends Model
{
    use HasFactory;

    // Only these columns can be set from an array (create, update, fill)
    protected $fillable = ['title', 'slug', 'summary', 'status', 'meta', 'published_at'];

    protected function casts(): array
    {
        return [
            'status' => ProjectStatus::class, // a string-backed PHP enum
            'meta' => 'array',                // jsonb <-> PHP array
            'published_at' => 'datetime',     // Carbon date object
        ];
    }
}
```

`$fillable` protects columns a client must never set, such as `user_id` or `is_admin`: pass
`$request->validated()`, never `$request->all()`. Laravel 13 also accepts the list as a
`#[Fillable([...])]` attribute. Casts work both ways: `$project->meta['color']` reads the JSON.

## Relationships

Relationships are methods that return a relation object, named after what they return:

```php
// app/Models/User.php
public function projects(): HasMany
{
    return $this->hasMany(Project::class);
}

// app/Models/Project.php
public function user(): BelongsTo
{
    return $this->belongsTo(User::class);
}

public function tags(): BelongsToMany
{
    // Pivot table project_tag: both model names, singular, in alphabetical order
    return $this->belongsToMany(Tag::class);
}
```

```php
// The pivot migration: two foreign keys and a composite primary key
Schema::create('project_tag', function (Blueprint $table) {
    $table->foreignId('project_id')->constrained()->cascadeOnDelete();
    $table->foreignId('tag_id')->constrained()->cascadeOnDelete();
    $table->primary(['project_id', 'tag_id']);
});

// Creating through the relation sets user_id for you
$project = $request->user()->projects()->create($request->validated());
$project->tags()->sync([1, 4]);   // exactly these tags, others removed
$project->tags()->attach(7);      // add one more
$project->user->name;             // property access loads the relation
```

## Eager loading and the N+1 problem

Reading a relation as a property runs a query the first time. In a loop, that is one query for
the list plus one per row: the N+1 problem.

```php
// 1 + 20 + 20 queries for 20 projects
foreach (Project::latest()->take(20)->get() as $project) {
    echo $project->user->name.' '.$project->tags->count();
}

// 3 queries, however many projects there are
$projects = Project::with(['user:id,name', 'tags'])->latest()->take(20)->get();

// Counts without loading the related rows: $project->tags_count
$projects = Project::withCount('tags')->get();
```

Make mistakes fail loudly during development, so they never reach production:

```php
// app/Providers/AppServiceProvider.php
public function boot(): void
{
    Model::preventLazyLoading(! $this->app->isProduction());
    Model::preventSilentlyDiscardingAttributes(! $this->app->isProduction());
}
```

The first line throws on lazy loading; the second throws when you fill a column missing from
`$fillable` instead of silently dropping the value.

## Query scopes

A local scope names a condition you use in many places. Mark a protected method with the
`#[Scope]` attribute and call it like a query method:

```php
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;

#[Scope]
protected function published(Builder $query): void
{
    $query->where('status', ProjectStatus::Published)->whereNotNull('published_at');
}

// Usage
$projects = Project::published()->latest('published_at')->get();
```

Scopes can take arguments after `$query`, such as `ofType(Builder $query, string $type)`. Older
code names them `scopePublished()` instead; both work. Back their columns with
[indexes](/postgresql/indexes).

## Pagination

Never return a whole table. `paginate()` reads `?page=` from the request:

```php
// LIMIT/OFFSET plus a COUNT query: page numbers and a total
$projects = Project::published()->latest('published_at')->paginate(20);
// No COUNT query: only next and previous pages
$projects = Project::published()->latest('published_at')->simplePaginate(20);
// Keyset pagination: stable and fast for long feeds and infinite scroll
$projects = Project::published()->orderByDesc('id')->cursorPaginate(20);
```

Returned from a route, a paginator becomes JSON with the rows under `data` plus paging fields
(`paginate` includes `total` and `last_page`). Wrapped in an
[API Resource](/laravel/api#controllers-validation-and-resources), it becomes `data`, `links` and
`meta`. For infinite scroll, `cursorPaginate` never skips or repeats rows when new items arrive.

## Transactions

Wrap writes that must succeed or fail together in `DB::transaction`. Any exception thrown inside
the closure rolls everything back:

```php
use Illuminate\Support\Facades\DB;

$order = DB::transaction(function () use ($user, $items) {
    $order = $user->orders()->create(['status' => 'pending']);
    foreach ($items as $item) {
        // Lock the row so two checkouts cannot sell the same stock
        $product = Product::whereKey($item['product_id'])->lockForUpdate()->firstOrFail();
        if ($product->stock < $item['quantity']) {
            throw new OutOfStockException($product);
        }
        $product->decrement('stock', $item['quantity']);
        $order->items()->create(['product_id' => $product->id, 'quantity' => $item['quantity']]);
    }
    return $order;
}, 3); // retry up to 3 times if the database reports a deadlock
```

Keep transactions short: no HTTP calls or emails inside them. Dispatch follow-up work once the
data is committed, for example `SendOrderConfirmation::dispatch($order)->afterCommit()`.

## Next steps

- [Building APIs](/laravel/api): expose these models as JSON with validation and auth.
- [Schema design](/sql/schema-design): choose keys, constraints and relations before coding.
- [SQL querying](/sql/querying): read the SQL that Eloquent generates.
- [PostgreSQL indexes](/postgresql/indexes): index the columns your scopes filter on.

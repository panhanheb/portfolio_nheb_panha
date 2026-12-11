---
title: Building APIs
summary: Build a versioned JSON API with Laravel for mobile and web clients, with validation, resources, Sanctum tokens, rate limits and tests.
---

This page builds a JSON API for a [Flutter app](/flutter/architecture) or a web frontend:
versioned routes, Form Requests, API Resources, Sanctum tokens, rate limits, predictable error
JSON and tests, using the `Project` model from [Eloquent](/laravel/eloquent).

## Set up API routes

API routes are not installed by default. `php artisan install:api` adds `routes/api.php` under
the `/api` prefix and installs Sanctum with its token table. Version the API from the first
endpoint: mobile apps stay installed for months, so `v1` must keep working after you ship `v2`.

```php
// routes/api.php (imports omitted in the snippets on this page)
Route::prefix('v1')->middleware('throttle:api')->group(function () {
    Route::post('auth/token', [AuthController::class, 'store'])->middleware('throttle:login');
    Route::middleware('auth:sanctum')->group(function () {
        Route::delete('auth/token', [AuthController::class, 'destroy']);
        Route::apiResource('projects', ProjectController::class);
    });
});
```

`apiResource` registers `index`, `store`, `show`, `update` and `destroy`; check them with
`php artisan route:list --path=api`. For a breaking change, add a `v2` group with `Api\V2`
controllers next to `v1` instead of editing `v1`.

## Controllers, validation and resources

```bash
# API controller (no create/edit) for Project, plus Store/Update Form Requests
php artisan make:controller Api/V1/ProjectController --api --model=Project --requests
php artisan make:resource ProjectResource
php artisan make:policy ProjectPolicy --model=Project
```

A Form Request validates input before the controller runs. Generated ones return `false` from
`authorize()`, which answers 403 to everyone: return `true` there (or a real check) first.

```php
// app/Http/Requests/StoreProjectRequest.php
public function rules(): array
{
    return [
        'title' => ['required', 'string', 'max:120'],
        'slug' => ['required', 'string', 'max:120', 'alpha_dash', 'unique:projects,slug'],
        'summary' => ['nullable', 'string', 'max:2000'],
    ];
}
```

An API Resource lists exactly which fields leave the server, so a new column never leaks:

```php
// app/Http/Resources/ProjectResource.php
public function toArray(Request $request): array
{
    return [
        'id' => $this->id,
        'title' => $this->title,
        'slug' => $this->slug,
        'summary' => $this->summary,
        'published_at' => $this->published_at?->toIso8601String(),
        'tags' => TagResource::collection($this->whenLoaded('tags')),
    ];
}
```

The controller stays thin: query, authorize, return a resource.

```php
// app/Http/Controllers/Api/V1/ProjectController.php
public function index(Request $request)
{
    $projects = $request->user()->projects()->with('tags')->latest()->paginate(20);
    return ProjectResource::collection($projects); // { data, links, meta }
}

public function store(StoreProjectRequest $request)
{
    $project = $request->user()->projects()->create($request->validated());
    return new ProjectResource($project); // 201, because the model was just created
}
```

In `show`, `update` and `destroy`, call `Gate::authorize('update', $project)` first: it runs the
matching `ProjectPolicy` method and answers 403 when it returns `false`.

## Token authentication with Sanctum

Add the `Laravel\Sanctum\HasApiTokens` trait to the `User` model. The app sends credentials and a
device name once, receives a token and sends it with every request:

```php
// app/Http/Controllers/Api/V1/AuthController.php
public function store(Request $request)
{
    $data = $request->validate([
        'email' => ['required', 'email'],
        'password' => ['required', 'string'],
        'device_name' => ['required', 'string', 'max:100'],
    ]);
    $user = User::where('email', $data['email'])->first();

    if (! $user || ! Hash::check($data['password'], $user->password)) {
        throw ValidationException::withMessages(['email' => ['The provided credentials are incorrect.']]);
    }
    $token = $user->createToken($data['device_name'])->plainTextToken;

    return response()->json(['token' => $token, 'user' => $user->only('id', 'name', 'email')], 201);
}
```

`destroy` logs out this device with `$request->user()->currentAccessToken()->delete()`. Clients
send `Authorization: Bearer <token>` and `Accept: application/json`; `auth:sanctum` answers `401`
without a valid token. In Flutter, keep the token in secure storage and add the headers in one
HTTP client ([Flutter architecture](/flutter/architecture)). Tokens never expire by default: set
`expiration` (minutes) in `config/sanctum.php` and schedule `sanctum:prune-expired`.

## Rate limits, errors and CORS

The `api` middleware group does not throttle by default, so the routes above attach
`throttle:api` and `throttle:login`. Define both limiters:

```php
// app/Providers/AppServiceProvider.php
public function boot(): void
{
    RateLimiter::for('api', fn (Request $request) =>
        Limit::perMinute(60)->by($request->user()?->id ?: $request->ip()));
    RateLimiter::for('login', fn (Request $request) =>
        Limit::perMinute(5)->by($request->input('email').'|'.$request->ip()));
}
```

Clients over the limit get `429` with a `Retry-After` header. Next, answer every `/api` error
with JSON, even without an `Accept` header, and keep model names out of 404 messages:

```php
// bootstrap/app.php
->withExceptions(function (Exceptions $exceptions): void {
    $exceptions->shouldRenderJsonWhen(fn (Request $r, Throwable $e) => $r->is('api/*') || $r->expectsJson());
    $exceptions->render(function (NotFoundHttpException $e, Request $request) {
        if ($request->is('api/*')) {
            return response()->json(['message' => 'Not found.'], 404);
        }
    });
})
```

Every error then has a `message`; validation errors (`422`) add an `errors` object keyed by
field, such as `{"title": ["The title field is required."]}`, ready to show next to form fields.

Native mobile apps are not subject to CORS; browsers are. If a web app on another origin calls
the API, run `php artisan config:publish cors` and list that origin in `allowed_origins` in
`config/cors.php` instead of `*`. More hardening advice is on [Security](/best-practices/security).

## Test your endpoints

Feature tests go through the whole stack. `Sanctum::actingAs` signs a user in without a real
token (the `ProjectFactory` here sets `'user_id' => User::factory()`):

```php
// tests/Feature/ProjectApiTest.php
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;

uses(RefreshDatabase::class);

test('users only see their own projects', function () {
    $user = User::factory()->create();
    Project::factory()->for($user)->count(2)->create();
    Project::factory()->count(3)->create();
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/projects')->assertOk()->assertJsonPath('meta.total', 2);
});

test('a project needs a title', function () {
    Sanctum::actingAs(User::factory()->create());
    $this->postJson('/api/v1/projects', ['slug' => 'demo'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['title']);
});
```

Run them with `php artisan test`, and add a guest case: without `actingAs`, the request must
`assertUnauthorized()`. In PHPUnit, the same assertions go in `test_...` methods of a `TestCase`.

## Next steps

- [Eloquent](/laravel/eloquent): eager loading and pagination behind these endpoints.
- [Flutter architecture](/flutter/architecture): the repository layer that calls this API.
- [Docker Compose](/docker/compose): run the API and PostgreSQL together.
- [GitHub Actions](/git/github-actions): run `php artisan test` on every pull request.

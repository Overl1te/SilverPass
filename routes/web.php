<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\LibraryController;
use App\Http\Controllers\TrackerBannersController;
use App\Http\Controllers\TrackerImportController;
use App\Http\Middleware\EnsureAdmin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

Route::get('/sitemap.xml', function () {
    $baseUrl = rtrim(config('app.public_url'), '/');
    $staticRoutes = [
        'home', 'tracker.import', 'characters.index', 'tier-list', 'guides', 'promocodes',
        'calculator', 'map', 'timeline', 'banner-schedule',
    ];
    $urls = collect($staticRoutes)->map(fn (string $name): string => $baseUrl.route($name, [], false));
    $entries = DB::table('content_entries')
        ->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->where('content_entries.status', 'published')
        ->where('content_entries.type', '!=', 'promo')
        ->where('content_translations.locale', 'ru')
        ->select('content_entries.type', 'content_entries.slug')
        ->get();

    foreach ($entries as $entry) {
        if (! preg_match('/^[a-z]+$/', $entry->type) || ! preg_match('/^[a-z0-9-]+$/', $entry->slug) || ($entry->type === 'character' && in_array($entry->slug, ['hugin', 'munin'], true))) {
            continue;
        }

        $urls->push($baseUrl.route('library.show', ['type' => $entry->type, 'slug' => $entry->slug], false));
    }

    return response()->view('sitemap', ['urls' => $urls->unique()])->header('Content-Type', 'application/xml; charset=UTF-8');
})->name('sitemap');

Route::get('/', function () {
    return view('tracker', [
        'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
    ]);
})->name('home');

Route::get('/tracker/import', function () {
    return view('tracker-import', [
        'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
    ]);
})->name('tracker.import');

Route::get('/tracker/banner-schedule', TrackerBannersController::class)->name('tracker.banner-schedule');
Route::post('/tracker/import-page', TrackerImportController::class)->middleware('throttle:1200,1')->name('tracker.import-page');
Route::get('/tracker/import-script', fn () => response(preg_replace('/^\xEF\xBB\xBF/', '', file_get_contents(base_path('import-history.ps1'))), 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'no-store']))->name('tracker.import-script');
Route::get('/tier-list', [LibraryController::class, 'tierList'])->name('tier-list');
Route::get('/characters', [LibraryController::class, 'characters'])->name('characters.index');
Route::get('/characters/data', [LibraryController::class, 'characterList'])->name('characters.data');

Route::redirect('/tracker', '/')->name('tracker');

Route::get('/calculator', function () {
    $rules = File::json(base_path('docs/gacha_rules.json'))['data'];

    return view('calculator', ['costPerPull' => $rules['cost_crystals_per_pull']]);
})->name('calculator');

Route::get('/guides', function () {
    return view('guides', ['entries' => DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->where('content_entries.type', 'guide')->where('content_entries.status', 'published')->where('content_translations.locale', 'ru')
        ->select('content_entries.slug', 'content_entries.cover_image', 'content_translations.title', 'content_translations.summary')->orderByDesc('content_entries.updated_at')->get()]);
})->name('guides');
Route::get('/promocodes', function () {
    return view('promocodes', ['entries' => DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->where('content_entries.type', 'promo')->where('content_entries.status', 'published')->where('content_translations.locale', 'ru')
        ->select('content_entries.slug', 'content_translations.title', 'content_translations.summary')->orderByDesc('content_entries.updated_at')->get(),
        'guide' => DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
            ->where('content_entries.type', 'guide')->where('content_entries.slug', 'kak-aktivirovat-promokody')->where('content_entries.status', 'published')
            ->where('content_translations.locale', 'ru')->first(['content_translations.title', 'content_translations.body']),
    ]);
})->name('promocodes');

Route::view('/map', 'map')->name('map');

Route::view('/timeline', 'timeline')->name('timeline');

Route::view('/banner-schedule', 'banner-schedule')->name('banner-schedule');

Route::get('/timeline/data', function () {
    $banners = collect(File::json(base_path('docs/banners.json'))['data'])
        ->filter(fn (array $banner): bool => in_array($banner['type'], ['limited_character', 'limited_motive'], true))
        ->map(function (array $banner): array {
            $isMotive = $banner['type'] === 'limited_motive';

            return [
                ...$banner,
                'type' => $isMotive ? 'banner_motive' : 'banner',
                'image' => $isMotive ? '/images/banners/limited-motive.webp' : '/images/banners/limited-character.webp',
                'variant' => str_contains($banner['name'], 'Роза') || str_contains($banner['name'], 'Войны') ? 'red' : 'gold',
            ];
        })->values();
    $events = collect(File::json(base_path('docs/events.json'))['data'])
        ->concat($banners)
        ->filter(fn (array $event): bool => ! empty($event['start']))
        ->sortByDesc('start')
        ->values();

    return response()->json($events);
})->name('timeline.data');

Route::view('/settings', 'settings')->name('settings');

Route::view('/privacy', 'privacy')->name('legal.privacy');
Route::view('/cookies', 'cookies')->name('legal.cookies');
Route::view('/terms', 'terms')->name('legal.terms');

Route::redirect('/library/character/hugin', '/library/character/detective', 301);
Route::redirect('/library/character/munin', '/library/character/detective', 301);

Route::get('/library/{type}/{slug}', function (string $type, string $slug) {
    $entry = DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->where('content_entries.type', $type)->where('content_entries.slug', $slug)
        ->where('content_entries.status', 'published')->where('content_translations.locale', 'ru')
        ->select('content_entries.*', 'content_translations.title', 'content_translations.summary', 'content_translations.body', 'content_translations.seo_title', 'content_translations.seo_description', 'content_translations.character_details')->first();
    abort_unless($entry, 404);
    $text = DB::table('translations')->where('locale', 'ru')->pluck('value', 'key');

    return view('entry', ['entry' => $entry, 'text' => $text]);
})->where(['type' => '[a-z]+', 'slug' => '[a-z0-9-]+'])->name('library.show');

Route::get('/admin', function () {
    return view('admin', [
        'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
        'authenticated' => (bool) (auth()->check() && auth()->user()->is_admin),
    ]);
})->name('login');

Route::post('/admin/login', [AdminController::class, 'login'])->middleware('throttle:5,1');
Route::middleware(['auth', EnsureAdmin::class])->prefix('admin')->group(function () {
    Route::post('/logout', [AdminController::class, 'logout']);
    Route::get('/tier-list', [AdminController::class, 'tierList']);
    Route::put('/tier-list', [AdminController::class, 'saveTierList']);
    Route::get('/entries', [AdminController::class, 'entries']);
    Route::post('/preview', [AdminController::class, 'preview']);
    Route::post('/images', [AdminController::class, 'uploadImage']);
    Route::post('/entries', [AdminController::class, 'save']);
    Route::put('/entries/{id}', [AdminController::class, 'save'])->whereNumber('id');
    Route::get('/translations', [AdminController::class, 'translations']);
    Route::put('/translations/{key}', [AdminController::class, 'saveTranslation']);
});

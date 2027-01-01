<?php

use App\Http\BannerSource;
use App\Http\CharacterLevelStats;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\BannerCalendarController;
use App\Http\Controllers\ClientErrorController;
use App\Http\Controllers\EditorAccessController;
use App\Http\Controllers\EditorialApiController;
use App\Http\Controllers\LibraryController;
use App\Http\Controllers\SearchIndexController;
use App\Http\Controllers\TrackerBannersController;
use App\Http\Controllers\TrackerImportController;
use App\Http\Controllers\YandexDriveController;
use App\Http\Middleware\AuthenticateEditor;
use App\Http\Middleware\EnsureAdmin;
use App\Http\Middleware\EnsureAdminAccessToken;
use App\Http\RelatedContent;
use App\Http\StructuredData;
use App\Http\TimelineEvents;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

Route::get('/sitemap.xml', function () {
    $baseUrl = rtrim(config('app.public_url'), '/');
    $staticRoutes = [
        'home', 'tracker.import', 'characters.index', 'tier-list', 'guides', 'promocodes',
        'calculator', 'planner', 'map', 'timeline', 'banner-schedule', 'catalog.motives', 'catalog.agnisias', 'catalog.insights', 'catalog.catalysts', 'catalog.gifts', 'catalog.materials', 'catalog.enemies', 'achievements', 'quests',
    ];
    $urls = collect($staticRoutes)->mapWithKeys(fn (string $name): array => [$name => ['url' => $baseUrl.route($name, [], false), 'lastmod' => null]]);
    // These public pages changed with the new contextual navigation on 1 January.
    $urls->put('home', ['url' => $baseUrl.route('home', [], false), 'lastmod' => '2027-01-01']);
    $urls->put('map', ['url' => $baseUrl.route('map', [], false), 'lastmod' => '2027-01-01']);
    $entries = DB::table('content_entries')
        ->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->where('content_entries.status', 'published')
        ->where('content_translations.locale', 'ru')
        ->select('content_entries.type', 'content_entries.slug', 'content_entries.updated_at', 'content_translations.updated_at as translation_updated_at')
        ->get();

    foreach ($entries as $entry) {
        if (! preg_match('/^[a-z]+$/', $entry->type) || ! preg_match('/^[a-z0-9-]+$/', $entry->slug) || ($entry->type === 'character' && in_array($entry->slug, ['hugin', 'munin'], true))) {
            continue;
        }

        $lastmod = StructuredData::entryModifiedAt($entry);
        if ($entry->type === 'promo') {
            if ($lastmod !== null && $lastmod > ($urls['promocodes']['lastmod'] ?? '')) {
                $urls->put('promocodes', ['url' => $baseUrl.route('promocodes', [], false), 'lastmod' => $lastmod]);
            }

            continue;
        }
        $urls->push(['url' => $baseUrl.route('library.show', ['type' => $entry->type, 'slug' => $entry->slug], false), 'lastmod' => $lastmod]);

        $indexName = match ($entry->type) {
            'character' => 'characters.index',
            'guide' => 'guides',
            'motive' => 'catalog.motives',
            'agnisia' => 'catalog.agnisias',
            'insight' => 'catalog.insights',
            'catalyst' => 'catalog.catalysts',
            'gift' => 'catalog.gifts',
            'material' => 'catalog.materials',
            'enemy' => 'catalog.enemies',
            default => null,
        };
        if ($indexName !== null && $lastmod !== null && $lastmod > ($urls[$indexName]['lastmod'] ?? '')) {
            $urls->put($indexName, ['url' => $urls[$indexName]['url'], 'lastmod' => $lastmod]);
        }
    }

    return response()->view('sitemap', ['urls' => $urls->unique('url')])->header('Content-Type', 'application/xml; charset=UTF-8');
})->name('sitemap');

Route::get('/', function () {
    return view('tracker', [
        'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
        'relatedEntries' => RelatedContent::guides(['gayd-dlya-novichkov-silver-palace-pervye-dni', 'otkroveniya-garant-shansy-silver-palace', 'alaya-roza-bild-gayd', 'zolushka-bild-gayd', 'kamennyy-put-silver-palace-vse-sunduki']),
    ]);
})->name('home');

Route::get('/tracker/import', function () {
    return view('tracker-import', [
        'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
    ]);
})->name('tracker.import');

Route::get('/tracker/banner-schedule', TrackerBannersController::class)->name('tracker.banner-schedule');
Route::get('/auth/yandex', [YandexDriveController::class, 'connect'])->name('yandex.connect');
Route::get('/auth/yandex/callback', [YandexDriveController::class, 'callback'])->name('yandex.callback');
Route::get('/tracker/yandex/status', [YandexDriveController::class, 'status'])->name('yandex.status');
Route::post('/tracker/yandex/disconnect', [YandexDriveController::class, 'disconnect'])->name('yandex.disconnect');
Route::get('/tracker/yandex/history', [YandexDriveController::class, 'read'])->middleware('throttle:60,1')->name('yandex.read');
Route::post('/tracker/yandex/history', [YandexDriveController::class, 'write'])->middleware('throttle:60,1')->name('yandex.write');
Route::post('/tracker/import-url', [TrackerImportController::class, 'exchangeUrl'])->middleware('throttle:1200,1')->name('tracker.import-url');
Route::post('/tracker/import-hashes', [TrackerImportController::class, 'hashIdentities'])->middleware('throttle:1200,1')->name('tracker.import-hashes');
Route::post('/tracker/import-page', TrackerImportController::class)->middleware('throttle:1200,1')->name('tracker.import-page');
Route::get('/tracker/import-script', fn () => response(preg_replace('/^\xEF\xBB\xBF/', '', file_get_contents(base_path('import-history.ps1'))), 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'no-store']))->name('tracker.import-script');
Route::post('/client-errors', ClientErrorController::class)->middleware('throttle:30,1')->name('client-errors');
Route::get('/tier-list', [LibraryController::class, 'tierList'])->name('tier-list');
Route::permanentRedirect('/characters', '/database/characters');
Route::get('/database/characters', [LibraryController::class, 'characters'])->name('characters.index');
Route::get('/characters/data', [LibraryController::class, 'characterList'])->name('characters.data');
Route::get('/database/motives', fn (LibraryController $library) => $library->catalog('motive'))->name('catalog.motives');
Route::get('/database/agnisias', fn (LibraryController $library) => $library->catalog('agnisia'))->name('catalog.agnisias');
Route::get('/database/insights', fn (LibraryController $library) => $library->catalog('insight'))->name('catalog.insights');
Route::get('/database/catalysts', fn (LibraryController $library) => $library->catalog('catalyst'))->name('catalog.catalysts');
Route::get('/database/gifts', fn (LibraryController $library) => $library->catalog('gift'))->name('catalog.gifts');
Route::get('/database/materials', fn (LibraryController $library) => $library->catalog('material'))->name('catalog.materials');
Route::get('/database/enemies', fn (LibraryController $library) => $library->catalog('enemy'))->name('catalog.enemies');

Route::redirect('/tracker', '/')->name('tracker');

Route::get('/calculator', function () {
    $rules = File::json(database_path('seeders/data/gacha_rules.json'))['data'];

    return view('calculator', ['costPerPull' => $rules['cost_crystals_per_pull']]);
})->name('calculator');

Route::get('/calculator/reward-data', function () {
    $rows = fn (string $kind) => array_map(fn (array $row) => [
        'id' => $row['id'], 'crystals' => $row['crystals'], 'unconfirmed' => $row['unconfirmed'],
    ], File::json(database_path('seeders/data/'.$kind.'.json')));

    // The calculator needs only one-time crystal rewards. Keep ordinary pickups
    // out of this mobile payload; the map still reads the complete static data.
    $map = File::json(public_path('images/map/rewards.json'));
    $crystalKinds = array_filter($map['kinds'], function (array $kind): bool {
        foreach ($kind['gives'] as [$id, $amount]) {
            if ((string) $id === '770002' && $amount > 0) {
                return true;
            }
        }

        return false;
    });
    $crystalMarkers = array_filter($map['markers'], fn (array $marker): bool => isset($crystalKinds[$marker['kind']]));

    return response()->json([
        'map' => ['kinds' => $crystalKinds, 'markers' => $crystalMarkers],
        'achievements' => $rows('achievements'),
        'quests' => $rows('quests'),
        'event' => [
            'id' => 'jaunts-first', 'crystals' => 120,
            'startsAt' => '2026-12-31T04:00:00+08:00',
            'expiresAt' => '2027-01-07T04:00:00+08:00',
        ],
    ]);
})->name('calculator.reward-data');

Route::get('/dossier', function () {
    $entries = DB::table('content_entries')
        ->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->whereIn('content_entries.type', ['character', 'motive'])
        ->where('content_entries.status', 'published')
        ->where('content_translations.locale', 'ru')
        ->whereNotIn('content_entries.slug', ['hugin', 'munin'])
        ->orderBy('content_translations.title')
        ->get(['content_entries.type', 'content_entries.slug', 'content_entries.cover_image', 'content_translations.title']);

    return view('dossier', ['entries' => $entries]);
})->name('dossier');

Route::get('/planner', function () {
    $publishedMaterials = DB::table('content_entries')->where('type', 'material')->where('status', 'published')->pluck('slug')->all();
    return view('planner', ['publishedMaterials' => $publishedMaterials]);
})->name('planner');

Route::get('/achievements', function () {
    return view('checklist', ['kind' => 'achievements', 'title' => 'Достижения', 'description' => 'Все 265 известных достижений Silver Palace: условия, медали, кристаллы и сохранение личного прогресса.', 'rows' => File::json(database_path('seeders/data/achievements.json'))]);
})->name('achievements');

Route::get('/quests', function () {
    return view('checklist', ['kind' => 'quests', 'title' => 'Задания', 'description' => 'Журнальные задания Silver Palace: крупные и малые дела, городские поручения, награды и чек-лист прохождения.', 'rows' => File::json(database_path('seeders/data/quests.json'))]);
})->name('quests');

Route::get('/guides', function () {
    return view('guides', ['entries' => DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->where('content_entries.type', 'guide')->where('content_entries.status', 'published')->where('content_translations.locale', 'ru')
        ->select('content_entries.slug', 'content_entries.cover_image', 'content_translations.title', 'content_translations.summary')->orderByDesc('content_entries.updated_at')->get()]);
})->name('guides');
Route::get('/promocodes', function () {
    return view('promocodes', ['entries' => DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
        ->where('content_entries.type', 'promo')->where('content_entries.status', 'published')->where('content_translations.locale', 'ru')
        ->select('content_entries.slug', 'content_entries.source_url', 'content_entries.updated_at', 'content_translations.title', 'content_translations.summary', 'content_translations.updated_at as translation_updated_at')->orderByDesc('content_entries.updated_at')->get(),
        'relatedEntries' => RelatedContent::guides(['nagrady-izvineniya-silver-palace', 'besplatnye-personazhi-silver-palace', 'otkroveniya-garant-shansy-silver-palace', 'vse-kody-ot-seyfov-v-silver-palace']),
        'guide' => DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
            ->where('content_entries.type', 'guide')->where('content_entries.slug', 'kak-aktivirovat-promokody')->where('content_entries.status', 'published')
            ->where('content_translations.locale', 'ru')->first(['content_translations.title', 'content_translations.body']),
    ]);
})->name('promocodes');

Route::get('/map', function () {
    return view('map', [
        'publishedCatalysts' => DB::table('content_entries')->where('type', 'catalyst')->where('status', 'published')->pluck('slug')->all(),
        'publishedEnemies' => DB::table('content_entries')->where('type', 'enemy')->where('status', 'published')->pluck('slug')->all(),
        'relatedEntries' => RelatedContent::guides(['vse-kody-ot-seyfov-v-silver-palace', 'issledovanie-goroda-silver-palace-vse-kvartaly-sunduki-posylki', 'golovolomki-silver-palace-vse-vidy-i-resheniya', 'kamennyy-put-silver-palace-vse-sunduki', 'progulka-sredi-oblakov-silver-palace-vse-sunduki', 'luch-sveta-vo-tme-silver-palace-golovolomki', 'zhivotvoryashchie-iskry-silver-palace-vse-sunduki', 'ozhivshee-proshloe-silver-palace-statui-sunduki', 'ostorozhnyy-shag-silver-palace-vse-sunduki', 'reputaciya-uroven-ugrozy-silver-palace', 'puls-goroda-silver-palace', 'ezhednevnye-zadaniya-zapas-sil-silver-palace']),
    ]);
})->name('map');

Route::get('/timeline', fn () => view('timeline', ['timelineEvents' => TimelineEvents::all()]))->name('timeline');

Route::get('/banner-schedule', fn () => view('banner-schedule', ['bannerNames' => BannerSource::all()]))->name('banner-schedule');
Route::get('/banner-schedule/calendar.ics', BannerCalendarController::class)->name('banner-schedule.calendar');

Route::get('/timeline/data', function () {
    return response()->json(TimelineEvents::all());
})->name('timeline.data');

Route::get('/search-index.json', SearchIndexController::class)->name('search.index');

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
        ->select('content_entries.*', 'content_translations.title', 'content_translations.summary', 'content_translations.body', 'content_translations.seo_title', 'content_translations.seo_description', 'content_translations.character_details', 'content_translations.updated_at as translation_updated_at')->first();
    abort_unless($entry, 404);
    if ($type === 'guide') {
        // Use the first recorded publication, not the last edit or draft creation.
        $entry->published_at = DB::table('editor_audit')
            ->where('action', 'publish')->where('resource', 'entry')
            ->where('resource_id', (string) $entry->id)->min('created_at');
    }
    $text = DB::table('translations')->where('locale', 'ru')->pluck('value', 'key');

    $materialEnemies = collect();
    if ($type === 'material') {
        $slugs = collect(File::json(database_path('seeders/data/enemy-metadata.json')))
            ->filter(fn ($row) => in_array($slug, $row['farm'] ?? [], true))->keys()->all();
        $materialEnemies = DB::table('content_entries')
            ->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
            ->where('content_entries.type', 'enemy')->where('content_entries.status', 'published')
            ->where('content_translations.locale', 'ru')->whereIn('content_entries.slug', $slugs)
            ->orderBy('content_translations.title')->get(['content_entries.slug', 'content_translations.title']);
    }

    return view('entry', [
        'entry' => $entry,
        'materialEnemies' => $materialEnemies,
        'text' => $text,
        'characterStats' => $type === 'character' ? CharacterLevelStats::forCharacter($slug) : null,
        'relatedEntries' => match ($type) {
            'motive' => RelatedContent::forMotive($entry),
            'agnisia' => RelatedContent::forAgnisia($entry),
            default => RelatedContent::forEntry($type, $slug, $entry->body ?? ''),
        },
        'mentionedMotives' => in_array($type, ['guide', 'character'], true) ? RelatedContent::motivesMentioned($entry->body ?? '') : collect(),
        'mentionedInsights' => in_array($type, ['guide', 'character'], true) ? RelatedContent::insightsMentioned($entry->body ?? '') : collect(),
        'mentionedCatalysts' => in_array($type, ['guide', 'character'], true) ? RelatedContent::catalystsMentioned($entry->body ?? '') : collect(),
        'mentionedAgnisias' => in_array($type, ['guide', 'character'], true) ? RelatedContent::agnisiasMentioned($entry->body ?? '') : collect(),
    ]);
})->where(['type' => '[a-z]+', 'slug' => '[a-z0-9-]+'])->name('library.show');

Route::get('/admin', function () {
    return response()->view('admin-gate', [], 404)
        ->header('Cache-Control', 'no-store, private');
})->name('login');
Route::get('/admin/page', function () {
    return view('admin', [
        'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
        'authenticated' => (bool) (auth()->check() && auth()->user()->is_admin),
    ]);
})->middleware(['throttle:60,1', EnsureAdminAccessToken::class]);

Route::post('/admin/login', [AdminController::class, 'login'])->middleware(['throttle:5,1', EnsureAdminAccessToken::class]);
Route::middleware(['throttle:120,1', EnsureAdminAccessToken::class, 'auth', EnsureAdmin::class])->prefix('admin')->group(function () {
    Route::post('/logout', [AdminController::class, 'logout']);
    Route::get('/tier-list', [AdminController::class, 'tierList']);
    Route::put('/tier-list', [AdminController::class, 'saveTierList']);
    Route::get('/entries', [AdminController::class, 'entries']);
    Route::get('/source-events', [AdminController::class, 'sourceEvents']);
    Route::get('/source-banners', [AdminController::class, 'sourceBanners']);
    Route::put('/source-banners/{sourceId}', [AdminController::class, 'saveSourceBanner']);
    Route::put('/source-events/{sourceId}', [AdminController::class, 'saveSourceEvent']);
    Route::post('/preview', [AdminController::class, 'preview']);
    Route::post('/images', [AdminController::class, 'uploadImage']);
    Route::get('/media', [AdminController::class, 'media']);
    Route::post('/media', [AdminController::class, 'uploadMedia']);
    Route::post('/entries', [AdminController::class, 'save']);
    Route::put('/entries/{id}', [AdminController::class, 'save'])->whereNumber('id');
    Route::post('/entries/{id}/publish', [AdminController::class, 'publishEntry'])->whereNumber('id');
    Route::post('/revisions/{id}/approve', [AdminController::class, 'approveRevision'])->whereNumber('id');
    Route::get('/translations', [AdminController::class, 'translations']);
    Route::put('/translations/{key}', [AdminController::class, 'saveTranslation']);
    Route::get('/editor-tokens', [EditorAccessController::class, 'tokens']);
    Route::post('/editor-tokens', [EditorAccessController::class, 'issue']);
    Route::delete('/editor-tokens/{id}', [EditorAccessController::class, 'revoke'])->whereNumber('id');
});

Route::get('/editor-media/{id}', [EditorialApiController::class, 'serveMedia'])->whereNumber('id');
Route::view('/editor', 'editor')->middleware('throttle:60,1');
Route::post('/editor/login', [EditorAccessController::class, 'login'])->middleware('throttle:5,1');
Route::post('/editor/logout', [EditorAccessController::class, 'logout'])->middleware('throttle:60,1');
Route::prefix('editor/api')->middleware(['throttle:120,1', AuthenticateEditor::class])->group(base_path('routes/editorial.php'));

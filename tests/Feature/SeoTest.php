<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SeoTest extends TestCase
{
    use RefreshDatabase;

    public function test_www_stateless_guides_redirect_but_origin_local_tools_remain_accessible(): void
    {
        $this->get('https://www.silverpass.site/library/guide/example?source=test')
            ->assertStatus(301)->assertRedirect('https://silverpass.site/library/guide/example?source=test');
        $this->head('https://www.silverpass.site/sitemap.xml')
            ->assertStatus(301)->assertRedirect('https://silverpass.site/sitemap.xml');
        $this->get('https://www.silverpass.site/guides')
            ->assertStatus(301)->assertRedirect('https://silverpass.site/guides');
        foreach (['/', '/map?level=2&marker=207', '/planner', '/calculator', '/achievements', '/quests', '/dossier'] as $path) {
            $this->get('https://www.silverpass.site'.$path)->assertOk()
                ->assertSee('href="https://silverpass.site'.parse_url($path, PHP_URL_PATH).'"', false);
        }
        $this->get('https://silverpass.site/map?level=2')->assertOk();
    }

    public function test_home_and_map_link_to_published_priority_guides_without_javascript(): void
    {
        foreach ([['kamennyy-put-silver-palace-vse-sunduki', 'published'], ['zolushka-bild-gayd', 'published'], ['alaya-roza-bild-gayd', 'draft']] as [$slug, $status]) {
            $id = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => $slug, 'status' => $status]);
            DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => $slug]);
        }
        $this->get('/')->assertOk()
            ->assertSee('href="'.route('library.show', ['type' => 'guide', 'slug' => 'zolushka-bild-gayd']).'"', false)
            ->assertSee('href="'.route('library.show', ['type' => 'guide', 'slug' => 'kamennyy-put-silver-palace-vse-sunduki']).'"', false)
            ->assertSee('href="'.route('catalog.materials').'"', false)
            ->assertDontSee('alaya-roza-bild-gayd');
        $this->get('/map')->assertOk()
            ->assertSee('href="'.route('library.show', ['type' => 'guide', 'slug' => 'kamennyy-put-silver-palace-vse-sunduki']).'"', false);
    }

    public function test_public_pages_render_valid_structured_data(): void
    {
        foreach (['/' => 'WebSite', '/database/characters' => 'CollectionPage', '/tier-list' => 'CollectionPage'] as $path => $type) {
            $response = $this->get($path.'?source=test');

            $response->assertOk();
            $this->assertSame(1, preg_match('~<script type="application/ld\+json">(.*?)</script>~s', $response->getContent(), $matches));
            $data = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
            $this->assertSame('https://schema.org', $data['@context']);
            $this->assertSame($type, $data['@type']);
            $this->assertSame('https://silverpass.site'.$path, $data['url']);
            $this->assertNotEmpty($data['name']);
            $this->assertNotEmpty($data['description']);
            if ($type === 'CollectionPage') {
                $this->assertSame('WebSite', $data['isPartOf']['@type']);
                $this->assertSame('https://silverpass.site/', $data['isPartOf']['url']);
            }
        }
    }

    public function test_other_public_pages_describe_their_actual_page_type(): void
    {
        foreach (['/tracker/import' => 'WebPage', '/guides' => 'CollectionPage', '/promocodes' => 'CollectionPage', '/calculator' => 'WebPage', '/map' => 'WebPage', '/timeline' => 'CollectionPage', '/banner-schedule' => 'CollectionPage', '/settings' => 'WebPage', '/privacy' => 'WebPage', '/cookies' => 'WebPage', '/terms' => 'WebPage'] as $path => $type) {
            $response = $this->get($path.'?source=test');

            $response->assertOk();
            $this->assertSame(1, preg_match('~<script type="application/ld\+json">(.*?)</script>~s', $response->getContent(), $matches));
            $data = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
            $this->assertSame('https://schema.org', $data['@context']);
            $this->assertSame($type, $data['@type']);
            $this->assertSame('https://silverpass.site'.$path, $data['url']);
            $this->assertNotEmpty($data['name']);
            $this->assertNotEmpty($data['description']);
            $this->assertSame('https://silverpass.site/', $data['isPartOf']['url']);
        }
    }

    public function test_structured_data_reflects_published_catalogs_tiers_and_entries_safely(): void
    {
        $character = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'visible', 'status' => 'published']);
        $draft = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hidden', 'status' => 'draft']);
        $guide = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'guide', 'status' => 'published', 'cover_image' => '/images/articles/example.webp']);
        $promo = DB::table('content_entries')->insertGetId(['type' => 'promo', 'slug' => 'code', 'status' => 'published']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $character, 'locale' => 'ru', 'title' => 'Герой', 'summary' => 'Описание героя', 'body' => null],
            ['content_entry_id' => $draft, 'locale' => 'ru', 'title' => 'Скрытый герой', 'summary' => null, 'body' => null],
            ['content_entry_id' => $guide, 'locale' => 'ru', 'title' => 'Гайд', 'summary' => 'Сводка', 'body' => 'Текст </script><script>alert(1)</script>'],
            ['content_entry_id' => $promo, 'locale' => 'ru', 'title' => 'CODE', 'summary' => 'Награда', 'body' => null],
        ]);
        DB::table('tier_list_entries')->insert(['content_entry_id' => $character, 'role' => 'dps', 'tier' => 'S', 'position' => 1]);

        foreach (['/database/characters', '/guides', '/promocodes', '/tier-list', '/library/character/visible', '/library/guide/guide', '/library/promo/code'] as $path) {
            $response = $this->get($path);
            $response->assertOk();
            if ($path === '/library/guide/guide') {
                $response->assertDontSee('<script>alert(1)</script>', false);
            }
            $this->assertSame(1, preg_match('~<script type="application/ld\+json">(.*?)</script>~s', $response->getContent(), $matches));
            $data[$path] = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
        }

        $this->assertSame('Герой', $data['/database/characters']['mainEntity']['itemListElement'][0]['item']['name']);
        $this->assertSame(1, $data['/database/characters']['mainEntity']['numberOfItems']);
        $guideItems = array_column($data['/guides']['mainEntity']['itemListElement'], 'item');
        $promoItems = array_column($data['/promocodes']['mainEntity']['itemListElement'], 'item');
        $this->assertContains('Гайд', array_column($guideItems, 'name'));
        $this->assertContains('CODE', array_column($promoItems, 'name'));
        $this->assertSame('Основной урон — S', $data['/tier-list']['mainEntity']['itemListElement'][0]['name']);
        $this->assertSame('Герой', $data['/tier-list']['mainEntity']['itemListElement'][0]['itemListElement'][0]['name']);
        $this->assertSame('Person', $data['/library/character/visible']['mainEntity']['@type']);
        $this->assertSame('Описание героя', $data['/library/character/visible']['mainEntity']['description']);
        $this->assertSame('Article', $data['/library/guide/guide']['mainEntity']['@type']);
        $this->assertStringContainsString('Текст', $data['/library/guide/guide']['mainEntity']['articleBody']);
        $this->assertSame('https://silverpass.site/images/articles/example.webp', $data['/library/guide/guide']['mainEntity']['image']);
        $this->assertSame('Награда', $data['/library/promo/code']['mainEntity']['description']);
    }

    public function test_timeline_structured_data_matches_the_events_shown_by_the_page(): void
    {
        $events = $this->getJson('/timeline/data')->assertOk()->json();
        $response = $this->get('/timeline');

        $response->assertOk();
        $this->assertSame(1, preg_match('~<script type="application/ld\+json">(.*?)</script>~s', $response->getContent(), $matches));
        $data = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
        $items = $data['mainEntity']['itemListElement'];
        $this->assertSame(count($events), $data['mainEntity']['numberOfItems']);
        $this->assertSame($events[0]['name'], $items[0]['item']['name']);
        $this->assertStringStartsWith($events[0]['start'], $items[0]['item']['temporalCoverage']);
    }

    public function test_banner_cards_mark_up_their_visible_names(): void
    {
        $response = $this->get('/banner-schedule');

        $response->assertOk()
            ->assertSee('itemscope itemtype="https://schema.org/CreativeWork"', false)
            ->assertSee('<h3 itemprop="name">Мстительный муравей</h3>', false)
            ->assertSee('<h3 itemprop="name">Звезда в сумерках</h3>', false);
    }

    public function test_sitemap_includes_public_pages_and_only_published_russian_entries(): void
    {
        $published = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'published-guide', 'status' => 'published']);
        $draft = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'draft-guide', 'status' => 'draft']);
        $otherLanguage = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'english-guide', 'status' => 'published']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $published, 'locale' => 'ru', 'title' => 'Гайд'],
            ['content_entry_id' => $draft, 'locale' => 'ru', 'title' => 'Черновик'],
            ['content_entry_id' => $otherLanguage, 'locale' => 'en', 'title' => 'Guide'],
        ]);

        $response = $this->get('/sitemap.xml');

        $response->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8')
            ->assertSee('<loc>https://silverpass.site/</loc>', false)
            ->assertSee('<loc>https://silverpass.site/library/guide/published-guide</loc>', false)
            ->assertDontSee('draft-guide')->assertDontSee('english-guide')->assertDontSee('/admin');
        $this->assertNotFalse(simplexml_load_string($response->getContent()));
    }

    public function test_sitemap_and_guide_metadata_reflect_public_content_updates(): void
    {
        $published = DB::table('content_entries')->insertGetId([
            'type' => 'guide', 'slug' => 'updated-guide', 'status' => 'published',
            'updated_at' => '2040-12-24 15:00:00',
        ]);
        $draft = DB::table('content_entries')->insertGetId([
            'type' => 'guide', 'slug' => 'draft-later', 'status' => 'draft',
            'updated_at' => '2040-12-29 16:00:00',
        ]);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $published, 'locale' => 'ru', 'title' => 'Актуальный гайд', 'body' => "# Раздел\n\nТекст", 'updated_at' => '2040-12-25 16:30:00'],
            ['content_entry_id' => $draft, 'locale' => 'ru', 'title' => 'Черновик', 'body' => null, 'updated_at' => '2040-12-29 16:00:00'],
        ]);

        $sitemap = simplexml_load_string($this->get('/sitemap.xml')->assertOk()->getContent());
        $urls = [];
        foreach ($sitemap->url as $item) {
            $urls[(string) $item->loc] = (string) ($item->lastmod ?? '');
        }
        $this->assertSame('2040-12-25T16:30:00+00:00', $urls['https://silverpass.site/library/guide/updated-guide']);
        $this->assertSame('2040-12-25T16:30:00+00:00', $urls['https://silverpass.site/guides']);
        $this->assertArrayNotHasKey('https://silverpass.site/library/guide/draft-later', $urls);
        $this->assertSame('2027-01-01', $urls['https://silverpass.site/map']);
        $this->assertSame('2027-01-01', $urls['https://silverpass.site/']);

        $response = $this->get('/library/guide/updated-guide')->assertOk()
            ->assertSee('property="og:type" content="article"', false)
            ->assertSee('property="article:modified_time" content="2040-12-25T16:30:00+00:00"', false)
            ->assertSee('Обновлено: 25.12.2040')
            ->assertSee('<h2 id="article-section-1">Раздел</h2>', false);
        $this->assertSame(1, substr_count($response->getContent(), '<h1>'));
        $this->assertSame(1, preg_match('~<script type="application/ld\+json">(.*?)</script>~s', $response->getContent(), $matches));
        $data = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('2040-12-25T16:30:00+00:00', $data['mainEntity']['dateModified']);
        $this->assertSame('SilverPass', $data['mainEntity']['publisher']['name']);
        $this->assertSame('BreadcrumbList', $data['breadcrumb']['@type']);
        $this->assertSame('https://silverpass.site/guides', $data['breadcrumb']['itemListElement'][1]['item']);
    }

    public function test_guide_shows_recorded_publication_date_and_editorial_author(): void
    {
        $id = DB::table('content_entries')->insertGetId([
            'type' => 'guide', 'slug' => 'recorded-publication', 'status' => 'published',
            'created_at' => '2040-01-01 10:00:00', 'updated_at' => '2040-01-03 14:00:00',
        ]);
        DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Гайд']);
        $token = DB::table('editor_tokens')->insertGetId([
            'name' => 'test', 'token_hash' => hash('sha256', 'test-seo-token'),
            'scopes' => json_encode(['publish']), 'expires_at' => '2041-01-01 00:00:00',
            'created_at' => '2040-01-01 10:00:00', 'updated_at' => '2040-01-01 10:00:00',
        ]);
        DB::table('editor_audit')->insert(['editor_token_id' => $token, 'action' => 'publish', 'resource' => 'entry', 'resource_id' => $id, 'created_at' => '2040-01-02 12:00:00']);
        $response = $this->get('/library/guide/recorded-publication')->assertOk()
            ->assertSee('Редакция SilverPass')->assertSee('Опубликовано: 02.01.2040')
            ->assertSee('property="article:published_time" content="2040-01-02T12:00:00+00:00"', false);
        $this->assertSame(1, preg_match('~<script type="application/ld\\+json">(.*?)</script>~s', $response->getContent(), $matches));
        $article = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR)['mainEntity'];
        $this->assertSame('SilverPass', $article['author']['name']);
        $this->assertSame('2040-01-02T12:00:00+00:00', $article['datePublished']);
        $this->assertSame('2040-01-01T10:00:00+00:00', $article['dateCreated']);
        $this->assertSame('2040-01-03T14:00:00+00:00', $article['dateModified']);
    }

    public function test_related_guides_cover_new_topics_and_link_to_published_teammate_builds(): void
    {
        $fixtures = [
            ['guide', 'prokachka-personazhey-silver-palace', 'published', 'Прокачка', 'Прогресс'],
            ['guide', 'gayd-dlya-novichkov-silver-palace-pervye-dni', 'published', 'Новичкам', 'Начало'],
            ['guide', 'kraft-sozdanie-preobrazovanie-razbor-predmetov-silver-palace', 'published', 'Крафт', 'Рецепты'],
            ['guide', 'zolushka-bild-gayd', 'published', 'Золушка', '[Грация](/library/character/gratia) [Рекс](/library/character/rex)'],
            ['guide', 'gratsiya-bild-gayd', 'published', 'Грация', 'Билд'],
            ['guide', 'reks-bild-gayd', 'draft', 'Рекс', 'Черновик'],
        ];
        foreach ($fixtures as [$type, $slug, $status, $title, $body]) {
            $id = DB::table('content_entries')->insertGetId(compact('type', 'slug', 'status'));
            DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => $title, 'body' => $body]);
        }
        $this->get('/library/guide/prokachka-personazhey-silver-palace')->assertOk()
            ->assertSee(route('library.show', ['type' => 'guide', 'slug' => 'gayd-dlya-novichkov-silver-palace-pervye-dni']))
            ->assertSee(route('library.show', ['type' => 'guide', 'slug' => 'kraft-sozdanie-preobrazovanie-razbor-predmetov-silver-palace']));
        $this->get('/library/guide/zolushka-bild-gayd')->assertOk()
            ->assertSee(route('library.show', ['type' => 'guide', 'slug' => 'gratsiya-bild-gayd']))
            ->assertDontSee(route('library.show', ['type' => 'guide', 'slug' => 'reks-bild-gayd']));
    }

    public function test_article_metadata_uses_editorial_values_and_escapes_html(): void
    {
        $id = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'seo-guide', 'status' => 'published']);
        DB::table('content_translations')->insert([
            'content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Гайд',
            'seo_title' => 'Гайд <script>alert(1)</script>', 'seo_description' => 'Полезное описание',
        ]);

        $response = $this->get('/library/guide/seo-guide?source=test');

        $response->assertOk()->assertSee('Гайд &lt;script&gt;alert(1)&lt;/script&gt;', false)
            ->assertDontSee('<script>alert(1)</script>', false)
            ->assertSee('content="Полезное описание"', false)
            ->assertSee('href="https://silverpass.site/library/guide/seo-guide"', false)
            ->assertSee('property="og:title"', false);
    }

    public function test_motive_catalog_and_entry_expose_indexable_entities_and_correct_navigation(): void
    {
        $id = DB::table('content_entries')->insertGetId([
            'type' => 'motive', 'slug' => 'test-motive', 'status' => 'published',
            'cover_image' => '/images/articles/example.webp',
        ]);
        DB::table('content_translations')->insert([
            'content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Тестовый мотив',
            'summary' => '5★ · Герой · 5250 ОЗ · Атака', 'body' => "## Эффект\n\nОписание",
            'seo_description' => 'Описание мотива',
        ]);
        foreach ([
            ['similar-motive', 'published', '4★ · Герой · 3500 ОЗ · Атака'],
            ['different-motive', 'published', '4★ · Страж · 3500 ОЗ · Атака'],
            ['draft-motive', 'draft', '4★ · Герой · 3500 ОЗ · Атака'],
        ] as [$slug, $status, $summary]) {
            $otherId = DB::table('content_entries')->insertGetId(['type' => 'motive', 'slug' => $slug, 'status' => $status]);
            DB::table('content_translations')->insert(['content_entry_id' => $otherId, 'locale' => 'ru', 'title' => $slug, 'summary' => $summary]);
        }
        $path = '/library/motive/test-motive';
        $catalog = $this->get('/database/motives')->assertOk()->assertSee(route('library.show', ['type' => 'motive', 'slug' => 'test-motive']));
        $this->assertSame(1, preg_match('~<script type="application/ld\\+json">(.*?)</script>~s', $catalog->getContent(), $matches));
        $data = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('CollectionPage', $data['@type']);
        $this->assertContains('https://silverpass.site'.$path, array_column(array_column($data['mainEntity']['itemListElement'], 'item'), 'url'));
        $page = $this->get($path)->assertOk()->assertSee('← Мотивы')->assertSee(route('catalog.motives'))->assertDontSee('noindex')
            ->assertSee(route('library.show', ['type' => 'motive', 'slug' => 'similar-motive']))
            ->assertDontSee(route('library.show', ['type' => 'motive', 'slug' => 'different-motive']))
            ->assertDontSee(route('library.show', ['type' => 'motive', 'slug' => 'draft-motive']));
        $this->assertSame(1, preg_match('~<script type="application/ld\\+json">(.*?)</script>~s', $page->getContent(), $matches));
        $data = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('Thing', $data['mainEntity']['@type']);
        $this->assertSame('Тестовый мотив', $data['mainEntity']['name']);
        $this->assertSame('https://silverpass.site/images/articles/example.webp', $data['mainEntity']['image']);
        $this->assertSame('https://silverpass.site/database/motives', $data['breadcrumb']['itemListElement'][1]['item']);
        $this->get('/sitemap.xml')->assertOk()->assertSee('https://silverpass.site'.$path);
    }

    public function test_character_build_links_only_published_motives_mentioned_in_body(): void
    {
        foreach ([
            ['visible-motive', 'published', 'Тайна горящего камня'],
            ['hidden-motive', 'draft', 'Тайна Питера Пэна'],
            ['other-motive', 'published', 'Тайна рыцарства'],
        ] as [$slug, $status, $title]) {
            $id = DB::table('content_entries')->insertGetId(['type' => 'motive', 'slug' => $slug, 'status' => $status]);
            DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => $title]);
        }
        $id = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'test-build', 'status' => 'published']);
        DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Гайд', 'body' => 'Тайна горящего камня; Тайна Питера Пэна']);
        $this->get('/library/guide/test-build')->assertOk()
            ->assertSee('Мотивы из этого материала')
            ->assertSee(route('library.show', ['type' => 'motive', 'slug' => 'visible-motive']))
            ->assertDontSee(route('library.show', ['type' => 'motive', 'slug' => 'hidden-motive']))
            ->assertDontSee(route('library.show', ['type' => 'motive', 'slug' => 'other-motive']));
    }

    public function test_insignia_catalog_back_link_and_related_sets_are_indexable(): void
    {
        foreach ([
            ['queens-divine-right', 'published', 'Божественное право королевы', 'Атака приемами · 4 предмета · Арсенал'],
            ['same-stage', 'published', 'Иллюзия жизни', 'Резонанс · 4 предмета · Арсенал'],
            ['another-stage', 'published', 'Другой комплект', 'Поддержка · 4 предмета · Заморское испытание'],
            ['draft-set', 'draft', 'Черновой комплект', 'Резонанс · 4 предмета · Арсенал'],
        ] as [$slug, $status, $title, $summary]) {
            $id = DB::table('content_entries')->insertGetId(['type' => 'agnisia', 'slug' => $slug, 'status' => $status]);
            DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => $title, 'summary' => $summary]);
        }
        $this->get('/database/agnisias')->assertOk()->assertSee('<h1>Инсигнии</h1>', false)->assertSee(route('library.show', ['type' => 'agnisia', 'slug' => 'queens-divine-right']));
        $this->get('/library/agnisia/queens-divine-right')->assertOk()->assertSee('← Инсигнии')
            ->assertSee(route('catalog.agnisias'))
            ->assertSee(route('library.show', ['type' => 'agnisia', 'slug' => 'same-stage']))
            ->assertDontSee(route('library.show', ['type' => 'agnisia', 'slug' => 'another-stage']))
            ->assertDontSee(route('library.show', ['type' => 'agnisia', 'slug' => 'draft-set']));
        $id = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'set-guide', 'status' => 'published']);
        DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Гайд', 'body' => "Комплект Queen’s Divine Right"]);
        $this->get('/library/guide/set-guide')->assertOk()->assertSee('Комплекты инсигний из этого материала')
            ->assertSee(route('library.show', ['type' => 'agnisia', 'slug' => 'queens-divine-right']));
    }

    public function test_insight_links_include_only_mentioned_published_books(): void
    {
        foreach ([
            ['cinderella', 'published', 'Золушка'],
            ['the-last-leaf', 'published', 'Последний лист'],
            ['bloodline-feud', 'draft', 'Кровная месть'],
        ] as [$slug, $status, $title]) {
            $id = DB::table('content_entries')->insertGetId(['type' => 'insight', 'slug' => $slug, 'status' => $status]);
            DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => $title]);
        }
        foreach (['guide', 'character'] as $type) {
            $id = DB::table('content_entries')->insertGetId(['type' => $type, 'slug' => 'insight-test', 'status' => 'published']);
            DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Золушка', 'body' => "Персонаж Золушка использует The Last Leaf; Кровная месть."]);
            $this->get("/library/$type/insight-test")->assertOk()
                ->assertSee('Озарения из этого материала')
                ->assertSee(route('library.show', ['type' => 'insight', 'slug' => 'the-last-leaf']))
                ->assertDontSee(route('library.show', ['type' => 'insight', 'slug' => 'bloodline-feud']))
                ->assertDontSee(route('library.show', ['type' => 'insight', 'slug' => 'cinderella']));
            DB::table('content_translations')->where('content_entry_id', $id)->update(['body' => "| Золушка (Cinderella) | Эффект |"]);
            $this->get("/library/$type/insight-test")->assertOk()
                ->assertSee(route('library.show', ['type' => 'insight', 'slug' => 'cinderella']));
        }

        $this->get('/database/insights')->assertOk()->assertSee('<h1>Озарения</h1>', false)
            ->assertSee(route('library.show', ['type' => 'insight', 'slug' => 'the-last-leaf']));
        $this->get('/library/insight/the-last-leaf')->assertOk()->assertSee('← Озарения');
    }

    public function test_character_catalog_contains_public_links_in_initial_html(): void
    {
        $published = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'visible', 'status' => 'published']);
        $draft = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hidden', 'status' => 'draft']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $published, 'locale' => 'ru', 'title' => 'Visible hero'],
            ['content_entry_id' => $draft, 'locale' => 'ru', 'title' => 'Hidden hero'],
        ]);

        $response = $this->get('/database/characters');

        $response->assertOk()->assertSee(route('library.show', ['type' => 'character', 'slug' => 'visible']))
            ->assertSee('Visible hero')->assertDontSee('Hidden hero');
    }

    public function test_guides_keep_visible_heading_separate_from_search_metadata(): void
    {
        $response = $this->get('/guides');

        $response->assertOk()->assertSee('<h1>Гайды</h1>', false)
            ->assertSee('<title>Гайды по Silver Palace — руководства и советы · SilverPass</title>', false)
            ->assertSee('<p class="tool-intro">Руководства по Silver Palace.</p>', false);
    }

    public function test_excluded_pages_are_readable_but_marked_noindex_and_absent_from_sitemap(): void
    {
        $promo = DB::table('content_entries')->insertGetId(['type' => 'promo', 'slug' => 'test-code', 'status' => 'published']);
        DB::table('content_translations')->insert(['content_entry_id' => $promo, 'locale' => 'ru', 'title' => 'TESTCODE']);

        foreach (['/settings', '/privacy', '/cookies', '/terms', '/library/promo/test-code'] as $path) {
            $this->withHeader('User-Agent', 'GPTBot')->get($path)
                ->assertOk()->assertSee('<meta name="robots" content="noindex, follow">', false);
        }

        $this->get('/sitemap.xml')->assertOk()->assertDontSee('/settings')->assertDontSee('/privacy')
            ->assertDontSee('/cookies')->assertDontSee('/terms')->assertDontSee('/library/promo/');
        $this->get('/guides')->assertOk()->assertDontSee('noindex');
    }
    public function test_map_exposes_indexable_help_and_only_published_related_content(): void
    {
        $visible = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'vse-kody-ot-seyfov-v-silver-palace', 'status' => 'published']);
        $hidden = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'puls-goroda-silver-palace', 'status' => 'draft']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $visible, 'locale' => 'ru', 'title' => 'Все коды сейфов'],
            ['content_entry_id' => $hidden, 'locale' => 'ru', 'title' => 'Скрытый гайд'],
        ]);

        $this->get('/map')->assertOk()
            ->assertSee('Интерактивная карта Silver Palace')
            ->assertSee('Потерянные посылки')
            ->assertSee('Центральный тороид')
            ->assertSee(route('library.show', ['type' => 'guide', 'slug' => 'vse-kody-ot-seyfov-v-silver-palace']))
            ->assertDontSee(route('library.show', ['type' => 'guide', 'slug' => 'puls-goroda-silver-palace']))
            ->assertSee('src="'.asset('images/map/overview.webp').'"', false)
            ->assertDontSee('noindex');
        $this->get('/library/guide/vse-kody-ot-seyfov-v-silver-palace')->assertOk()->assertSee(route('map'));
    }

    public function test_character_and_guide_link_to_each_other_without_changing_article_body(): void
    {
        $character = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'cinderella', 'status' => 'published']);
        $guide = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'zolushka-bild-gayd', 'status' => 'published']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $character, 'locale' => 'ru', 'title' => 'Золушка', 'body' => 'Полный билд'],
            ['content_entry_id' => $guide, 'locale' => 'ru', 'title' => 'Золушка — гайд', 'body' => 'Полный билд'],
        ]);

        $this->get('/library/character/cinderella')->assertOk()->assertSee(route('library.show', ['type' => 'guide', 'slug' => 'zolushka-bild-gayd']))->assertSee('Полный билд');
        $this->get('/library/guide/zolushka-bild-gayd')->assertOk()->assertSee(route('library.show', ['type' => 'character', 'slug' => 'cinderella']))->assertSee('Полный билд');
        $this->assertSame('Полный билд', DB::table('content_translations')->where('content_entry_id', $character)->value('body'));
        $this->assertSame('Полный билд', DB::table('content_translations')->where('content_entry_id', $guide)->value('body'));
    }

    public function test_promocode_archive_excludes_expired_codes_from_copy_and_uses_real_update_date(): void
    {
        $active = DB::table('content_entries')->insertGetId(['type' => 'promo', 'slug' => 'example-active', 'status' => 'published', 'updated_at' => '2040-12-29 12:00:00']);
        $expired = DB::table('content_entries')->insertGetId(['type' => 'promo', 'slug' => 'example-expired', 'status' => 'published', 'updated_at' => '2040-12-28 12:00:00']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $active, 'locale' => 'ru', 'title' => 'ACTIVE', 'summary' => 'По сообщениям работает: награда', 'updated_at' => '2040-12-29 12:00:00'],
            ['content_entry_id' => $expired, 'locale' => 'ru', 'title' => 'EXPIRED', 'summary' => 'Истёк: старая награда', 'updated_at' => '2040-12-28 12:00:00'],
        ]);

        $this->get('/promocodes')->assertOk()
            ->assertSee('декабрь 2040')
            ->assertSee('Список обновлён 29.12.2040')
            ->assertSee('Истёкшие промокоды')
            ->assertSee('data-code="ACTIVE"', false)
            ->assertDontSee('data-code="EXPIRED"', false);
        $sitemap = simplexml_load_string($this->get('/sitemap.xml')->assertOk()->getContent());
        $urls = [];
        foreach ($sitemap->url as $item) {
            $urls[(string) $item->loc] = (string) ($item->lastmod ?? '');
        }
        $this->assertSame('2040-12-29T12:00:00+00:00', $urls['https://silverpass.site/promocodes']);
        $this->assertArrayNotHasKey('https://silverpass.site/library/promo/example-active', $urls);
    }

}

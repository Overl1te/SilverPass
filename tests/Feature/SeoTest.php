<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SeoTest extends TestCase
{
    use RefreshDatabase;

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

    public function test_character_catalog_contains_public_links_in_initial_html(): void
    {
        $published = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'visible', 'status' => 'published']);
        $draft = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hidden', 'status' => 'draft']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $published, 'locale' => 'ru', 'title' => 'Visible hero'],
            ['content_entry_id' => $draft, 'locale' => 'ru', 'title' => 'Hidden hero'],
        ]);

        $response = $this->get('/characters');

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
}

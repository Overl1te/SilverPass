<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class OgImageTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_pages_have_default_social_image_and_pwa_metadata(): void
    {
        foreach (['/', '/guides', '/banner-schedule', '/calculator', '/map'] as $path) {
            $response = $this->get($path);
            $response->assertOk();
            $content = $response->getContent();
            $this->assertSame(1, substr_count($content, 'property="og:image"'), $path);
            $this->assertStringContainsString($path === '/map' ? 'https://silverpass.site/images/map/overview.webp' : 'https://silverpass.site/images/og-default.jpg', $content);
            $this->assertStringContainsString('name="twitter:card" content="summary_large_image"', $content);
            $this->assertStringContainsString('manifest.webmanifest', $content);
            $this->assertStringContainsString('name="theme-color" content="#0c1219"', $content);
            $this->assertStringContainsString("navigator.serviceWorker.register('/sw.js')", $content);
        }
    }

    public function test_entry_pages_override_the_social_image_without_duplicates(): void
    {
        $guide = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'guide', 'status' => 'published', 'cover_image' => '/images/articles/example.webp']);
        $character = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'cinderella', 'status' => 'published']);
        $plain = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'unknown-hero', 'status' => 'published']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $guide, 'locale' => 'ru', 'title' => 'Гайд', 'summary' => 'Сводка', 'body' => 'Текст'],
            ['content_entry_id' => $character, 'locale' => 'ru', 'title' => 'Cinderella', 'summary' => null, 'body' => null],
            ['content_entry_id' => $plain, 'locale' => 'ru', 'title' => 'Unknown Hero', 'summary' => null, 'body' => null],
        ]);

        $guideResponse = $this->get('/library/guide/guide');
        $guideResponse->assertOk();
        $guideHtml = $guideResponse->getContent();
        $this->assertSame(1, substr_count($guideHtml, 'property="og:image"'));
        $this->assertStringContainsString('https://silverpass.site/images/articles/example.webp', $guideHtml);

        $characterResponse = $this->get('/library/character/cinderella');
        $characterResponse->assertOk();
        $characterHtml = $characterResponse->getContent();
        $this->assertSame(1, substr_count($characterHtml, 'property="og:image"'));
        $this->assertStringContainsString('https://silverpass.site/images/characters/cinderella.webp', $characterHtml);

        $plainResponse = $this->get('/library/character/unknown-hero');
        $plainResponse->assertOk();
        $this->assertSame(1, substr_count($plainResponse->getContent(), 'property="og:image"'));
        $this->assertStringContainsString('https://silverpass.site/images/og-default.jpg', $plainResponse->getContent());
    }
}

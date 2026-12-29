<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SearchIndexTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_index_lists_public_pages_and_published_content_only(): void
    {
        $character = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'visible', 'status' => 'published']);
        $draft = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'hidden', 'status' => 'draft']);
        $guide = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'guide', 'status' => 'published']);
        $motive = DB::table('content_entries')->insertGetId(['type' => 'motive', 'slug' => 'motive', 'status' => 'published']);
        $hugin = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hugin', 'status' => 'published']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $character, 'locale' => 'ru', 'title' => 'Видимый герой', 'summary' => 'Описание героя', 'body' => null],
            ['content_entry_id' => $draft, 'locale' => 'ru', 'title' => 'Черновой гайд', 'summary' => null, 'body' => null],
            ['content_entry_id' => $guide, 'locale' => 'ru', 'title' => 'Гайд по гаче', 'summary' => 'Подробное руководство', 'body' => 'Текст'],
            ['content_entry_id' => $motive, 'locale' => 'ru', 'title' => 'Тайна камня', 'summary' => null, 'body' => null],
            ['content_entry_id' => $hugin, 'locale' => 'ru', 'title' => 'Хугин', 'summary' => null, 'body' => null],
        ]);

        $response = $this->getJson('/search-index.json');
        $response->assertOk();
        $this->assertStringContainsString('application/json', (string) $response->headers->get('Content-Type'));
        $data = $response->json('items');
        $this->assertIsArray($data);
        $titles = array_column($data, 'title');
        $this->assertContains('Трекер откровений', $titles);
        $this->assertContains('Расписание баннеров', $titles);
        $this->assertContains('Видимый герой', $titles);
        $this->assertContains('Гайд по гаче', $titles);
        $this->assertContains('Тайна камня', $titles);
        $this->assertNotContains('Черновой гайд', $titles);
        $this->assertNotContains('Хугин', $titles);

        $guideItem = collect($data)->firstWhere('title', 'Гайд по гаче');
        $this->assertSame('guide', $guideItem['type']);
        $this->assertSame('/library/guide/guide', $guideItem['url']);
        $this->assertSame('Гайд', $guideItem['typeLabel']);

        $this->assertNotEmpty(array_filter($data, fn (array $item): bool => $item['type'] === 'event'));
        foreach ($data as $item) {
            $this->assertIsString($item['title']);
            $this->assertIsString($item['url']);
            $this->assertStringNotContainsString('javascript:', $item['url']);
        }
    }

    public function test_search_index_is_cached_between_requests(): void
    {
        $this->getJson('/search-index.json')->assertOk();
        $entry = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'new-guide', 'status' => 'published']);
        DB::table('content_translations')->insert(['content_entry_id' => $entry, 'locale' => 'ru', 'title' => 'Новый гайд', 'summary' => null, 'body' => null]);
        $this->getJson('/search-index.json')->assertOk()->assertJsonMissing(['title' => 'Новый гайд']);
    }
}

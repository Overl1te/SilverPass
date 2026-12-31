<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class GiftCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_gifts_are_published_with_catalog_filters_and_indexable_metadata(): void
    {
        $token = 'gift-test-editor-token';
        DB::table('editor_tokens')->insert([
            'name' => 'gift test', 'token_hash' => hash('sha256', $token),
            'scopes' => json_encode(['read', 'write', 'publish']), 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        $id = $this->withToken($token)->postJson('/api/v1/entries', [
            'type' => 'gift', 'slug' => 'neuvyadayushchiy-buket', 'locale' => 'ru', 'verification_status' => 'verified',
            'title' => 'Неувядающий букет', 'summary' => '5★ · Золушка, Моргейн', 'body' => "## Кому подарить\nЗолушка и Моргейн",
        ])->assertCreated()->json('id');
        $this->get('/library/gift/neuvyadayushchiy-buket')->assertNotFound();
        $this->withToken($token)->postJson("/api/v1/entries/$id/publish")->assertOk();

        $this->get('/database/gifts')->assertOk()->assertSee('Неувядающий букет')
            ->assertSee('data-gift-slugs="cinderella morgane"', false)->assertSee('CollectionPage')->assertSee('ItemList');
        $this->get('/library/gift/neuvyadayushchiy-buket')->assertOk()->assertSee('← Подарки')->assertSee('BreadcrumbList')->assertSee('Thing');
        $this->get('/sitemap.xml')->assertOk()->assertSee('/database/gifts')->assertSee('/library/gift/neuvyadayushchiy-buket');
        $this->getJson('/search-index.json')->assertOk()->assertJsonFragment(['title' => 'Неувядающий букет', 'type' => 'gift']);
    }
}

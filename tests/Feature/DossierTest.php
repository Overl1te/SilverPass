<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DossierTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_local_dossier_uses_public_catalog_and_is_not_in_sitemap(): void
    {
        $visible = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'visible', 'status' => 'published']);
        $hidden = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hidden', 'status' => 'draft']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $visible, 'locale' => 'ru', 'title' => 'Публичный персонаж', 'body' => 'Текст'],
            ['content_entry_id' => $hidden, 'locale' => 'ru', 'title' => 'Черновой персонаж', 'body' => 'Текст'],
        ]);

        $this->get('/dossier')->assertOk()->assertSee('Моё досье')->assertSee('noindex, follow')
            ->assertSee('visible')->assertDontSee('Черновой персонаж');
        $this->get('/sitemap.xml')->assertOk()->assertDontSee('/dossier');
        $this->getJson('/search-index.json')->assertOk()->assertJsonFragment(['title' => 'Моё досье', 'url' => '/dossier']);
    }
}

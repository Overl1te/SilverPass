<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EnemyCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_enemy_cards_are_editable_and_linked_from_map_and_material(): void
    {
        $token = 'enemy-test-editor-token';
        DB::table('editor_tokens')->insert([
            'name' => 'enemy test', 'token_hash' => hash('sha256', $token),
            'scopes' => json_encode(['read', 'write', 'publish']), 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        $id = $this->withToken($token)->postJson('/api/v1/entries', [
            'type' => 'enemy', 'slug' => 'werewolf', 'locale' => 'ru', 'verification_status' => 'verified',
            'title' => 'Ликантроп', 'summary' => 'Противник', 'body' => "## Где найти\nМодный квартал",
        ])->assertCreated()->json('id');
        $this->withToken($token)->postJson("/api/v1/entries/$id/publish")->assertOk();

        $material = DB::table('content_entries')->insertGetId(['type' => 'material', 'slug' => 'crude-metal-blooded-claw', 'status' => 'published']);
        DB::table('content_translations')->insert(['content_entry_id' => $material, 'locale' => 'ru', 'title' => 'Простой коготь металлокровного', 'body' => 'Материал']);

        $this->get('/database/enemies')->assertOk()->assertSee('Ликантроп')->assertSee('CollectionPage')->assertSee('ItemList');
        $this->get('/library/enemy/werewolf')->assertOk()->assertSee('← Враги и боссы')->assertSee('BreadcrumbList')->assertSee('Thing');
        $this->get('/library/material/crude-metal-blooded-claw')->assertOk()->assertSee('/library/enemy/werewolf');
        $this->get('/map')->assertOk()->assertSee('data-enemies', false)->assertSee('werewolf');
        $this->get('/sitemap.xml')->assertOk()->assertSee('/database/enemies')->assertSee('/library/enemy/werewolf');
        $this->getJson('/search-index.json')->assertOk()->assertJsonFragment(['title' => 'Ликантроп', 'type' => 'enemy']);
    }
}

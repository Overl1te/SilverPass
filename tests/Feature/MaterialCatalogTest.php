<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MaterialCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_material_entries_are_editable_and_link_to_catalog_and_planner(): void
    {
        $token = 'material-test-editor-token';
        DB::table('editor_tokens')->insert([
            'name' => 'material test', 'token_hash' => hash('sha256', $token),
            'scopes' => json_encode(['read', 'write', 'publish']), 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now(),
        ]);
        $id = $this->withToken($token)->postJson('/api/v1/entries', [
            'type' => 'material', 'slug' => 'golden-bough-mistletoe', 'locale' => 'ru', 'verification_status' => 'verified',
            'title' => 'Серебряная омела', 'summary' => 'Материал повышения потенциала', 'body' => "## Применение\nПовышение потенциала",
        ])->assertCreated()->json('id');
        $this->withToken($token)->postJson("/api/v1/entries/$id/publish")->assertOk();

        $this->get('/database/materials')->assertOk()->assertSee('Серебряная омела')->assertSee('CollectionPage')->assertSee('ItemList');
        $this->get('/library/material/golden-bough-mistletoe')->assertOk()->assertSee('← Материалы')->assertSee('BreadcrumbList')->assertSee('Thing');
        $this->get('/sitemap.xml')->assertOk()->assertSee('/database/materials')->assertSee('/library/material/golden-bough-mistletoe');
        $this->get('/planner')->assertOk()->assertSee('data-published-materials', false)->assertSee('golden-bough-mistletoe');
        $this->getJson('/search-index.json')->assertOk()->assertJsonFragment(['title' => 'Серебряная омела', 'type' => 'material']);
    }
}

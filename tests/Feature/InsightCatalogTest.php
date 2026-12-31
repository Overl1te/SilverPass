<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InsightCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_catalog_pages_preserve_character_urls_and_show_only_published_content(): void
    {
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
        $this->actingAs(User::factory()->create(['is_admin' => true]));

        foreach (['motive' => 'motives', 'agnisia' => 'agnisias', 'insight' => 'insights', 'catalyst' => 'catalysts'] as $type => $path) {
            $data = ['type' => $type, 'slug' => 'sample-'.$type, 'status' => 'draft', 'verification_status' => 'unverified', 'title' => 'Sample '.$type];
            $id = $this->postJson('/admin/entries', $data)->assertOk()->json('id');
            $this->get('/database/'.$path)->assertOk()->assertDontSee('Sample '.$type);
            $this->get('/library/'.$type.'/sample-'.$type)->assertNotFound();
            $this->postJson('/admin/entries/'.$id.'/publish')->assertOk();
            $this->get('/database/'.$path)->assertOk()->assertSee('Sample '.$type);
            $this->get('/library/'.$type.'/sample-'.$type)->assertOk()->assertSee('Sample '.$type);
        }

        $this->get('/database/characters')->assertOk()->assertSee('База данных')->assertSee('/database/motives');
        $this->get('/characters/data')->assertOk();
        $this->get('/library/character/hugin')->assertRedirect('/library/character/detective');
        $this->get('/sitemap.xml')->assertOk()->assertSee('/database/insights')->assertSee('/database/catalysts')->assertSee('/library/catalyst/sample-catalyst');
        $this->get('/library/catalyst/sample-catalyst')->assertOk()->assertSee('← Катализаторы')->assertSee('BreadcrumbList')->assertSee('Thing');
        $this->get('/database/catalysts')->assertOk()->assertSee('CollectionPage')->assertSee('ItemList');
    }

    public function test_insights_are_visible_only_after_publication(): void
    {
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
        $admin = User::factory()->create(['is_admin' => true]);
        $data = ['type' => 'insight', 'slug' => 'test-insight', 'status' => 'draft', 'verification_status' => 'unverified', 'title' => 'Тестовое озарение'];

        $this->get('/database/insights')->assertOk()->assertDontSee('Тестовое озарение');
        $id = $this->actingAs($admin)->postJson('/admin/entries', $data)->assertOk()->json('id');
        $this->get('/library/insight/test-insight')->assertNotFound();
        $this->get('/database/insights')->assertDontSee('Тестовое озарение');
        $this->postJson('/admin/entries/'.$id.'/publish')->assertOk();
        $this->get('/database/insights')->assertOk()->assertSee('Тестовое озарение');
        $this->get('/library/insight/test-insight')->assertOk()->assertSee('Тестовое озарение');
    }
}

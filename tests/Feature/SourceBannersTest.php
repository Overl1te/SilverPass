<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SourceBannersTest extends TestCase
{
    use RefreshDatabase;

    public function test_schedule_banner_draft_and_publication(): void
    {
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
        $this->getJson('/admin/source-banners')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/admin/source-banners')->assertForbidden();
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->get('/banner-schedule')->assertOk()->assertSee('Мстительный муравей')->assertSee('Бентам, Аргос и Фирто');
        $this->putJson('/admin/source-banners/unknown', ['name' => 'Test'])->assertNotFound();
        $this->putJson('/admin/source-banners/phase-1-character', ['name' => ''])->assertUnprocessable();
        $this->putJson('/admin/source-banners/phase-1-character', ['name' => 'Test', 'image' => 'https://example.com/image.png'])->assertUnprocessable();
        $payload = ['name' => 'Новое название', 'image' => '/images/characters/bunsen.webp', 'description' => 'Новое описание', 'start' => '2026-12-15T11:00:00+08:00', 'end' => '2027-01-05T11:59:00+08:00', 'period' => 'Новые даты'];
        $id = $this->putJson('/admin/source-banners/phase-1-character', $payload)->assertOk()->json('id');
        $this->get('/banner-schedule')->assertSee('Мстительный муравей')->assertDontSee('Новое название')->assertDontSee('Новое описание')->assertSee('14 декабря 2026 — 4 января 2027');
        $this->postJson('/admin/entries/'.$id.'/publish')->assertOk();
        $this->get('/banner-schedule')->assertSee('Новое название')->assertSee('Новое описание')->assertSee('Новые даты')->assertSee('/images/characters/bunsen.webp')->assertSee('Пламя в её сердце');
        $revision = $this->putJson('/admin/source-banners/phase-1-character', ['name' => 'Следующее название'])->assertOk()->json('revision_id');
        $this->get('/banner-schedule')->assertSee('Новое название')->assertDontSee('Следующее название');
        $this->postJson('/admin/revisions/'.$revision.'/approve')->assertOk();
        $this->get('/banner-schedule')->assertSee('Следующее название');
    }
}

<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SourceEventsTest extends TestCase
{
    use RefreshDatabase;

    public function test_source_event_changes_require_publication_and_admin_access(): void
    {
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
        $this->getJson('/admin/source-events')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/admin/source-events')->assertForbidden();
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $source = $this->getJson('/admin/source-events')->assertOk()->json('0');
        $original = $source['original']['name'];
        $payload = ['name' => 'Изменённое событие', 'start' => '2025-05-13', 'end' => null, 'description' => 'Новое описание'];
        $this->putJson('/admin/source-events/'.$source['id'], ['name' => '', 'start' => 'invalid'])->assertUnprocessable();
        $id = $this->putJson('/admin/source-events/'.$source['id'], $payload)->assertOk()->json('id');
        $this->getJson('/timeline/data')->assertOk()->assertJsonFragment(['name' => $original])->assertJsonMissing(['name' => $payload['name']]);
        $this->postJson('/admin/entries/'.$id.'/publish')->assertOk();
        $this->getJson('/timeline/data')->assertOk()->assertJsonFragment(['name' => $payload['name']]);
        $payload['name'] = 'Следующая версия';
        $revision = $this->putJson('/admin/source-events/'.$source['id'], $payload)->assertOk()->json('revision_id');
        $this->getJson('/timeline/data')->assertJsonMissing(['name' => $payload['name']]);
        $this->postJson('/admin/revisions/'.$revision.'/approve')->assertOk();
        $this->getJson('/timeline/data')->assertJsonFragment(['name' => $payload['name']]);
    }
}

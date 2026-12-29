<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class EditorialApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_and_publisher_update_the_same_interface_translation(): void
    {
        DB::table('translations')->insert(['locale' => 'ru', 'key' => 'test.label', 'value' => 'Original']);
        $token = $this->token(['read', 'publish']);
        $this->withToken($token)->putJson('/api/v1/translations/test.label', ['value' => 'From API'])->assertOk();
        $this->assertDatabaseHas('translations', ['locale' => 'ru', 'key' => 'test.label', 'value' => 'From API']);

        config(['services.admin.access_token' => 'admin-test']);
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)->withHeader('X-Admin-Token', 'admin-test')->putJson('/admin/translations/test.label', ['value' => 'From owner'])->assertOk();
        $this->assertDatabaseHas('translations', ['locale' => 'ru', 'key' => 'test.label', 'value' => 'From owner']);
    }

    public function test_tier_list_requires_publish_scope_and_keeps_existing_data_on_validation_failure(): void
    {
        $token = $this->token();
        $id = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'tier-character', 'status' => 'draft', 'verification_status' => 'unverified']);
        $placement = ['content_entry_id' => $id, 'role' => 'dps', 'tier' => 'S'];

        $this->withToken($token)->putJson('/api/v1/tier-list', ['placements' => [$placement]])->assertForbidden();
        $this->assertDatabaseCount('tier_list_entries', 0);

        DB::table('editor_tokens')->update(['scopes' => json_encode(['read', 'publish'])]);
        $this->withToken($token)->putJson('/api/v1/tier-list', ['placements' => [$placement]])->assertOk()->assertJson(['ok' => true]);
        $this->withToken($token)->putJson('/api/v1/tier-list', ['placements' => [$placement, $placement]])->assertUnprocessable();
        $this->assertDatabaseCount('tier_list_entries', 1);
        $this->assertDatabaseHas('tier_list_entries', $placement);
    }

    private function token(array $scopes = ['read', 'write', 'media']): string
    {
        $token = 'test-editor-token';
        DB::table('editor_tokens')->insert(['name' => 'test', 'token_hash' => hash('sha256', $token), 'scopes' => json_encode($scopes), 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now()]);

        return $token;
    }

    private function entry(): array
    {
        return ['type' => 'guide', 'slug' => 'example', 'locale' => 'ru', 'verification_status' => 'unverified', 'title' => 'Original', 'body' => 'Body'];
    }

    public function test_authentication_scopes_and_revocation_are_enforced(): void
    {
        $this->getJson('/api/v1/entries')->assertUnauthorized();
        $this->withToken('wrong')->getJson('/api/v1/entries')->assertUnauthorized();
        $token = $this->token();
        $this->withToken($token)->getJson('/api/v1/entries')->assertOk();
        $id = $this->withToken($token)->postJson('/api/v1/entries', $this->entry())->assertCreated()->json('id');
        $this->withToken($token)->postJson("/api/v1/entries/$id/publish")->assertForbidden();
        $this->withToken($token)->deleteJson("/api/v1/entries/$id")->assertForbidden();
        $this->withToken($token)->putJson('/api/v1/translations/example', ['value' => 'x'])->assertForbidden();
        $this->withToken($token)->getJson('/api/v1/users')->assertNotFound();
        $this->withToken($token)->postJson('/api/v1/entries', $this->entry() + ['status' => 'published'])->assertUnprocessable();
        DB::table('editor_tokens')->update(['revoked_at' => now()]);
        $this->withToken($token)->getJson('/api/v1/entries')->assertUnauthorized();
    }

    public function test_published_entry_stays_live_until_revision_is_approved_and_conflicts_are_detected(): void
    {
        $token = $this->token(['read', 'write', 'publish']);
        $id = $this->withToken($token)->postJson('/api/v1/entries', $this->entry())->assertCreated()->json('id');
        $this->withToken($token)->postJson("/api/v1/entries/$id/publish")->assertOk();
        $data = $this->entry();
        $data['title'] = 'Revised';
        $revision = $this->withToken($token)->putJson("/api/v1/entries/$id", $data)->assertCreated()->json('revision_id');
        $this->get('/library/guide/example')->assertSee('Original')->assertDontSee('Revised');
        $this->withToken($token)->postJson("/api/v1/revisions/$revision/approve")->assertOk();
        $this->get('/library/guide/example')->assertSee('Revised');
        $revision = $this->withToken($token)->putJson("/api/v1/entries/$id", $data)->assertCreated()->json('revision_id');
        DB::table('content_translations')->where('content_entry_id', $id)->update(['title' => 'Other']);
        $this->withToken($token)->postJson("/api/v1/revisions/$revision/approve")->assertStatus(409);
    }

    public function test_media_upload_attachment_and_unsafe_files(): void
    {
        Storage::fake('local');
        $token = $this->token();
        $file = UploadedFile::fake()->createWithContent('image.png', file_get_contents(public_path('images/icons/icon-192.png')));
        $media = $this->withToken($token)->postJson('/api/v1/media', ['file' => $file, 'title' => 'Cover'])->assertCreated()->json();
        $this->get($media['url'])->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $entry = $this->entry();
        $entry['cover_media_id'] = $media['id'];
        $entry['body'] = '![alt]('.$media['url'].')';
        $id = $this->withToken($token)->postJson('/api/v1/entries', $entry)->assertCreated()->json('id');
        $this->assertDatabaseHas('content_entries', ['id' => $id, 'cover_image' => $media['url']]);
        $this->withToken($token)->postJson('/api/v1/media', ['file' => UploadedFile::fake()->createWithContent('evil.svg', '<svg onload="alert(1)"></svg>')])->assertUnprocessable();
        $this->withToken($token)->postJson('/api/v1/media', ['file' => UploadedFile::fake()->createWithContent('evil.php', file_get_contents(public_path('images/icons/icon-192.png')))])->assertUnprocessable();
        $this->withToken($token)->postJson('/api/v1/legacy-media/import', ['name' => '../secret.png'])->assertUnprocessable();
        $this->withToken($token)->putJson('/api/v1/media/'.$media['id'], ['title' => 'New title', 'alt' => 'Description'])->assertOk();
        $this->withToken($token)->getJson('/api/v1/media/'.$media['id'])->assertOk()->assertJsonPath('alt', 'Description');
        $this->assertDatabaseHas('editor_media', ['id' => $media['id'], 'title' => 'New title', 'alt' => 'Description']);
        $this->withToken($token)->postJson('/api/v1/preview', ['body' => '<script>alert(1)</script> [x](javascript:alert(1))'])->assertOk()->assertDontSee('<script>', false)->assertDontSee('href="javascript:', false);
    }

    public function test_only_editors_with_delete_and_media_scopes_can_remove_unused_media(): void
    {
        Storage::fake('local');
        $token = $this->token();
        $file = UploadedFile::fake()->createWithContent('image.png', file_get_contents(public_path('images/icons/icon-192.png')));
        $media = $this->withToken($token)->postJson('/api/v1/media', ['file' => $file])->assertCreated()->json();
        $id = $media['id'];
        $path = DB::table('editor_media')->where('id', $id)->value('path');
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertForbidden();
        DB::table('editor_tokens')->update(['scopes' => json_encode(['read', 'write', 'delete'])]);
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertForbidden();
        Storage::disk('local')->assertExists($path);
        $this->assertDatabaseHas('editor_media', ['id' => $id]);
        $this->assertDatabaseMissing('editor_audit', ['action' => 'delete', 'resource' => 'media', 'resource_id' => $id]);

        DB::table('editor_tokens')->update(['scopes' => json_encode(['read', 'write', 'media', 'delete'])]);
        $otherReference = $this->entry();
        $otherReference['body'] = '![Other](/editor-media/'.$id.'0) [Other](https://silverpass.site/editor-media/'.$id.'%30)';
        $this->withToken($token)->postJson('/api/v1/entries', $otherReference)->assertCreated();
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertOk()->assertJson(['ok' => true]);
        $this->assertDatabaseMissing('editor_media', ['id' => $id]);
        $this->assertDatabaseHas('editor_audit', ['action' => 'delete', 'resource' => 'media', 'resource_id' => $id]);
        Storage::disk('local')->assertMissing($path);
        $this->get($media['url'])->assertNotFound();
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertNotFound();

        $unsafeId = DB::table('editor_media')->insertGetId(['path' => '../not-an-editor-file.png', 'mime' => 'image/png', 'size' => 1, 'title' => '', 'alt' => '']);
        $this->withToken($token)->deleteJson('/api/v1/media/'.$unsafeId)->assertConflict();
        $this->assertDatabaseHas('editor_media', ['id' => $unsafeId]);
    }

    public function test_media_delete_refuses_cover_body_metadata_and_pending_revision_references(): void
    {
        Storage::fake('local');
        $token = $this->token(['read', 'write', 'media', 'publish', 'delete']);
        $file = UploadedFile::fake()->createWithContent('image.png', file_get_contents(public_path('images/icons/icon-192.png')));
        $media = $this->withToken($token)->postJson('/api/v1/media', ['file' => $file])->assertCreated()->json();
        $id = $media['id'];
        $path = DB::table('editor_media')->where('id', $id)->value('path');
        $entry = $this->withToken($token)->postJson('/api/v1/entries', $this->entry() + ['cover_media_id' => $id])->assertCreated()->json('id');
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        DB::table('content_entries')->where('id', $entry)->update(['cover_image' => null]);

        $translation = DB::table('content_translations')->where('content_entry_id', $entry);
        foreach (['![Relative](/editor-media/'.$id.')', '<img src="https://silverpass.site/editor-media/'.$id.'?v=1">', '[Encoded](/editor-media%2F'.$id.')'] as $body) {
            $translation->update(['body' => $body]);
            $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        }
        $translation->update(['body' => 'Body', 'character_details' => json_encode(['bio' => '![Profile](https://silverpass.site/editor-media/'.$id.')'])]);
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        $translation->update(['character_details' => null]);
        DB::table('translations')->insert(['locale' => 'ru', 'key' => 'media.test', 'value' => '/editor-media/'.$id]);
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        DB::table('translations')->where('key', 'media.test')->delete();

        $this->withToken($token)->postJson('/api/v1/entries/'.$entry.'/publish')->assertOk();
        $revision = $this->withToken($token)->putJson('/api/v1/entries/'.$entry, $this->entry() + ['cover_media_id' => $id])->assertCreated()->json('revision_id');
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        DB::table('editor_revisions')->where('id', $revision)->delete();
        $payload = $this->entry();
        $payload['body'] = '![Revision](https://silverpass.site/editor-media/'.$id.')';
        $revision = $this->withToken($token)->putJson('/api/v1/entries/'.$entry, $payload)->assertCreated()->json('revision_id');
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        $this->assertDatabaseHas('editor_media', ['id' => $id]);
        $this->assertDatabaseMissing('editor_audit', ['action' => 'delete', 'resource' => 'media', 'resource_id' => $id]);
        Storage::disk('local')->assertExists($path);
        $this->get($media['url'])->assertOk();

        DB::table('editor_revisions')->where('id', $revision)->update(['payload' => json_encode(['cover_image' => '/editor-media/'.$id])]);
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        DB::table('editor_revisions')->where('id', $revision)->update(['payload' => 'null']);
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertConflict();
        DB::table('editor_revisions')->where('id', $revision)->delete();
        $this->withToken($token)->deleteJson('/api/v1/media/'.$id)->assertOk();
        Storage::disk('local')->assertMissing($path);
    }

    public function test_owner_issues_and_browser_session_expires_on_revocation(): void
    {
        config(['services.admin.access_token' => 'admin-test']);
        $admin = User::factory()->create(['is_admin' => true]);
        $response = $this->actingAs($admin)->withHeader('X-Admin-Token', 'admin-test')->postJson('/admin/editor-tokens', ['name' => 'Kiwi', 'expires_at' => now()->addDay()->toISOString()])->assertCreated();
        $token = $response->json('token');
        $id = $response->json('id');
        $this->assertDatabaseHas('editor_tokens', ['id' => $id, 'token_hash' => hash('sha256', $token)]);
        $this->postJson('/editor/login', ['token' => $token])->assertOk();
        $this->getJson('/editor/api/entries')->assertOk();
        DB::table('editor_tokens')->where('id', $id)->update(['revoked_at' => now()]);
        $this->getJson('/editor/api/entries')->assertUnauthorized();
    }

    public function test_expired_token_and_non_admin_token_management_are_rejected(): void
    {
        $token = $this->token();
        DB::table('editor_tokens')->update(['expires_at' => now()->subMinute()]);
        $this->withToken($token)->getJson('/api/v1/entries')->assertUnauthorized();
        config(['services.admin.access_token' => 'admin-test']);
        $this->actingAs(User::factory()->create())->withHeader('X-Admin-Token', 'admin-test')->postJson('/admin/editor-tokens', ['name' => 'Kiwi', 'expires_at' => now()->addDay()->toISOString()])->assertForbidden();
    }

    public function test_owner_can_revoke_a_token(): void
    {
        $token = $this->token();
        $id = DB::table('editor_tokens')->value('id');
        config(['services.admin.access_token' => 'admin-test']);
        $this->actingAs(User::factory()->create(['is_admin' => true]))->withHeader('X-Admin-Token', 'admin-test')->deleteJson('/admin/editor-tokens/'.$id)->assertOk();
        $this->withToken($token)->getJson('/api/v1/entries')->assertUnauthorized();
    }

    public function test_existing_article_image_can_be_imported_without_removing_the_original(): void
    {
        Storage::fake('local');
        $token = $this->token();
        $name = Str::uuid().'.png';
        $path = public_path('images/articles/'.$name);
        if (! is_dir(dirname($path))) {
            mkdir(dirname($path), 0755, true);
        }
        copy(public_path('images/icons/icon-192.png'), $path);
        try {
            $this->withToken($token)->getJson('/api/v1/legacy-media')->assertOk()->assertJsonFragment(['name' => $name]);
            $media = $this->withToken($token)->postJson('/api/v1/legacy-media/import', ['name' => $name])->assertCreated()->json();
            $this->assertFileExists($path);
            $this->get($media['url'])->assertOk();
        } finally {
            unlink($path);
        }
    }
}

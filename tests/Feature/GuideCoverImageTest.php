<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GuideCoverImageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
    }

    public function test_admin_can_manage_cover_and_it_appears_on_guides_and_in_metadata(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $image = '/images/articles/01234567-89ab-cdef-0123-456789abcdef.webp';
        $data = ['type' => 'guide', 'slug' => 'cover-test', 'status' => 'published', 'verification_status' => 'unverified', 'title' => 'Гайд с обложкой', 'summary' => 'Описание', 'body' => 'Текст', 'cover_image' => $image];

        $id = $this->actingAs($admin)->postJson('/admin/entries', $data)->assertOk()->json('id');
        $this->assertDatabaseHas('content_entries', ['id' => $id, 'cover_image' => $image]);
        $this->getJson('/admin/entries')->assertOk()->assertJsonFragment(['id' => $id, 'cover_image' => $image]);
        $this->get('/guides')->assertOk()->assertSee('src="'.$image.'"', false);
        $absoluteImage = rtrim(config('app.public_url'), '/').$image;
        $this->get('/library/guide/cover-test')->assertOk()->assertSee('src="'.$image.'"', false)
            ->assertSee('property="og:image" content="'.$absoluteImage.'"', false)
            ->assertSee('name="twitter:image" content="'.$absoluteImage.'"', false);

        unset($data['cover_image']);
        $this->putJson('/admin/entries/'.$id, $data)->assertOk();
        $this->assertDatabaseHas('content_entries', ['id' => $id, 'cover_image' => $image]);
        $data['cover_image'] = null;
        $revision = $this->putJson('/admin/entries/'.$id, $data)->assertOk()->json('revision_id');
        $this->postJson('/admin/revisions/'.$revision.'/approve')->assertOk();
        $this->assertDatabaseHas('content_entries', ['id' => $id, 'cover_image' => null]);
        $this->get('/library/guide/cover-test')->assertOk()
            ->assertSee('property="og:image" content="https://silverpass.site/images/og-default.jpg"', false);
    }

    public function test_cover_image_rejects_unsafe_paths(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $data = ['type' => 'guide', 'slug' => 'invalid-cover', 'status' => 'draft', 'verification_status' => 'unverified', 'title' => 'Гайд', 'cover_image' => 'javascript:alert(1)'];

        $this->actingAs($admin)->postJson('/admin/entries', $data)->assertUnprocessable()->assertJsonValidationErrors('cover_image');
    }
}

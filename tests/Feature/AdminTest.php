<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
    }

    public function test_only_admins_can_manage_content(): void
    {
        $this->getJson('/admin/entries')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson('/admin/entries')->assertForbidden();
    }

    public function test_admin_routes_reject_unencrypted_lan_requests(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)->withServerVariables(['REMOTE_ADDR' => '192.168.0.20'])->getJson('/admin/entries')->assertNotFound();
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.0.20'])->get('/admin')->assertNotFound();
    }

    public function test_admin_can_add_media_to_the_shared_library(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['is_admin' => true]);
        $file = UploadedFile::fake()->createWithContent('image.png', file_get_contents(public_path('images/red-rose-favicon-bright.png')));
        $item = $this->actingAs($admin)->postJson('/admin/media', ['file' => $file, 'title' => 'Обложка'])->assertCreated()->json();

        $this->getJson('/admin/media')->assertOk()->assertJsonFragment(['id' => $item['id'], 'title' => 'Обложка']);
        $this->get($item['url'])->assertOk();
    }

    public function test_owner_saves_published_changes_as_revision_until_explicit_approval(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $data = ['type' => 'guide', 'slug' => 'revision-guide', 'status' => 'draft', 'verification_status' => 'unverified', 'title' => 'Original', 'body' => 'Public text'];
        $id = $this->actingAs($admin)->postJson('/admin/entries', $data)->assertOk()->json('id');
        $this->postJson('/admin/entries/'.$id.'/publish')->assertOk();
        $data['status'] = 'published';
        $data['title'] = 'Revised';
        $revision = $this->putJson('/admin/entries/'.$id, $data)->assertOk()->json('revision_id');

        $this->get('/library/guide/revision-guide')->assertOk()->assertSee('Original')->assertDontSee('Revised');
        $this->get('/guides')->assertOk()->assertSee('Original')->assertDontSee('Revised');
        $sitemap = $this->get('/sitemap.xml')->assertOk()->getContent();
        $this->assertSame(1, substr_count($sitemap, '<loc>https://silverpass.site/library/guide/revision-guide</loc>'));
        $this->get('/library/guide/revision-guide')->assertSee('rel="canonical" href="https://silverpass.site/library/guide/revision-guide"', false);
        $this->getJson('/admin/entries')->assertJsonFragment(['revision_id' => $revision]);
        $this->postJson('/admin/revisions/'.$revision.'/approve')->assertOk();
        $this->get('/library/guide/revision-guide')->assertOk()->assertSee('Revised');
    }

    public function test_published_content_is_indexable_and_drafts_are_hidden(): void
    {
        $this->seed();
        $admin = User::factory()->create(['is_admin' => true]);
        $data = ['type' => 'guide', 'slug' => 'test-guide', 'status' => 'draft', 'verification_status' => 'preliminary', 'title' => 'Проверка справочника', 'body' => '<script>опасный текст</script>'];
        $id = $this->actingAs($admin)->postJson('/admin/entries', $data)->assertOk()->json('id');
        $this->get('/library/guide/test-guide')->assertNotFound();
        $data['status'] = 'published';
        $this->putJson('/admin/entries/'.$id, $data)->assertOk();
        $this->assertDatabaseHas('content_entries', ['id' => $id, 'status' => 'published', 'verification_status' => 'preliminary']);
        $this->get('/library/guide/test-guide')->assertOk()->assertSee('Проверка справочника')->assertDontSee('<script>опасный текст</script>', false);
    }

    public function test_non_admin_cannot_sign_in_to_admin(): void
    {
        $user = User::factory()->create(['password' => bcrypt('example-password')]);
        $this->postJson('/admin/login', ['email' => $user->email, 'password' => 'example-password'])->assertUnprocessable();
        $this->assertGuest();
    }

    public function test_article_preview_renders_formatting_and_blocks_unsafe_content(): void
    {
        $this->postJson('/admin/preview', ['body' => 'test'])->assertUnauthorized();
        $admin = User::factory()->create(['is_admin' => true]);
        $body = "## Раздел\n\n- Первый пункт\n\n<script>alert(1)</script>\n\n[опасная ссылка](javascript:alert(1))";
        $html = $this->actingAs($admin)->postJson('/admin/preview', ['body' => $body])->assertOk()->json('html');

        $this->assertStringContainsString('<h2 id="article-section-1">Раздел</h2>', $html);
        $this->assertStringContainsString('<li>Первый пункт</li>', $html);
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringNotContainsString('href="javascript:', $html);
        $this->actingAs(User::factory()->create())->postJson('/admin/images')->assertForbidden();
        $this->actingAs($admin)->postJson('/admin/images')->assertUnprocessable();
    }

    public function test_admin_can_upload_an_article_image(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $image = UploadedFile::fake()->createWithContent('example.png', file_get_contents(public_path('images/red-rose-favicon-bright.png')));
        $url = $this->actingAs($admin)->postJson('/admin/images', ['image' => $image])->assertOk()->json('url');
        $path = public_path(ltrim($url, '/'));
        try {
            $this->assertFileExists($path);
        } finally {
            if (is_file($path)) {
                unlink($path);
            }
        }
    }

    public function test_character_biography_and_skills_can_be_edited_without_losing_existing_details(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $id = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'detective', 'status' => 'published', 'verification_status' => 'unverified']);
        DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Hugin']);
        $this->get('/library/character/detective')->assertOk()->assertSee(config('character_details.detective.bio'));
        $entries = $this->actingAs($admin)->getJson('/admin/entries')->assertOk()->json();
        $entry = collect($entries)->firstWhere('id', $id);
        $this->assertSame(config('character_details.detective.bio'), $entry['character_details']['bio']);
        $data = ['type' => 'character', 'slug' => 'detective', 'status' => 'published', 'verification_status' => 'verified', 'title' => 'Hugin', 'character_details' => ['bio' => 'Новая биография', 'combat' => 'Новые навыки', 'basic' => '<script>атака</script>']];
        $revision = $this->putJson('/admin/entries/'.$id, $data)->assertOk()->json('revision_id');
        $this->postJson('/admin/revisions/'.$revision.'/approve')->assertOk();
        $this->get('/library/character/detective')->assertOk()->assertSee('Новая биография')->assertSee('Новые навыки')->assertDontSee(config('character_details.detective.bio'))->assertDontSee('<script>атака</script>', false);
        $this->getJson('/admin/entries')->assertJsonFragment(['bio' => 'Новая биография', 'combat' => 'Новые навыки']);
        $data['character_details'] = ['bio' => '', 'combat' => '', 'basic' => ''];
        $revision = $this->putJson('/admin/entries/'.$id, $data)->assertOk()->json('revision_id');
        $this->postJson('/admin/revisions/'.$revision.'/approve')->assertOk();
        $this->get('/library/character/detective')->assertOk()->assertDontSee('Новая биография')->assertDontSee(config('character_details.detective.bio'));
    }

    public function test_article_contents_and_videos_are_rendered_safely(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $body = "## Начало\n\n### Подробности\n\n## Начало\n\n[Видео](https://youtu.be/abcdefghijk)\n\n[Видео](https://youtube.com.evil.test/watch?v=abcdefghijk)";
        $html = $this->actingAs($admin)->postJson('/admin/preview', ['body' => $body])->assertOk()->json('html');
        $this->assertStringContainsString('href="#article-section-1"', $html);
        $this->assertStringContainsString('href="#article-section-2"', $html);
        $this->assertStringContainsString('href="#article-section-3"', $html);
        $this->assertStringContainsString('https://www.youtube-nocookie.com/embed/abcdefghijk', $html);
        $this->assertStringNotContainsString('<iframe src="https://youtube.com.evil.test', $html);
        $data = ['type' => 'character', 'slug' => 'test-media', 'status' => 'published', 'verification_status' => 'verified', 'title' => 'Персонаж', 'body' => $body, 'character_details' => ['bio' => '## Биография'."\n\n".'[Видео](https://youtu.be/abcdefghijk)', 'combat' => '**Удар**']];
        $this->postJson('/admin/entries', $data)->assertOk();
        $this->get('/library/character/test-media')->assertOk()->assertSee('href="#article-section-1"', false)->assertSee('<strong>Удар</strong>', false)->assertSee('youtube-nocookie.com/embed/abcdefghijk', false);
    }
}

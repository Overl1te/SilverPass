<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ArticleHtmlImageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
    }

    public function test_image_in_markdown_table_is_rendered_in_preview_and_published_article(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $body = "| Где | Код | Комментарий |\n|---|---|---|\n| Комната | **1004** | <img src= '/images/articles/example.png', style='width:200px; height: 100px'> |";
        $image = '<img src="/images/articles/example.png" alt="" width="200" height="100" loading="lazy">';

        $preview = $this->actingAs($admin)->postJson('/admin/preview', ['body' => $body])->assertOk()->json('html');
        $this->assertStringContainsString($image, $preview);
        $this->postJson('/admin/entries', ['type' => 'guide', 'slug' => 'image-example', 'status' => 'published', 'verification_status' => 'unverified', 'title' => 'Гайд', 'body' => $body])->assertOk();
        $this->get('/library/guide/image-example')->assertOk()->assertSee($image, false);
    }

    public function test_unsafe_html_and_images_in_code_are_not_executed(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $body = '<img src="javascript:alert(1)" onerror="alert(1)"> '."\n\n".'<img src="/images/articles/example.png" onerror="alert(1)" style="width:200px; background:url(javascript:alert(1))">'."\n\n".'`<img src="/images/articles/example.png">`'."\n\n".'<script>alert(1)</script>';

        $html = $this->actingAs($admin)->postJson('/admin/preview', ['body' => $body])->assertOk()->json('html');
        $this->assertStringNotContainsString('<img src="javascript:', $html);
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertSame(1, substr_count($html, '<img '));
        $this->assertStringContainsString('<img src="/images/articles/example.png" alt="" width="200" loading="lazy">', $html);
        $this->assertStringContainsString('<code>&lt;img', $html);
    }
}

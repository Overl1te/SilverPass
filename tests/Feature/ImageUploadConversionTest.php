<?php

namespace Tests\Feature;

use App\Http\ImageOptimizer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ImageUploadConversionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
    }

    public function test_article_image_upload_is_converted_to_webp(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $image = UploadedFile::fake()->createWithContent('example.png', file_get_contents(public_path('images/red-rose-favicon-bright.png')));
        $url = $this->actingAs($admin)->postJson('/admin/images', ['image' => $image])->assertOk()->json('url');
        $path = public_path(ltrim($url, '/'));

        try {
            $this->assertStringEndsWith('.webp', $url);
            $this->assertFileExists($path);
            $content = file_get_contents($path);
            $this->assertSame('RIFF', substr($content, 0, 4));
            $this->assertSame('WEBP', substr($content, 8, 4));
        } finally {
            if (is_file($path)) {
                unlink($path);
            }
        }
    }

    public function test_editorial_media_upload_is_stored_as_webp(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['is_admin' => true]);
        $image = UploadedFile::fake()->createWithContent('cover.png', file_get_contents(public_path('images/red-rose-favicon-bright.png')));
        $media = $this->actingAs($admin)->postJson('/admin/media', ['file' => $image, 'title' => 'Обложка'])->assertCreated()->json();

        $this->assertSame('image/webp', $media['mime']);
        $this->getJson('/admin/media')->assertOk()->assertJsonFragment(['id' => $media['id'], 'mime' => 'image/webp']);
        $path = DB::table('editor_media')->where('id', $media['id'])->value('path');
        $this->assertStringEndsWith('.webp', $path);
        $this->assertSame('WEBP', substr(Storage::disk('local')->get($path), 8, 4));
        $this->get($media['url'])->assertOk()->assertHeader('Content-Type', 'image/webp');
    }

    public function test_optimizer_resizes_large_images_and_rejects_invalid_data(): void
    {
        $image = imagecreatetruecolor(2400, 1200);
        ob_start();
        imagepng($image);
        $binary = ob_get_clean();
        imagedestroy($image);

        $webp = ImageOptimizer::toWebp($binary, 1600, 82);
        $this->assertIsString($webp);
        $info = getimagesizefromstring($webp);
        $this->assertSame([1600, 800], [$info[0], $info[1]]);
        $this->assertNull(ImageOptimizer::toWebp('not an image'));
    }
}

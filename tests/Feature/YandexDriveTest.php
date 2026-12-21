<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class YandexDriveTest extends TestCase
{
    public function test_authorization_uses_state_and_pkce(): void
    {
        $response = $this->get('/auth/yandex');
        $response->assertRedirect();
        parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);
        $response->assertSessionHas('yandex_oauth');
        $this->assertSame('S256', $query['code_challenge_method']);
        $this->assertSame('cloud_api:disk.app_folder', $query['scope']);
        $this->assertSame('https://silverpass.site/auth/yandex/callback', $query['redirect_uri']);
        $this->assertNotEmpty($query['state']);
    }

    public function test_callback_rejects_invalid_state_without_contacting_yandex(): void
    {
        Http::fake();
        $this->withSession(['yandex_oauth' => ['state' => 'expected', 'verifier' => 'private']])
            ->get('/auth/yandex/callback?state=wrong&code=code')
            ->assertRedirect('/?yandex=error');
        Http::assertNothingSent();
    }

    public function test_callback_exchanges_code_and_sets_http_only_secure_cookie(): void
    {
        Http::fake(['oauth.yandex.ru/token' => Http::response(['access_token' => 'private-token', 'expires_in' => 3600])]);
        $response = $this->withSession(['yandex_oauth' => ['state' => 'valid', 'verifier' => 'verifier']])
            ->get('/auth/yandex/callback?state=valid&code=code');
        $response->assertRedirect('/?yandex=connected')->assertCookie('yandex_disk_access');
        $cookie = collect($response->headers->getCookies())->first(fn ($cookie) => $cookie->getName() === 'yandex_disk_access');
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertTrue($cookie->isSecure());
        $this->assertStringNotContainsString('private-token', $cookie->getValue());
        Http::assertSent(fn (Request $request) => $request['code_verifier'] === 'verifier');
    }

    public function test_disk_access_requires_connection(): void
    {
        Http::fake();
        $this->getJson('/tracker/yandex/history')->assertUnauthorized();
        $this->postJson('/tracker/yandex/history', [])->assertUnauthorized();
        Http::assertNothingSent();
    }

    public function test_upload_does_not_follow_an_untrusted_url(): void
    {
        Http::fake(['cloud-api.yandex.net/*' => Http::response(['href' => 'https://attacker.example/upload'])]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->postJson('/tracker/yandex/history', [
                'device' => '550e8400-e29b-41d4-a716-446655440000',
                'history' => json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]),
            ])->assertStatus(502);
        Http::assertSentCount(1);
    }

    public function test_upload_writes_the_device_copy_to_yandex(): void
    {
        Http::fake([
            'cloud-api.yandex.net/*' => Http::response(['href' => 'https://uploader.disk.yandex.net/upload']),
            'uploader.disk.yandex.net/*' => Http::response('', 201),
        ]);
        $history = json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->postJson('/tracker/yandex/history', ['device' => '550e8400-e29b-41d4-a716-446655440000', 'history' => $history])
            ->assertOk()->assertJsonPath('saved', true);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'uploader.disk.yandex.net') && $request->body() === $history && ! $request->hasHeader('Authorization'));
    }

    public function test_download_reads_each_browser_copy(): void
    {
        $history = json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]);
        Http::fake([
            'cloud-api.yandex.net/v1/disk/resources/download*' => Http::response(['href' => 'https://downloader.disk.yandex.net/file']),
            'cloud-api.yandex.net/v1/disk/resources?*' => Http::response(['_embedded' => ['total' => 1, 'items' => [['name' => 'history-550e8400-e29b-41d4-a716-446655440000.json', 'type' => 'file']]]]),
            'downloader.disk.yandex.net/*' => Http::response($history),
        ]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->getJson('/tracker/yandex/history')->assertOk()->assertJsonPath('histories.0', $history);
    }
}

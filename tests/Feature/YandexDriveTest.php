<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class YandexDriveTest extends TestCase
{
    public function test_settings_contains_sync_controls_and_the_background_mount(): void
    {
        $this->get('/settings')->assertOk()->assertSee('id="yandex-sync-settings"', false)
            ->assertSee('id="tracker-yandex-sync"', false)
            ->assertSee('name="csrf-token"', false);
    }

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
            ->assertRedirect('/settings?yandex=error');
        Http::assertNothingSent();
    }

    public function test_callback_exchanges_code_and_sets_http_only_secure_cookie(): void
    {
        Http::fake(['oauth.yandex.ru/token' => Http::response(['access_token' => 'private-token', 'expires_in' => 3600])]);
        $response = $this->withSession(['yandex_oauth' => ['state' => 'valid', 'verifier' => 'verifier']])
            ->get('/auth/yandex/callback?state=valid&code=code');
        $response->assertRedirect('/settings?yandex=connected')->assertCookie('yandex_disk_access');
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

    public function test_upload_accepts_documented_yandex_url_with_explicit_https_port(): void
    {
        $url = 'https://uploader1d.dst.yandex.net:443/upload-target/test';
        Http::fake([
            'cloud-api.yandex.net/*' => Http::response(['href' => $url, 'method' => 'PUT', 'templated' => false]),
            'https://uploader1d.dst.yandex.net*' => Http::response('', 201),
        ]);
        $history = json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]);
        $preferences = json_encode(['format' => 'silver-palace-preferences', 'version' => 1, 'data' => ['mapFound' => []]]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->postJson('/tracker/yandex/history', ['device' => '550e8400-e29b-41d4-a716-446655440000', 'history' => $history, 'preferences' => $preferences])
            ->assertOk()->assertJsonPath('saved', true);
        Http::assertSent(fn (Request $request) => $request->method() === 'PUT' && str_contains($request->url(), 'uploader1d.dst.yandex.net') && $request->body() === $history && ! $request->hasHeader('Authorization'));
        Http::assertSent(fn (Request $request) => $request->method() === 'PUT' && str_contains($request->url(), 'uploader1d.dst.yandex.net') && $request->body() === $preferences && ! $request->hasHeader('Authorization'));
        Http::assertSentCount(4);
    }

    public function test_upload_rejects_non_https_default_ports_and_lookalike_hosts(): void
    {
        $urls = [
            'https://uploader1d.dst.yandex.net:8443/upload-target/test',
            'https://uploader1d.dst.yandex.net.attacker.example:443/upload-target/test',
            'http://uploader1d.dst.yandex.net:443/upload-target/test',
            'https://user@uploader1d.dst.yandex.net:443/upload-target/test',
        ];
        $sequence = Http::sequence();
        foreach ($urls as $url) {
            $sequence->push(['href' => $url]);
        }
        Http::preventStrayRequests();
        Http::fake(['cloud-api.yandex.net/*' => $sequence]);

        foreach ($urls as $index => $url) {
            $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
                ->postJson('/tracker/yandex/history', [
                    'device' => '550e8400-e29b-41d4-a716-446655440000',
                    'history' => json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]),
                ])->assertStatus(502);
            Http::assertSentCount($index + 1);
        }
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

    public function test_download_follows_a_yandex_storage_redirect_without_forwarding_the_token(): void
    {
        $history = json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]);
        Http::fake([
            'cloud-api.yandex.net/v1/disk/resources/download*' => Http::response(['href' => 'https://downloader.disk.yandex.net:443/file']),
            'cloud-api.yandex.net/v1/disk/resources?*' => Http::response(['_embedded' => ['total' => 1, 'items' => [['name' => 'history-550e8400-e29b-41d4-a716-446655440000.json', 'type' => 'file']]]]),
            'https://downloader.disk.yandex.net*' => Http::response('', 302, ['Location' => 'https://node.storage.yandex.net:443/content']),
            'https://node.storage.yandex.net*' => Http::response($history),
        ]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->getJson('/tracker/yandex/history')->assertOk()->assertJsonPath('histories.0', $history);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'node.storage.yandex.net') && ! $request->hasHeader('Authorization'));
    }

    public function test_download_does_not_follow_an_untrusted_redirect(): void
    {
        Http::fake([
            'cloud-api.yandex.net/v1/disk/resources/download*' => Http::response(['href' => 'https://downloader.disk.yandex.net/file']),
            'cloud-api.yandex.net/v1/disk/resources?*' => Http::response(['_embedded' => ['total' => 1, 'items' => [['name' => 'history-550e8400-e29b-41d4-a716-446655440000.json', 'type' => 'file']]]]),
            'downloader.disk.yandex.net/*' => Http::response('', 302, ['Location' => 'https://attacker.example/file']),
        ]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->getJson('/tracker/yandex/history')->assertStatus(502);
        Http::assertSentCount(3);
    }

    public function test_disk_error_identifies_the_failed_operation_without_exposing_provider_response(): void
    {
        Http::fake(['cloud-api.yandex.net/*' => Http::response(['message' => 'private information'], 403)]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->getJson('/tracker/yandex/history')->assertStatus(502)
            ->assertJsonPath('message', 'Не удалось синхронизировать историю с Яндекс Диском (чтение папки, HTTP 403).')
            ->assertDontSee('private information');
    }

    public function test_upload_writes_preferences_alongside_history(): void
    {
        Http::fake([
            'cloud-api.yandex.net/*' => Http::response(['href' => 'https://uploader.disk.yandex.net/upload']),
            'uploader.disk.yandex.net/*' => Http::response('', 201),
        ]);
        $history = json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]);
        $preferences = json_encode([
            'format' => 'silver-palace-preferences',
            'version' => 1,
            'updatedAt' => '2026-12-20T00:00:00.000Z',
            'data' => [
                'collection' => ['format' => 'silver-palace-collection', 'version' => 1, 'updatedAt' => '2026-12-20T00:00:00.000Z', 'manual' => ['character' => ['rex'], 'motive' => []]],
                'planner' => null,
                'mapFound' => ['a', 'b'],
            ],
        ]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->postJson('/tracker/yandex/history', ['device' => '550e8400-e29b-41d4-a716-446655440000', 'history' => $history, 'preferences' => $preferences])
            ->assertOk()->assertJsonPath('saved', true);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'uploader.disk.yandex.net') && $request->body() === $history);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'uploader.disk.yandex.net') && $request->body() === $preferences);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'cloud-api.yandex.net') && str_contains($request->url(), 'preferences-550e8400-e29b-41d4-a716-446655440000.json'));
    }

    public function test_upload_rejects_malformed_preferences(): void
    {
        Http::fake();
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->postJson('/tracker/yandex/history', [
                'device' => '550e8400-e29b-41d4-a716-446655440000',
                'preferences' => json_encode(['format' => 'silver-palace-preferences', 'version' => 1, 'data' => ['mapFound' => 'not-a-list']]),
            ])->assertStatus(422);
        Http::assertNothingSent();
    }

    public function test_upload_accepts_map_marker_changes_with_preferences(): void
    {
        Http::fake([
            'cloud-api.yandex.net/*' => Http::response(['href' => 'https://uploader.disk.yandex.net/upload']),
            'uploader.disk.yandex.net/*' => Http::response('', 201),
        ]);
        $preferences = json_encode([
            'format' => 'silver-palace-preferences',
            'version' => 1,
            'updatedAt' => '2026-12-20T00:00:00.000Z',
            'data' => [
                'collection' => null,
                'planner' => null,
                'mapFound' => ['11112401'],
                'mapChanges' => [
                    '11112401' => ['found' => true, 'at' => 1767000000000],
                    '11112402' => ['found' => false, 'at' => 1767000000001],
                ],
            ],
        ]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->postJson('/tracker/yandex/history', ['device' => '550e8400-e29b-41d4-a716-446655440000', 'preferences' => $preferences])
            ->assertOk()->assertJsonPath('saved', true);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'uploader.disk.yandex.net') && $request->body() === $preferences);
    }

    public function test_upload_rejects_malformed_map_marker_changes(): void
    {
        Http::fake();
        $payloads = [
            ['11112401' => ['found' => 'yes', 'at' => 1]],
            ['11112401' => ['found' => true, 'at' => -1]],
            ['11112401' => ['found' => true, 'at' => 'soon']],
        ];
        foreach ($payloads as $mapChanges) {
            $preferences = json_encode([
                'format' => 'silver-palace-preferences',
                'version' => 1,
                'data' => ['collection' => null, 'planner' => null, 'mapFound' => [], 'mapChanges' => $mapChanges],
            ]);
            $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
                ->postJson('/tracker/yandex/history', ['device' => '550e8400-e29b-41d4-a716-446655440000', 'preferences' => $preferences])
                ->assertStatus(422);
        }
        Http::assertNothingSent();
    }

    public function test_download_reads_preferences_files_too(): void
    {
        $history = json_encode(['format' => 'silver-palace-history', 'version' => 1, 'entries' => []]);
        $preferences = json_encode(['format' => 'silver-palace-preferences', 'version' => 1, 'data' => []]);
        Http::fake([
            'cloud-api.yandex.net/v1/disk/resources/download*' => Http::response(['href' => 'https://downloader.disk.yandex.net/file']),
            'cloud-api.yandex.net/v1/disk/resources?*' => Http::response(['_embedded' => ['total' => 3, 'items' => [
                ['name' => 'history-550e8400-e29b-41d4-a716-446655440000.json', 'type' => 'file'],
                ['name' => 'preferences-550e8400-e29b-41d4-a716-446655440000.json', 'type' => 'file'],
                ['name' => 'notes.txt', 'type' => 'file'],
            ]]]),
            'downloader.disk.yandex.net/*' => Http::sequence()->push($history)->push($preferences),
        ]);
        $this->withCredentials()->withCookie('yandex_disk_access', 'test-token')
            ->getJson('/tracker/yandex/history')->assertOk()
            ->assertJsonPath('histories.0', $history)
            ->assertJsonPath('preferences.0', $preferences);
    }
}

<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TrackerImportTest extends TestCase
{
    public function test_import_fetches_a_page_from_the_selected_game_region(): void
    {
        Http::fake(['pd-release-eu-gacha.silverpalacegame.com/*' => Http::response(['code' => 0, 'data' => ['log_data' => [['item_name' => 'Cinderella', 'level' => 4, 'date' => '2026-12-15 23:32:32']], 'next_cursor' => '123']])]);

        $this->postJson('/tracker/import-page', ['world' => '978', 'token' => 'test.token', 'cursor' => '456'])
            ->assertOk()->assertJsonPath('records.0.item_name', 'Cinderella')->assertJsonPath('next_cursor', '123');

        Http::assertSent(fn (Request $request) => $request->hasHeader('Authorization', 'Bearer test.token') && $request['cursor'] === '456' && $request['page'] === 1);
    }

    public function test_import_rejects_unknown_servers_and_invalid_tokens(): void
    {
        Http::fake();
        $this->postJson('/tracker/import-page', ['world' => '999', 'token' => "test\r\nheader"])->assertUnprocessable()->assertJsonValidationErrors(['world', 'token']);
        Http::assertNothingSent();
    }

    public function test_import_reports_game_errors_without_exposing_credentials(): void
    {
        Http::fake(['pd-release-eu-gacha.silverpalacegame.com/*' => Http::response(['code' => 401], 401)]);
        $this->postJson('/tracker/import-page', ['world' => '978', 'token' => 'private.token'])->assertStatus(502)->assertDontSee('private.token');
    }

    public function test_import_distinguishes_game_failures_without_exposing_response_content(): void
    {
        $cases = [
            [401, ['code' => 401], 'Игровой сервер отклонил доступ к истории. Получите новые ключи и попробуйте снова.'],
            [503, 'private response', 'Игровой сервер вернул ошибку HTTP 503. Попробуйте позже.'],
            [200, ['code' => 42, 'message' => 'private response'], 'Игровой сервер отклонил запрос истории (код 42). Обратитесь в поддержку.'],
            [200, 'private response', 'Игровой сервер вернул ответ неизвестного формата. Обратитесь в поддержку.'],
            [200, ['code' => 0, 'data' => ['log_data' => 'private response']], 'Игровой сервер вернул историю неизвестного формата. Обратитесь в поддержку.'],
        ];
        $sequence = Http::sequence();
        foreach ($cases as [$status, $body]) {
            $sequence->push($body, $status);
        }
        Http::fake(['*' => $sequence]);
        foreach ($cases as [$status, $body, $message]) {
            $this->postJson('/tracker/import-page', ['world' => '978', 'token' => 'private.token'])
                ->assertStatus(502)->assertJsonPath('message', $message)->assertDontSee('private');
        }
    }

    public function test_import_marks_only_temporary_server_failures_as_retryable(): void
    {
        Http::fake(['*' => Http::sequence()->push('unavailable', 503)->push('limited', 429)->push('denied', 403)]);
        $payload = ['world' => '978', 'token' => 'test.token'];
        $this->postJson('/tracker/import-page', $payload)->assertStatus(502)->assertJsonPath('retryable', true);
        $this->postJson('/tracker/import-page', $payload)->assertStatus(502)->assertJsonPath('retryable', false);
        $this->postJson('/tracker/import-page', $payload)->assertStatus(502)->assertJsonMissingPath('retryable');
    }

    public function test_android_url_import_exchanges_the_original_link_for_a_token(): void
    {
        $url = 'https://pd-release-eu-gacha.silverpalacegame.com/gacha/redirect?pool_id=2001&region=eu&role_id=123&world_id=978&ticket=private&sign=signature';
        Http::fake(['pd-release-eu-gacha.silverpalacegame.com/*' => Http::response('<script>GACHA_ACCESS_TOKEN = "test.token"</script>')]);
        $this->postJson('/tracker/import-url', ['url' => $url])->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertJson(['role' => '123', 'world' => '978', 'pool' => '2001', 'token' => 'test.token']);
        Http::assertSent(fn (Request $request) => $request->url() === $url);
    }

    public function test_android_url_import_rejects_untrusted_hosts_and_mismatched_regions(): void
    {
        Http::fake();
        foreach ([
            'https://example.com/gacha/redirect?pool_id=2001&role_id=123&world_id=978',
            'https://pd-release-eu-gacha.silverpalacegame.com.evil.example/gacha/redirect?pool_id=2001&role_id=123&world_id=978',
            'https://pd-release-eu-gacha.silverpalacegame.com/gacha/redirect?pool_id=2001&role_id=123&world_id=979',
        ] as $url) {
            $this->postJson('/tracker/import-url', ['url' => $url])->assertUnprocessable();
        }
        Http::assertNothingSent();
    }

    public function test_android_url_import_does_not_expose_expired_link(): void
    {
        Http::fake(['pd-release-eu-gacha.silverpalacegame.com/*' => Http::response('expired', 403)]);
        $this->postJson('/tracker/import-url', ['url' => 'https://pd-release-eu-gacha.silverpalacegame.com/gacha/redirect?pool_id=2001&role_id=123&world_id=978&ticket=private'])->assertStatus(502)->assertDontSee('private');
    }

    public function test_import_hashes_match_the_browser_sha256_and_validate_batch_size(): void
    {
        $identity = '978|123|2001|2026-12-15 23:32:32|Cinderella|4|1';
        $this->postJson('/tracker/import-hashes', ['identities' => [$identity]])
            ->assertOk()->assertJsonPath('hashes.0', hash('sha256', $identity));
        $this->postJson('/tracker/import-hashes', ['identities' => array_fill(0, 201, $identity)])
            ->assertUnprocessable()->assertJsonValidationErrors(['identities']);
    }

    public function test_script_is_served_as_plain_text(): void
    {
        $response = $this->get('/tracker/import-script');
        $response->assertOk()->assertHeader('Content-Type', 'text/plain; charset=UTF-8')->assertSee('function Export-History', false);
        $this->assertStringStartsWith('<#', $response->getContent());
        $response->assertSee('SPDX-License-Identifier: GPL-3.0-or-later', false)
            ->assertSee('Copyright (C) 2025  Overl1te', false)
            ->assertSee('param(', false);
    }
}

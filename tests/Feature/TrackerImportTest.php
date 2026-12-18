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

    public function test_script_is_served_as_plain_text(): void
    {
        $response = $this->get('/tracker/import-script');
        $response->assertOk()->assertHeader('Content-Type', 'text/plain; charset=UTF-8')->assertSee('function Export-History', false);
        $this->assertStringStartsWith('param(', $response->getContent());
    }
}

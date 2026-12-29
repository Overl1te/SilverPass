<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class ClientErrorTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_error_is_sanitized_and_logged(): void
    {
        Log::spy();
        $this->withHeader('User-Agent', "Mozilla/5.0\u{0000}Test")
            ->postJson('/client-errors', [
                'kind' => 'error',
                'message' => "  Boom\u{0000}  ",
                'source' => '/build/assets/app.js',
                'line' => 12,
                'column' => 4,
                'stack' => "Error: Boom\u{0007}\n    at app.js:12",
                'url' => 'https://silverpass.site/tracker?token=secret#section',
            ])
            ->assertNoContent();

        Log::shouldHaveReceived('warning')->once()->withArgs(function (string $message, array $context) {
            return $message === 'client_error'
                && $context['kind'] === 'error'
                && $context['message'] === 'Boom'
                && $context['source'] === '/build/assets/app.js'
                && $context['line'] === 12
                && $context['column'] === 4
                && $context['stack'] === "Error: Boom\n    at app.js:12"
                && $context['url'] === 'https://silverpass.site/tracker'
                && $context['user_agent'] === 'Mozilla/5.0Test';
        });
    }

    public function test_client_error_requires_valid_fields(): void
    {
        $this->postJson('/client-errors', [])->assertUnprocessable()->assertJsonValidationErrors('message');
        $this->postJson('/client-errors', ['message' => str_repeat('x', 501)])->assertUnprocessable()->assertJsonValidationErrors('message');
        $this->postJson('/client-errors', ['message' => 'Boom', 'kind' => 'other'])->assertUnprocessable()->assertJsonValidationErrors('kind');
        $this->postJson('/client-errors', ['message' => 'Boom', 'line' => -1])->assertUnprocessable()->assertJsonValidationErrors('line');
    }

    public function test_client_error_endpoint_is_throttled(): void
    {
        Log::spy();
        for ($attempt = 0; $attempt < 30; $attempt++) {
            $this->postJson('/client-errors', ['message' => 'Boom '.$attempt])->assertNoContent();
        }
        $this->postJson('/client-errors', ['message' => 'Too many'])->assertTooManyRequests();
    }
}

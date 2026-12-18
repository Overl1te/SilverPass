<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ErrorPagesTest extends TestCase
{
    public function test_missing_page_displays_the_branded_not_found_page(): void
    {
        $this->get('/page-that-does-not-exist')
            ->assertNotFound()
            ->assertSee('Страница не найдена')
            ->assertSee('SilverPass')
            ->assertSee('На главную');
    }

    public function test_error_pages_show_the_correct_message_and_status(): void
    {
        config(['app.debug' => false]);
        Route::get('/test-error/{status}', fn (int $status) => abort($status));

        foreach ([403 => 'Доступ закрыт', 419 => 'Время сессии истекло', 429 => 'Слишком много запросов', 500 => 'Что-то пошло не так', 503 => 'Сайт временно недоступен', 418 => 'Не удалось открыть страницу', 502 => 'Что-то пошло не так'] as $status => $message) {
            $this->get('/test-error/'.$status)
                ->assertStatus($status)
                ->assertSee($message)
                ->assertSee('SilverPass');
        }
    }

    public function test_json_requests_keep_their_json_error_response(): void
    {
        $this->getJson('/page-that-does-not-exist')
            ->assertNotFound()
            ->assertHeader('Content-Type', 'application/json');
    }
}

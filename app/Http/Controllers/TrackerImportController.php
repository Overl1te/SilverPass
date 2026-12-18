<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;
use Throwable;

class TrackerImportController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate([
            'world' => ['required', Rule::in(['976', '977', '978', '979'])],
            'token' => ['required', 'string', 'max:4096', 'regex:/\A[A-Za-z0-9._~-]+\z/'],
            'cursor' => ['nullable', 'string', 'max:100', 'regex:/\A[0-9]+\z/'],
        ]);
        $regions = ['976' => 'asia', '977' => 'hmt', '978' => 'eu', '979' => 'na'];
        $host = 'pd-release-'.$regions[$data['world']].'-gacha.silverpalacegame.com';

        try {
            $response = Http::timeout(20)->withoutRedirecting()->withToken($data['token'])->get("https://{$host}/server/index.php/gacha/get_list", [
                'page' => 1,
                'cursor' => $data['cursor'] ?? '',
                't' => (string) now()->getTimestampMs(),
            ]);
            $body = $response->json();
            if (! $response->successful() || ! is_array($body) || ($body['code'] ?? null) !== 0 || ! is_array($body['data']['log_data'] ?? null)) {
                return response()->json(['message' => 'Игра не приняла ключ или вернула неожиданный ответ. Запустите скрипт ещё раз.'], 502);
            }

            return response()->json(['records' => $body['data']['log_data'], 'next_cursor' => $body['data']['next_cursor'] ?? ''])->header('Cache-Control', 'no-store');
        } catch (Throwable) {
            return response()->json(['message' => 'Не удалось связаться с игровым сервером. Попробуйте ещё раз.'], 502);
        }
    }
}

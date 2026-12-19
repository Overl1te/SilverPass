<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;
use Throwable;

class TrackerImportController extends Controller
{
    public function exchangeUrl(Request $request): JsonResponse
    {
        $data = $request->validate(['url' => ['required', 'string', 'max:8192']]);
        $url = parse_url($data['url']);
        $regions = ['asia' => '976', 'hmt' => '977', 'eu' => '978', 'na' => '979'];
        if (! is_array($url) || ($url['scheme'] ?? '') !== 'https' || isset($url['user'], $url['pass']) || isset($url['user']) || isset($url['port']) || isset($url['fragment']) || ($url['path'] ?? '') !== '/gacha/redirect' || ! preg_match('/\Apd-release-(asia|hmt|eu|na)-gacha\.silverpalacegame\.com\z/', $url['host'] ?? '', $match)) {
            return response()->json(['message' => 'Не удалось распознать ссылку на историю.'], 422);
        }
        parse_str($url['query'] ?? '', $query);
        $role = $query['role_id'] ?? null;
        $world = $query['world_id'] ?? null;
        $pool = $query['pool_id'] ?? null;
        if (! is_string($role) || ! preg_match('/\A[0-9]{1,30}\z/', $role) || $world !== $regions[$match[1]] || ! in_array($pool, ['2001', '1001', '3001', '1002', '4001'], true)) {
            return response()->json(['message' => 'Не удалось распознать аккаунт, сервер или баннер в ссылке.'], 422);
        }
        try {
            $response = Http::timeout(20)->withoutRedirecting()->get($data['url']);
            if (! $response->successful()) {
                return response()->json(['message' => 'Игровой сервер вернул ответ с кодом '.$response->status().'. Ссылка или билет могли устареть; получите новую ссылку и попробуйте снова.'], 502);
            }
            if (! preg_match('/GACHA_ACCESS_TOKEN\s*=\s*["\']([A-Za-z0-9._~-]{1,4096})["\']/', $response->body(), $token)) {
                return response()->json(['message' => 'Игровой сервер ответил, но ключ истории не найден. Получите новую ссылку и попробуйте снова.'], 502);
            }

            return response()->json(['role' => $role, 'world' => $world, 'pool' => $pool, 'token' => $token[1]])->header('Cache-Control', 'no-store');
        } catch (Throwable) {
            return response()->json(['message' => 'Не удалось связаться с игровым сервером. Попробуйте ещё раз.'], 502);
        }
    }

    public function hashIdentities(Request $request): JsonResponse
    {
        $data = $request->validate([
            'identities' => ['required', 'array', 'min:1', 'max:200'],
            'identities.*' => ['required', 'string', 'max:1000'],
        ]);

        return response()->json(['hashes' => array_map(fn (string $identity): string => hash('sha256', $identity), $data['identities'])])->header('Cache-Control', 'no-store');
    }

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
            if (in_array($response->status(), [401, 403], true)) {
                return response()->json(['message' => 'Игровой сервер отклонил доступ к истории. Получите новые ключи и попробуйте снова.'], 502);
            }
            if (! $response->successful()) {
                return response()->json(['message' => 'Игровой сервер вернул ошибку HTTP '.$response->status().'. Попробуйте позже.', 'retryable' => in_array($response->status(), [502, 503, 504], true)], 502);
            }
            $body = $response->json();
            if (! is_array($body) || ! array_key_exists('code', $body) || ! is_int($body['code'])) {
                return response()->json(['message' => 'Игровой сервер вернул ответ неизвестного формата. Обратитесь в поддержку.'], 502);
            }
            if ($body['code'] !== 0) {
                return response()->json(['message' => 'Игровой сервер отклонил запрос истории (код '.$body['code'].'). Обратитесь в поддержку.'], 502);
            }
            if (! is_array($body['data']['log_data'] ?? null) || ! array_is_list($body['data']['log_data'])) {
                return response()->json(['message' => 'Игровой сервер вернул историю неизвестного формата. Обратитесь в поддержку.'], 502);
            }

            return response()->json(['records' => $body['data']['log_data'], 'next_cursor' => $body['data']['next_cursor'] ?? ''])->header('Cache-Control', 'no-store');
        } catch (ConnectionException) {
            return response()->json(['message' => 'Не удалось связаться с игровым сервером. Попробуйте ещё раз.', 'retryable' => true], 502);
        } catch (Throwable) {
            return response()->json(['message' => 'Не удалось обработать ответ истории. Обратитесь в поддержку.'], 500);
        }
    }
}

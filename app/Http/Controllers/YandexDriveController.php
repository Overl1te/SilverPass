<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class YandexDriveController extends Controller
{
    private const COOKIE = 'yandex_disk_access';

    private const API = 'https://cloud-api.yandex.net/v1/disk/resources';

    public function connect(Request $request): RedirectResponse
    {
        $state = Str::random(64);
        $verifier = Str::random(96);
        $request->session()->put('yandex_oauth', ['state' => $state, 'verifier' => $verifier]);
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');

        return redirect()->away('https://oauth.yandex.ru/authorize?'.http_build_query([
            'response_type' => 'code',
            'client_id' => config('services.yandex_disk.client_id'),
            'redirect_uri' => config('services.yandex_disk.redirect_uri'),
            'scope' => 'cloud_api:disk.app_folder',
            'state' => $state,
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
        ]));
    }

    public function callback(Request $request): RedirectResponse
    {
        $oauth = $request->session()->pull('yandex_oauth');
        $state = $request->query('state');
        $code = $request->query('code');
        if (! is_array($oauth) || ! is_string($state) || ! hash_equals($oauth['state'], $state) || ! is_string($code) || strlen($code) > 1024) {
            return redirect()->route('settings', ['yandex' => 'error']);
        }

        try {
            $response = Http::timeout(15)->asForm()->post('https://oauth.yandex.ru/token', [
                'grant_type' => 'authorization_code',
                'code' => $code,
                'client_id' => config('services.yandex_disk.client_id'),
                'code_verifier' => $oauth['verifier'],
            ]);
            $token = $response->json('access_token');
            $expires = $response->json('expires_in');
            if (! $response->successful() || ! is_string($token) || $token === '' || ! is_numeric($expires) || (int) $expires < 60) {
                return redirect()->route('settings', ['yandex' => 'error']);
            }

            $minutes = min((int) floor((int) $expires / 60), 525600);

            return redirect()->route('settings', ['yandex' => 'connected'])->withCookie(cookie(self::COOKIE, $token, $minutes, '/', null, true, true, false, 'lax'));
        } catch (ConnectionException) {
            return redirect()->route('settings', ['yandex' => 'error']);
        }
    }

    public function status(Request $request): JsonResponse
    {
        return response()->json(['connected' => $this->token($request) !== null])->header('Cache-Control', 'no-store');
    }

    public function disconnect(): JsonResponse
    {
        return response()->json(['connected' => false])->withCookie(Cookie::forget(self::COOKIE, '/'))->header('Cache-Control', 'no-store');
    }

    public function read(Request $request): JsonResponse
    {
        $token = $this->token($request);
        if (! $token) {
            return response()->json(['message' => 'Подключите Яндекс Диск.'], 401);
        }

        try {
            $histories = [];
            $preferences = [];
            $offset = 0;
            do {
                $listing = Http::timeout(20)->withToken($token, 'OAuth')->get(self::API, ['path' => 'app:/', 'limit' => 100, 'offset' => $offset]);
                if (! $listing->successful()) {
                    return $this->diskError($listing->status(), 'чтение папки');
                }
                $items = $listing->json('_embedded.items');
                if (! is_array($items)) {
                    return $this->diskError(502, 'ответ со списком файлов');
                }
                foreach ($items as $item) {
                    $name = $item['name'] ?? '';
                    if (! is_string($name) || ($item['type'] ?? null) !== 'file') {
                        continue;
                    }
                    $isHistory = (bool) preg_match('/^history-[a-f0-9-]{36}\.json$/D', $name);
                    $isPreferences = (bool) preg_match('/^preferences-[a-f0-9-]{36}\.json$/D', $name);
                    if (! $isHistory && ! $isPreferences) {
                        continue;
                    }
                    $link = Http::timeout(20)->withToken($token, 'OAuth')->get(self::API.'/download', ['path' => 'app:/'.$name]);
                    $url = $link->json('href');
                    if (! $link->successful() || ! $this->isYandexUrl($url)) {
                        return $this->diskError($link->status(), 'получение ссылки на файл');
                    }
                    $file = $this->download($url);
                    $limit = $isPreferences ? 2000000 : 15000000;
                    if (! $file->successful() || strlen($file->body()) > $limit) {
                        return $this->diskError($file->status(), 'скачивание файла');
                    }
                    if ($isHistory) {
                        $histories[] = $file->body();
                    } else {
                        $preferences[] = $file->body();
                    }
                }
                $offset += count($items);
                $total = $listing->json('_embedded.total');
                if (! is_int($total) || $total > 1000) {
                    return $this->diskError(502, 'ответ со списком файлов');
                }
            } while (count($items) > 0 && $offset < $total);

            return response()->json(['histories' => $histories, 'preferences' => $preferences])->header('Cache-Control', 'no-store');
        } catch (ConnectionException) {
            return $this->diskError();
        }
    }

    public function write(Request $request): JsonResponse
    {
        $token = $this->token($request);
        if (! $token) {
            return response()->json(['message' => 'Подключите Яндекс Диск.'], 401);
        }
        $data = $request->validate([
            'device' => ['required', 'uuid'],
            'history' => ['required_without:preferences', 'nullable', 'string', 'max:15000000'],
            'preferences' => ['required_without:history', 'nullable', 'string', 'max:2000000'],
        ]);
        if (isset($data['history'])) {
            $decoded = json_decode($data['history'], true);
            if (! is_array($decoded) || ($decoded['format'] ?? null) !== 'silver-palace-history' || ($decoded['version'] ?? null) !== 1 || ! is_array($decoded['entries'] ?? null) || count($decoded['entries']) > 100000) {
                return response()->json(['message' => 'Некорректная история.'], 422);
            }
        }
        if (isset($data['preferences']) && ! $this->validPreferences($data['preferences'])) {
            return response()->json(['message' => 'Некорректные настройки.'], 422);
        }

        $files = [];
        if (isset($data['history'])) {
            $files['history-'.strtolower($data['device']).'.json'] = $data['history'];
        }
        if (isset($data['preferences'])) {
            $files['preferences-'.strtolower($data['device']).'.json'] = $data['preferences'];
        }

        try {
            foreach ($files as $name => $body) {
                $link = Http::timeout(20)->withToken($token, 'OAuth')->get(self::API.'/upload', [
                    'path' => 'app:/'.$name,
                    'overwrite' => 'true',
                ]);
                $url = $link->json('href');
                if (! $link->successful() || ! $this->isYandexUrl($url)) {
                    return $this->diskError($link->status(), 'получение ссылки для сохранения');
                }
                $uploaded = Http::timeout(30)->withoutRedirecting()->withBody($body, 'application/json')->put($url);
                if (! $uploaded->successful()) {
                    return $this->diskError($uploaded->status(), 'сохранение файла');
                }
            }

            return response()->json(['saved' => true])->header('Cache-Control', 'no-store');
        } catch (ConnectionException) {
            return $this->diskError();
        }
    }

    private function validPreferences(string $raw): bool
    {
        $decoded = json_decode($raw, true);
        if (! is_array($decoded) || ($decoded['format'] ?? null) !== 'silver-palace-preferences' || ($decoded['version'] ?? null) !== 1 || ! is_array($decoded['data'] ?? null)) {
            return false;
        }
        $data = $decoded['data'];
        foreach (['collection', 'planner'] as $key) {
            $value = $data[$key] ?? null;
            if ($value === null) {
                continue;
            }
            if (! is_array($value) || ! is_string($value['format'] ?? null) || ($value['version'] ?? null) !== 1) {
                return false;
            }
        }
        $mapFound = $data['mapFound'] ?? [];
        if (! is_array($mapFound) || ! array_is_list($mapFound) || count($mapFound) > 5000) {
            return false;
        }
        foreach ($mapFound as $marker) {
            if (! is_string($marker) || $marker === '' || strlen($marker) > 100) {
                return false;
            }
        }
        $mapChanges = $data['mapChanges'] ?? null;
        if ($mapChanges !== null) {
            if (! is_array($mapChanges) || count($mapChanges) > 10000) {
                return false;
            }
            foreach ($mapChanges as $id => $change) {
                $id = (string) $id;
                if ($id === '' || strlen($id) > 100) {
                    return false;
                }
                if (! is_array($change) || ! is_bool($change['found'] ?? null)) {
                    return false;
                }
                $at = $change['at'] ?? null;
                if ((! is_int($at) && ! is_float($at)) || ! is_finite((float) $at) || $at < 0 || $at > 9007199254740991) {
                    return false;
                }
            }
        }

        return true;
    }

    private function token(Request $request): ?string
    {
        $token = $request->cookie(self::COOKIE);

        return is_string($token) && $token !== '' && strlen($token) < 4096 ? $token : null;
    }

    private function download(string $url): Response
    {
        for ($redirects = 0; $redirects < 5; $redirects++) {
            $response = Http::timeout(30)->withoutRedirecting()->get($url);
            if (! in_array($response->status(), [301, 302, 303, 307, 308], true)) {
                return $response;
            }
            $url = $response->header('Location');
            if (! $this->isYandexUrl($url)) {
                return $response;
            }
        }

        return $response;
    }

    private function isYandexUrl(mixed $url): bool
    {
        if (! is_string($url)) {
            return false;
        }
        $parts = parse_url($url);
        if (! is_array($parts)) {
            return false;
        }
        $host = strtolower($parts['host'] ?? '');

        // Disk API returns presigned HTTPS URLs with an explicit default port (:443).
        return ($parts['scheme'] ?? '') === 'https' && ! isset($parts['user']) && ! isset($parts['pass']) && ($parts['port'] ?? 443) === 443 && (str_ends_with($host, '.yandex.net') || str_ends_with($host, '.yandex.ru') || str_ends_with($host, '.yandex.com'));
    }

    private function diskError(int $status = 502, string $stage = ''): JsonResponse
    {
        $message = $status === 401
            ? 'Подключите Яндекс Диск снова.'
            : 'Не удалось синхронизировать историю с Яндекс Диском'.($stage !== '' ? " ({$stage}, HTTP {$status})" : '').'.';

        return response()->json(['message' => $message], $status === 401 ? 401 : 502)->header('Cache-Control', 'no-store');
    }
}

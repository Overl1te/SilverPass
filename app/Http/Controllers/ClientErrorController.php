<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class ClientErrorController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $data = $request->validate([
            'kind' => ['nullable', 'string', 'in:error,unhandledrejection,resource'],
            'message' => ['required', 'string', 'max:500'],
            'source' => ['nullable', 'string', 'max:500'],
            'line' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'column' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'stack' => ['nullable', 'string', 'max:4000'],
            'url' => ['nullable', 'string', 'max:1000'],
        ]);

        $url = $this->sanitize($data['url'] ?? null, 1000);
        $url = preg_replace('/[?#].*$/', '', $url) ?? '';

        Log::warning('client_error', [
            'kind' => $data['kind'] ?? 'error',
            'message' => $this->sanitize($data['message'], 500),
            'source' => $this->sanitize($data['source'] ?? null, 500),
            'line' => isset($data['line']) ? (int) $data['line'] : null,
            'column' => isset($data['column']) ? (int) $data['column'] : null,
            'url' => $url,
            'stack' => $this->sanitize($data['stack'] ?? null, 4000),
            'ip' => $request->ip(),
            'user_agent' => $this->sanitize($request->userAgent(), 300),
        ]);

        return response()->noContent();
    }

    private function sanitize(?string $value, int $limit): string
    {
        if ($value === null) {
            return '';
        }
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', '', $value);

        return mb_substr(trim($clean ?? $value), 0, $limit);
    }
}

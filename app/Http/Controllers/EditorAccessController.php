<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class EditorAccessController extends Controller
{
    public function tokens()
    {
        return response()->json(DB::table('editor_tokens')->select('id', 'name', 'scopes', 'expires_at', 'revoked_at', 'created_at')->orderByDesc('id')->get());
    }

    public function issue(Request $request)
    {
        if (! app()->environment('testing') && ! $request->isSecure()) {
            abort(403, 'HTTPS required.');
        }
        $data = $request->validate(['name' => ['required', 'string', 'max:100'], 'expires_at' => ['required', 'date', 'after:now', 'before_or_equal:+1 year'], 'scopes' => ['sometimes', 'array', 'min:1'], 'scopes.*' => ['distinct', Rule::in(['read', 'write', 'media', 'publish', 'delete'])]]);
        $raw = Str::random(64);
        $id = DB::table('editor_tokens')->insertGetId(['name' => $data['name'], 'token_hash' => hash('sha256', $raw), 'scopes' => json_encode($data['scopes'] ?? ['read', 'write', 'media'], JSON_THROW_ON_ERROR), 'expires_at' => $data['expires_at'], 'created_at' => now(), 'updated_at' => now()]);
        DB::table('editor_audit')->insert(['action' => 'issue', 'resource' => 'token', 'resource_id' => $id, 'created_at' => now()]);

        return response()->json(['id' => $id, 'token' => $raw], 201)->header('Cache-Control', 'no-store');
    }

    public function revoke(int $id)
    {
        abort_unless(DB::table('editor_tokens')->where('id', $id)->exists(), 404);
        DB::table('editor_tokens')->where('id', $id)->update(['revoked_at' => now(), 'updated_at' => now()]);
        DB::table('editor_audit')->insert(['action' => 'revoke', 'resource' => 'token', 'resource_id' => $id, 'created_at' => now()]);

        return response()->json(['ok' => true]);
    }

    public function login(Request $request)
    {
        if (! app()->environment('testing') && ! $request->isSecure()) {
            abort(403, 'HTTPS required.');
        }
        $data = $request->validate(['token' => ['required', 'string', 'max:256']]);
        $token = DB::table('editor_tokens')->where('token_hash', hash('sha256', $data['token']))->whereNull('revoked_at')->where('expires_at', '>', now())->first();
        if (! $token) {
            return response()->json(['message' => 'Неверный или отозванный токен.'], 401)->header('Cache-Control', 'no-store');
        }
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        $request->session()->put('editor_token_id', $token->id);

        return response()->json(['ok' => true, 'csrf' => $request->session()->token()])->header('Cache-Control', 'no-store');
    }

    public function logout(Request $request)
    {
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['ok' => true]);
    }
}

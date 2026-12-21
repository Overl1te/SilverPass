<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateEditor
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! app()->environment('testing') && ! $request->isSecure()) {
            abort(403, 'HTTPS required.');
        }
        $raw = $request->bearerToken();
        $query = DB::table('editor_tokens')->whereNull('revoked_at')->where('expires_at', '>', now());
        if ($raw !== null) {
            $token = $query->where('token_hash', hash('sha256', $raw))->first();
        } elseif ($request->hasSession()) {
            $token = $query->where('id', $request->session()->get('editor_token_id', 0))->first();
        } else {
            $token = null;
        }
        if (! $token) {
            abort(401);
        }
        $request->attributes->set('editor', $token);

        $response = $next($request);
        $response->headers->set('Cache-Control', 'no-store');

        return $response;
    }
}

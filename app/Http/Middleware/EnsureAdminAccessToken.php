<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminAccessToken
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $expected = config('services.admin.access_token');
        $provided = $request->header('X-Admin-Token');

        abort_unless(is_string($expected) && $expected !== '' && is_string($provided) && hash_equals($expected, $provided), 404);

        return $next($request)->header('Cache-Control', 'no-store, private');
    }
}

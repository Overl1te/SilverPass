<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecureAdminTransport
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (($request->is('admin') || $request->is('admin/*')) && ! $request->isSecure()) {
            abort_unless(in_array($request->server('REMOTE_ADDR'), ['127.0.0.1', '::1'], true), 404);
        }

        return $next($request);
    }
}

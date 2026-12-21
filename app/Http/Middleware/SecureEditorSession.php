<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecureEditorSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $isEditor = $request->is('editor') || $request->is('editor/*');
        if (! $isEditor) {
            return $next($request);
        }
        $originalConfig = config('session');
        $session = app('session')->driver();
        $originalName = $session->getName();
        if ($isEditor) {
            if (! app()->environment('testing') && ! $request->isSecure()) {
                abort(403, 'HTTPS required.');
            }
            config(['session.cookie' => 'editor-session', 'session.secure' => true, 'session.http_only' => true, 'session.same_site' => 'strict']);
            $session->setName('editor-session');
        }
        try {
            $response = $next($request);
            if ($isEditor) {
                $response->headers->set('Cache-Control', 'no-store, private');
                $response->headers->set('Referrer-Policy', 'no-referrer');
            }

            return $response;
        } finally {
            if ($isEditor) {
                config(['session' => $originalConfig]);
                $session->setName($originalName);
            }
        }
    }
}

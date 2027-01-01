<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CanonicalPublicHost
{
    public function handle(Request $request, Closure $next): Response
    {
        // Canonicalize only public, read-only pages. Do not redirect authentication,
        // API writes or account-specific requests between hosts.
        if (in_array($request->method(), ['GET', 'HEAD'], true)
            && $request->getHost() === 'www.silverpass.site'
            && rtrim(config('app.public_url'), '/') === 'https://silverpass.site'
            && ($request->routeIs('home', 'tracker.import', 'characters.index', 'tier-list',
                'guides', 'promocodes', 'calculator', 'planner', 'map', 'timeline',
                'banner-schedule', 'catalog.*', 'achievements', 'quests', 'library.show', 'sitemap')
                || $request->is('characters'))) {
            return redirect()->away('https://silverpass.site'.$request->getRequestUri(), 301);
        }

        return $next($request);
    }
}

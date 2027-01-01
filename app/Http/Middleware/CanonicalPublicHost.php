<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CanonicalPublicHost
{
    public function handle(Request $request, Closure $next): Response
    {
        // Redirect stateless guide/sitemap URLs only. Tools such as the tracker,
        // map, planner and checklist hold origin-local user data; leave their
        // www versions accessible (with the existing apex canonical) until a
        // user-controlled migration is available.
        if (in_array($request->method(), ['GET', 'HEAD'], true)
            && $request->getHost() === 'www.silverpass.site'
            && rtrim(config('app.public_url'), '/') === 'https://silverpass.site'
            && ($request->routeIs('guides', 'sitemap')
                || ($request->routeIs('library.show') && $request->route('type') === 'guide'))) {
            return redirect()->away('https://silverpass.site'.$request->getRequestUri(), 301);
        }

        return $next($request);
    }
}

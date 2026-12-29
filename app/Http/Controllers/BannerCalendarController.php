<?php

namespace App\Http\Controllers;

use App\Http\BannerCalendar;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class BannerCalendarController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $phase = $request->query('phase');
        if ($phase !== null && (! is_string($phase) || ! in_array($phase, BannerCalendar::phases(), true))) {
            abort(404);
        }

        return response(BannerCalendar::build(is_string($phase) ? $phase : null), 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'inline; filename="silverpass-banners.ics"',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }
}

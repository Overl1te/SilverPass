<?php

namespace App\Http\Controllers;

use DateTimeImmutable;
use DOMDocument;
use DOMXPath;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

class TrackerBannersController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $schedule = Cache::remember('tracker.banner-schedule.current', 21600, function (): array {
            $previous = Cache::get('tracker.banner-schedule.history', []);
            try {
                $response = Http::connectTimeout(3)->timeout(6)->withoutRedirecting()->get('https://silverpalacearchive.com/banners');
                if (! $response->successful()) {
                    return $previous;
                }
                $document = new DOMDocument;
                if (! @$document->loadHTML('<?xml encoding="UTF-8">'.$response->body())) {
                    return $previous;
                }
                $xpath = new DOMXPath($document);
                $rows = $xpath->query('//table[.//th[contains(normalize-space(.), "Character banner")] and .//th[contains(normalize-space(.), "Motive banner")]]//tr[td]');
                $found = [];
                foreach ($rows as $row) {
                    $cells = $xpath->query('./td', $row);
                    if ($cells->length < 5 || ! preg_match('/([A-Z][a-z]{2})\s+(\d{1,2})(?:,\s*(\d{4}))?\s*[–-]\s*([A-Z][a-z]{2})\s+(\d{1,2}),\s*(\d{4})/u', $cells->item(0)->textContent, $dates)) {
                        continue;
                    }
                    $endYear = (int) $dates[6];
                    $startYear = $dates[3] !== '' ? (int) $dates[3] : $endYear;
                    $start = DateTimeImmutable::createFromFormat('!M j Y', $dates[1].' '.$dates[2].' '.$startYear);
                    $end = DateTimeImmutable::createFromFormat('!M j Y', $dates[4].' '.$dates[5].' '.$endYear);
                    if (! $start || ! $end) {
                        continue;
                    }
                    if ($dates[3] === '' && $start > $end) {
                        $start = $start->modify('-1 year');
                    }
                    if ($start >= $end || $end > $start->modify('+120 days')) {
                        continue;
                    }
                    foreach (['limited_character' => 2, 'limited_weapon' => 4] as $type => $column) {
                        $name = trim(preg_replace('/\s+/u', ' ', $cells->item($column)->textContent));
                        if ($name === '' || mb_strlen($name) > 150 || preg_match('/^(?:TBA|TBD|unknown|not named|—|-)/i', $name)) {
                            continue;
                        }
                        $entry = ['banner' => $type, 'name' => $name, 'start' => $start->format('Y-m-d'), 'end' => $end->format('Y-m-d')];
                        $found[$type.'|'.$entry['start'].'|'.$entry['end'].'|'.$name] = $entry;
                    }
                }
                if ($found === []) {
                    return $previous;
                }
                foreach ($previous as $entry) {
                    $overlaps = collect($found)->contains(fn (array $item): bool => $item['banner'] === $entry['banner'] && $item['start'] < $entry['end'] && $entry['start'] < $item['end']);
                    if (! $overlaps) {
                        $found[$entry['banner'].'|'.$entry['start'].'|'.$entry['end'].'|'.$entry['name']] = $entry;
                    }
                }
                $schedule = array_values($found);
                Cache::forever('tracker.banner-schedule.history', $schedule);

                return $schedule;
            } catch (Throwable) {
                return $previous;
            }
        });

        return response()->json(['banners' => $schedule]);
    }
}

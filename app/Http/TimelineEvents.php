<?php

namespace App\Http;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\File;

class TimelineEvents
{
    public static function all(): Collection
    {
        $banners = collect(File::json(base_path('docs/banners.json'))['data'])
            ->filter(fn (array $banner): bool => in_array($banner['type'], ['limited_character', 'limited_motive'], true))
            ->map(function (array $banner): array {
                $isMotive = $banner['type'] === 'limited_motive';

                return [
                    ...$banner,
                    'type' => $isMotive ? 'banner_motive' : 'banner',
                    'image' => $isMotive ? '/images/banners/limited-motive.webp' : '/images/banners/limited-character.webp',
                    'variant' => str_contains($banner['name'], 'Роза') || str_contains($banner['name'], 'Войны') ? 'red' : 'gold',
                ];
            })->values();

        return collect(File::json(base_path('docs/events.json'))['data'])
            ->concat($banners)
            ->filter(fn (array $event): bool => ! empty($event['start']))
            ->sortByDesc('start')
            ->values();
    }
}

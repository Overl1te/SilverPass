<?php

namespace App\Http;

use Illuminate\Support\Collection;

class TimelineEvents
{
    public static function all(): Collection
    {
        $schedule = BannerSource::all();
        $banners = collect(['phase-1', 'phase-2', 'future'])->flatMap(function (string $phase) use ($schedule): array {
            $character = $schedule[$phase.'-character'];
            $motive = $schedule[$phase.'-motive'];

            return collect(['banner' => $character, 'banner_motive' => $motive])
                ->map(fn (array $banner, string $type): array => [
                    'name' => $banner['name'],
                    'type' => $type,
                    'image' => $banner['image'],
                    'start' => $character['start'],
                    'end' => $character['end'] ?? ($phase === 'future' ? '2027-02-18' : null),
                    'server_time' => $phase !== 'future',
                    'variant' => $phase === 'phase-2' ? 'red' : 'gold',
                    'reward_summary' => $banner['subtitle'].' '.($banner['rarity'] ?? ''),
                    'description' => $banner['description'] ?? $banner['subtitle'].' — '.($type === 'banner' ? 'временный репертуар' : 'временный монолог').'.',
                    'status' => $phase === 'future' ? 'Даты по календарю версии; точные часы не объявлены' : 'Часы зависят от игрового сервера',
                    'source_url' => $phase === 'phase-1' ? 'https://silverpalace.elementagames.com/en-us/newsDetail?id=256' : 'https://silverpalace.elementagames.com/en-us/newsDetail?id=208',
                    'link' => route('banner-schedule', absolute: false),
                ])->values()->all();
        });

        return EventSource::all()
            ->concat($banners)
            ->filter(fn (array $event): bool => ! empty($event['start']))
            ->sortByDesc('start')
            ->values();
    }
}

<?php

namespace App\Http;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RelatedContent
{
    private const CHARACTER_GUIDES = [
        'skink' => 'scink-bild-gayd',
        'feys' => 'fey-bild-gayd',
        'susan' => 'syuzen-bild-gayd',
        'cordelia' => 'kordeliya-bild-gayd',
        'tinsley' => 'tinsli-bild-gayd',
        'morgane' => 'morgana-bild-gayd',
        'lorin' => 'lorin-bild-gayd',
        'gucia' => 'gucha-bild-gayd',
        'grimm' => 'grimm-bild-gayd',
        'firtho' => 'firto-bild-gayd',
        'captain-kaboom' => 'kapitan-kabum-bild-gayd',
        'bentham' => 'bentam-bild-gayd',
        'argos' => 'argos-bild-gayd',
        'alf' => 'alf-bild-gayd',
        'rex' => 'reks-bild-gayd',
        'gratia' => 'gratsiya-bild-gayd',
        'cynthia-ii' => 'sintiya-ii-bild-gayd',
        'red-rose' => 'alaya-roza-bild-gayd',
        'cinderella' => 'zolushka-bild-gayd',
        'detective' => 'detektiv-bild-gayd',
        'bunsen' => 'bunzen-bild-gayd',
    ];

    public static function guides(array $slugs): Collection
    {
        return self::entries('guide', $slugs);
    }

    private static function entries(string $type, array $slugs): Collection
    {
        if ($slugs === []) {
            return collect();
        }

        $entries = DB::table('content_entries as e')
            ->join('content_translations as t', 'e.id', '=', 't.content_entry_id')
            ->where('e.type', $type)->where('e.status', 'published')->where('t.locale', 'ru')
            ->whereIn('e.slug', $slugs)->select('e.type', 'e.slug', 't.title', 't.summary')->get()->keyBy('slug');

        return collect($slugs)->map(fn (string $slug) => $entries->get($slug))->filter()->values();
    }

    public static function forEntry(string $type, string $slug): Collection
    {
        $character = $type === 'character' ? $slug : array_search($slug, self::CHARACTER_GUIDES, true);
        $general = [
            'prokachka-personazhey-silver-palace',
            'snaryazhenie-silver-palace-motivy-insignii-ozareniya',
            'rezonans-stihii-silver-palace',
        ];
        if ($type === 'character') {
            $guide = self::CHARACTER_GUIDES[$character] ?? null;

            return self::guides($guide ? [$guide, ...$general] : $general);
        }
        if ($type !== 'guide') {
            return collect();
        }
        if ($character !== false) {
            return self::entries('character', [$character])->concat(self::guides($general));
        }

        $groups = [
            ['vse-kody-ot-seyfov-v-silver-palace', 'reputaciya-uroven-ugrozy-silver-palace', 'puls-goroda-silver-palace', 'alyy-gambit-silver-palace', 'doverie-i-podarki-silver-palace'],
            ['kak-aktivirovat-promokody', 'nagrady-izvineniya-silver-palace', 'besplatnye-personazhi-silver-palace', 'otkroveniya-garant-shansy-silver-palace'],
            ['myslennyi-eksperiment-silver-palace', 'otel-u-gilberta-silver-palace', 'ezhednevnye-zadaniya-zapas-sil-silver-palace', ...$general],
        ];
        foreach ($groups as $group) {
            if (in_array($slug, $group, true)) {
                return self::guides(array_values(array_diff($group, [$slug])))->take(4);
            }
        }

        return self::guides(array_values(array_diff($general, [$slug])))->take(3);
    }
}

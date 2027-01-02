<?php

namespace App\Http;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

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

    public static function motivesMentioned(string $body): Collection
    {
        return self::equipmentMentioned('motive', $body);
    }

    public static function agnisiasMentioned(string $body): Collection
    {
        return self::equipmentMentioned('agnisia', $body);
    }

    public static function insightsMentioned(string $body): Collection
    {
        return self::equipmentMentioned('insight', $body);
    }

    public static function catalystsMentioned(string $body): Collection
    {
        return self::equipmentMentioned('catalyst', $body);
    }

    private static function equipmentMentioned(string $type, string $body): Collection
    {
        if (trim($body) === '') {
            return collect();
        }

        // Existing Russian guides often retain the English item name in their builds.
        $normalized = ' '.Str::slug(str_replace(["'", '’'], '', $body), ' ').' ';
        $position = function (object $item) use ($body, $normalized, $type) {
            // Cinderella is also a character; require an explicit item table cell or quoted item name.
            if ($type === 'insight' && $item->slug === 'cinderella') {
                return preg_match('~(?:\|\s*\**(?:Золушка\s*\(Cinderella\)|Cinderella\s*\(Золушка\)|Cinderella)\**\s*\||озарение\s+«Золушка»)~iu', $body, $match, PREG_OFFSET_CAPTURE) ? $match[0][1] : false;
            }
            $russian = $item->title !== '' ? mb_stripos($body, $item->title) : false;
            if ($russian !== false) {
                return $russian;
            }
            $aliases = [$item->slug, ...match ($item->slug) {
                'city-grime-alliance' => ['slum alliance'],
                'the-hunter-and-the-hunted' => ['hunter and the hunted', 'hunter and hunted'],
                'the-pre-argent-light' => ['pre argent light'],
                'born-with-a-silver-spoon' => ['silver spoon'],
                default => [],
            }];
            foreach ($aliases as $alias) {
                $english = strpos($normalized, ' '.Str::slug($alias, ' ').' ');
                if ($english !== false) {
                    return $english;
                }
            }

            return false;
        };

        return DB::table('content_entries as e')
            ->join('content_translations as t', 'e.id', '=', 't.content_entry_id')
            ->where('e.type', $type)->where('e.status', 'published')->where('t.locale', 'ru')
            ->select('e.type', 'e.slug', 't.title', 't.summary')->get()
            ->filter(fn (object $item) => $position($item) !== false)
            ->sortBy(fn (object $item) => $position($item))
            ->take(8)->values();
    }

    public static function forAgnisia(object $entry): Collection
    {
        $parts = array_map('trim', explode(' · ', (string) $entry->summary));
        $source = end($parts);
        if (count($parts) < 3 || $source === '') {
            return collect();
        }

        return DB::table('content_entries as e')
            ->join('content_translations as t', 'e.id', '=', 't.content_entry_id')
            ->where('e.type', 'agnisia')->where('e.status', 'published')->where('t.locale', 'ru')
            ->where('e.slug', '!=', $entry->slug)
            ->where('t.summary', 'like', '% · '.$source)
            ->select('e.type', 'e.slug', 't.title', 't.summary')->orderBy('t.title')->get();
    }

    public static function forMotive(object $entry): Collection
    {
        $parts = array_map('trim', explode(' · ', (string) $entry->summary));
        $identity = $parts[1] ?? '';
        if (! in_array($identity, ['Герой', 'Страж', 'Отступник', 'Жертва', 'Спаситель', 'Свидетель'], true)) {
            return collect();
        }

        return DB::table('content_entries as e')
            ->join('content_translations as t', 'e.id', '=', 't.content_entry_id')
            ->where('e.type', 'motive')->where('e.status', 'published')->where('t.locale', 'ru')
            ->where('e.slug', '!=', $entry->slug)
            ->where('t.summary', 'like', '% · '.$identity.' · %')
            ->select('e.type', 'e.slug', 't.title', 't.summary')->get()
            ->sortBy(function (object $item) use ($parts): array {
                $other = array_map('trim', explode(' · ', (string) $item->summary));
                // Comparison candidates, not a ranking: group matching bonus first.
                return [($other[3] ?? null) === ($parts[3] ?? null) ? 0 : 1, (int) ($other[0] ?? 0), $item->title];
            })->take(4)->values();
    }

    public static function forEntry(string $type, string $slug, string $body = ''): Collection
    {
        $character = $type === 'character' ? $slug : array_search($slug, self::CHARACTER_GUIDES, true);
        $general = [
            'prokachka-personazhey-silver-palace',
            'snaryazhenie-silver-palace-motivy-insignii-ozareniya',
            'rezonans-stihii-silver-palace',
        ];
        // Character links in a reviewed build point to relevant teammates.
        preg_match_all('~/library/character/([a-z0-9-]+)(?=[^a-z0-9-]|$)~', $body, $matches);
        $partnerGuides = collect($matches[1] ?? [])->unique()->reject(fn ($partner) => $partner === $character)
            ->map(fn ($partner) => self::CHARACTER_GUIDES[$partner] ?? null)->filter()->take(3)->values()->all();
        if ($type === 'character') {
            $guide = self::CHARACTER_GUIDES[$character] ?? null;

            return self::guides($guide ? [$guide, ...$partnerGuides, ...$general] : $general);
        }
        if ($type !== 'guide') {
            return collect();
        }
        if ($character !== false) {
            return self::entries('character', [$character])->concat(self::guides([...$partnerGuides, ...$general]));
        }

        $groups = [
            ['rassledovaniya-i-doska-ulik-silver-palace', 'mezhdu-trapezami-silver-palace-vse-kontsovki', 'vdoh-vydoh-silver-palace-vse-kontsovki', 'iz-pod-livnya-silver-palace-prohozhdenie', 'stochnyy-prizrak-silver-palace-vse-uliki', 'vodostochnoe-chudo-silver-palace-vse-kontsovki'],
            ['kamennyy-put-silver-palace-vse-sunduki', 'progulka-sredi-oblakov-silver-palace-vse-sunduki', 'luch-sveta-vo-tme-silver-palace-golovolomki', 'zhivotvoryashchie-iskry-silver-palace-vse-sunduki', 'ozhivshee-proshloe-silver-palace-statui-sunduki', 'ostorozhnyy-shag-silver-palace-vse-sunduki'],
            ['gayd-dlya-novichkov-silver-palace-pervye-dni', 'besplatnye-personazhi-silver-palace', 'prokachka-personazhey-silver-palace', 'ezhednevnye-zadaniya-zapas-sil-silver-palace', 'otkroveniya-garant-shansy-silver-palace'],
            ['boevaya-sistema-silver-palace-parirovanie-uklonenie-oglushenie', 'rezonans-stihii-silver-palace', 'snaryazhenie-silver-palace-motivy-insignii-ozareniya', 'prokachka-personazhey-silver-palace'],
            ['kraft-sozdanie-preobrazovanie-razbor-predmetov-silver-palace', 'prokachka-personazhey-silver-palace', 'ezhednevnye-zadaniya-zapas-sil-silver-palace', 'snaryazhenie-silver-palace-motivy-insignii-ozareniya'],
            ['issledovanie-goroda-silver-palace-vse-kvartaly-sunduki-posylki', 'golovolomki-silver-palace-vse-vidy-i-resheniya', 'vse-kody-ot-seyfov-v-silver-palace', 'rassledovaniya-i-doska-ulik-silver-palace', 'reputaciya-uroven-ugrozy-silver-palace', 'kamennyy-put-silver-palace-vse-sunduki'],
            ['pegasy-i-verhovaya-ezda-silver-palace', 'korolevskiy-turnir-po-konnomu-sportu-silver-palace', 'issledovanie-goroda-silver-palace-vse-kvartaly-sunduki-posylki', 'puls-goroda-silver-palace'],
            ['chastnaya-nedvizhimost-doma-mebel-dvoretskie-silver-palace', 'puls-goroda-silver-palace', 'kofeynya-silver-palace-recepty-i-nagrady', 'alyy-gambit-silver-palace', 'doverie-i-podarki-silver-palace'],
            ['kak-aktivirovat-promokody', 'nagrady-izvineniya-silver-palace', 'besplatnye-personazhi-silver-palace', 'otkroveniya-garant-shansy-silver-palace'],
            ['myslennyi-eksperiment-silver-palace', 'otel-u-gilberta-silver-palace', 'reputaciya-uroven-ugrozy-silver-palace', 'ezhednevnye-zadaniya-zapas-sil-silver-palace', 'boevaya-sistema-silver-palace-parirovanie-uklonenie-oglushenie'],
        ];
        $matches = collect($groups)->filter(fn ($group) => in_array($slug, $group, true))
            ->flatten()->unique()->reject(fn ($item) => $item === $slug)->values()->all();
        if ($matches !== []) {
            return self::guides($matches)->take(6);
        }

        return self::guides(array_values(array_diff($general, [$slug])))->take(3);
    }
}

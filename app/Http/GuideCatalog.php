<?php

namespace App\Http;

/**
 * A single primary topic for each guide. Known editorial articles have stable
 * slug assignments; new ones fall back to title/slug rules and then "other".
 */
final class GuideCatalog
{
    public const CATEGORIES = [
        'characters' => 'Персонажи и билды',
        'quests' => 'Задания и расследования',
        'exploration' => 'Исследование и головоломки',
        'bosses' => 'Боссы и испытания',
        'progression' => 'Прокачка и снаряжение',
        'revelations' => 'Откровения и награды',
        'mechanics' => 'Боевая система и основы',
        'activities' => 'Город и активности',
        'other' => 'Другие гайды',
    ];

    private const GUIDE_TOPICS = [
        'quests' => [
            'rassledovaniya-i-doska-ulik-silver-palace',
            'tayna-voskresheniya-silver-palace-vse-kontsovki',
            'prohozhdenie-silver-palace-vse-akty-i-zadaniya',
            'durnoy-primer-silver-palace-prohozhdenie',
            'smert-hudozhnika-silver-palace-vse-uliki',
            'smert-pisatelya-silver-palace-vse-uliki',
            'gde-zhe-babakh-silver-palace-prohozhdenie',
        ],
        'exploration' => [
            'issledovanie-goroda-silver-palace-vse-kvartaly-sunduki-posylki',
            'golovolomki-silver-palace-vse-vidy-i-resheniya',
            'vse-kody-ot-seyfov-v-silver-palace',
            'pegasy-i-verhovaya-ezda-silver-palace',
        ],
        'bosses' => [
            'bossy-silver-palace-gde-nayti-nagrady',
            'zolushka-boss-silver-palace-kak-pobedit',
            'zhizn-i-smert-silver-palace-vita-et-mors',
            'groznye-protivniki-silver-palace-vse-12',
            'otel-u-gilberta-silver-palace',
            'myslennyi-eksperiment-silver-palace',
        ],
        'progression' => [
            'reputaciya-uroven-ugrozy-silver-palace',
            'prokachka-personazhey-silver-palace',
            'kraft-sozdanie-preobrazovanie-razbor-predmetov-silver-palace',
            'snaryazhenie-silver-palace-motivy-insignii-ozareniya',
        ],
        'revelations' => [
            'otkroveniya-garant-shansy-silver-palace',
            'kak-aktivirovat-promokody',
            'besplatnye-personazhi-silver-palace',
            'nagrady-izvineniya-silver-palace',
        ],
        'mechanics' => [
            'gayd-dlya-novichkov-silver-palace-pervye-dni',
            'boevaya-sistema-silver-palace-parirovanie-uklonenie-oglushenie',
            'rezonans-stihii-silver-palace',
        ],
        'activities' => [
            'ezhednevnye-zadaniya-zapas-sil-silver-palace',
            'chastnaya-nedvizhimost-doma-mebel-dvoretskie-silver-palace',
            'korolevskiy-turnir-po-konnomu-sportu-silver-palace',
            'doverie-i-podarki-silver-palace',
            'kofeynya-silver-palace-recepty-i-nagrady',
            'puls-goroda-silver-palace',
            'alyy-gambit-silver-palace',
        ],
    ];

    public static function category(string $slug, string $title): string
    {
        foreach (self::GUIDE_TOPICS as $category => $slugs) {
            if (in_array($slug, $slugs, true)) {
                return $category;
            }
        }

        if (str_ends_with($slug, '-bild-gayd') || preg_match('/билд|лучш[а-яё]+ отряд/ui', $title)) {
            return 'characters';
        }
        if (preg_match('/босс|грозн[а-яё]+ противни|мысленный эксперимент|умственный прорыв/ui', $title) || preg_match('/(?:^|-)boss(?:y|-|$)/', $slug)) {
            return 'bosses';
        }
        if (preg_match('/промокод|откровени|гарант|баннер|бесплатн[а-яё]+ персонаж/ui', $title)) {
            return 'revelations';
        }
        if (preg_match('/головолом|загадк|сейф|сундук|посылк|исследовани[ея] города/ui', $title)) {
            return 'exploration';
        }
        if (preg_match('/прохождение|как пройти|задани|расследовани|улика|улики|концовк|дело о/ui', $title) || preg_match('/(?:^|-)(?:prohozhdenie|uliki|kontsovki)(?:-|$)/', $slug)) {
            return 'quests';
        }
        if (preg_match('/прокачк|снаряжени|крафт|репутаци|инсигни|озарени|материал[а-яё]* (?:для|прокачки|повышения)|мотив[а-яё]*/ui', $title)) {
            return 'progression';
        }
        if (preg_match('/кофейн|недвижимост|дворецк|турнир|гамбит|доверие|подар[а-яё]+|пульс города/ui', $title)) {
            return 'activities';
        }
        if (preg_match('/новичк|боев[а-яё]+ систем|парировани|резонанс|стихии|уклонени/ui', $title)) {
            return 'mechanics';
        }

        return 'other';
    }

    /** Alternate common search terms for the concepts covered in a guide. */
    public static function keywords(string $slug): string
    {
        return match ($slug) {
            'otkroveniya-garant-shansy-silver-palace' => 'крутки молитвы гача pity',
            'vse-kody-ot-seyfov-v-silver-palace' => 'пароли сейфов комбинации',
            'kak-aktivirovat-promokody' => 'промокод ввод активация redeem code',
            'golovolomki-silver-palace-vse-vidy-i-resheniya' => 'пазлы загадки',
            'snaryazhenie-silver-palace-motivy-insignii-ozareniya' => 'экипировка',
            'gayd-dlya-novichkov-silver-palace-pervye-dni' => 'начало игры старт',
            default => '',
        };
    }
}

<?php

namespace App\Http;

use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Support\Collection;

class StructuredData
{
    public static function forPage(string $route, string $title, string $description, string $url, ?Collection $entries = null, ?Collection $placements = null, ?object $entry = null, ?Collection $timelineEvents = null): array
    {
        $siteUrl = rtrim(config('app.public_url'), '/').'/';
        $site = ['@type' => 'WebSite', 'name' => 'SilverPass', 'url' => $siteUrl];
        $collectionRoutes = ['characters.index', 'tier-list', 'guides', 'promocodes', 'timeline', 'banner-schedule', 'catalog.motives', 'catalog.agnisias', 'catalog.insights', 'catalog.catalysts', 'catalog.gifts', 'catalog.materials', 'catalog.enemies'];
        $data = [
            '@context' => 'https://schema.org',
            '@type' => $route === 'home' ? 'WebSite' : (in_array($route, $collectionRoutes, true) ? 'CollectionPage' : 'WebPage'),
            'name' => $route === 'home' ? 'SilverPass' : $title,
            'description' => $description,
            'url' => $url,
            'inLanguage' => 'ru',
        ];

        if ($route !== 'home') {
            $data['isPartOf'] = $site;
        }

        if (in_array($route, ['home', 'calculator', 'planner', 'map', 'achievements', 'quests'], true)) {
            $names = ['home' => 'Трекер круток Silver Palace', 'calculator' => 'Калькулятор круток', 'planner' => 'Планировщик материалов Silver Palace', 'map' => 'Интерактивная карта Сильвернии', 'achievements' => 'Чек-лист достижений Silver Palace', 'quests' => 'Чек-лист заданий Silver Palace'];
            $data['mainEntity'] = ['@type' => 'WebApplication', 'name' => $names[$route], 'description' => $description, 'url' => $url, 'inLanguage' => 'ru'];
            if ($route === 'home') {
                $data['mainEntity']['featureList'] = ['Импорт истории Revelation', 'Статистика круток'];
            } elseif ($route === 'planner') {
                $data['mainEntity']['featureList'] = ['Повышение потенциала', 'Уровни навыков и методов', 'Общие материалы и унции', 'Сохранение плана в браузере'];
            } elseif ($route === 'map') {
                $data['mainEntity']['alternateName'] = 'Интерактивная карта Silver Palace';
                $data['mainEntity']['featureList'] = ['Сундуки и сейфы', 'Материалы и находки', 'Уровни канализации', 'Фильтры меток и прогресс исследования'];
                $data['mainEntity']['image'] = $siteUrl.'images/map/overview.webp';
            }
        } elseif (in_array($route, ['characters.index', 'guides', 'promocodes', 'catalog.motives', 'catalog.agnisias', 'catalog.insights', 'catalog.catalysts', 'catalog.gifts', 'catalog.materials', 'catalog.enemies'], true) && $entries !== null && $entries->isNotEmpty()) {
            $type = match ($route) {
                'characters.index' => 'character', 'guides' => 'guide',
                'catalog.motives' => 'motive', 'catalog.agnisias' => 'agnisia', 'catalog.insights' => 'insight', 'catalog.catalysts' => 'catalyst', 'catalog.gifts' => 'gift', 'catalog.materials' => 'material', 'catalog.enemies' => 'enemy',
                default => 'promo'
            };
            $items = $entries->map(function (object $item, int $index) use ($type, $siteUrl): array {
                $name = $type === 'character' ? (config('character_names')[$item->title] ?? $item->title) : $item->title;
                $entity = ['@type' => $type === 'character' ? 'Person' : ($type === 'guide' ? 'Article' : 'Thing'), 'name' => $name];
                if ($type !== 'promo') {
                    $entity['url'] = rtrim($siteUrl, '/').route('library.show', ['type' => $type, 'slug' => $item->slug], false);
                }
                if ($type === 'character' && ($profile = config('character_profiles.'.$item->slug))) {
                    $attributes = array_filter([$profile['element'] ?? null, $profile['role'] ?? null, isset($profile['rarity']) ? $profile['rarity'].' звёзд' : null]);
                    if ($attributes !== []) {
                        $entity['description'] = implode(' · ', $attributes);
                    }
                    $entity['image'] = $siteUrl.'images/characters/'.$item->slug.'.webp';
                }
                if (in_array($type, ['motive', 'agnisia', 'insight', 'catalyst', 'gift', 'material', 'enemy'], true) && ! empty($item->cover_image)) {
                    $entity['image'] = rtrim($siteUrl, '/').$item->cover_image;
                }
                if ($type !== 'character' && ! empty($item->summary)) {
                    $entity['description'] = $item->summary;
                }

                return ['@type' => 'ListItem', 'position' => $index + 1, 'item' => $entity];
            })->values()->all();
            $data['mainEntity'] = ['@type' => 'ItemList', 'numberOfItems' => count($items), 'itemListElement' => $items];
        } elseif ($route === 'timeline' && $timelineEvents !== null && $timelineEvents->isNotEmpty()) {
            $items = $timelineEvents->map(function (array $event, int $index): array {
                $item = ['@type' => 'CreativeWork', 'name' => $event['name'], 'temporalCoverage' => $event['start'].(! empty($event['end']) ? '/'.$event['end'] : '')];
                if (! empty($event['description'])) {
                    $item['description'] = $event['description'];
                }

                return ['@type' => 'ListItem', 'position' => $index + 1, 'item' => $item];
            })->values()->all();
            $data['mainEntity'] = ['@type' => 'ItemList', 'numberOfItems' => count($items), 'itemListElement' => $items];
        } elseif ($route === 'tier-list' && $placements !== null && $placements->isNotEmpty()) {
            $roles = ['dps' => 'Основной урон', 'breaker' => 'Пробитие', 'support' => 'Поддержка', 'survival' => 'Выживание'];
            $groups = [];
            foreach ($roles as $role => $label) {
                foreach (['S', 'A', 'B', 'C'] as $tier) {
                    $characters = $placements->where('role', $role)->where('tier', $tier)->map(function (object $character) use ($siteUrl): array {
                        $person = [
                            '@type' => 'Person',
                            'name' => config('character_names')[$character->title] ?? $character->title,
                            'url' => rtrim($siteUrl, '/').route('library.show', ['type' => 'character', 'slug' => $character->slug], false),
                        ];
                        if ($character->psychic_level) {
                            $person['description'] = 'P'.$character->psychic_level;
                        }

                        return $person;
                    })->values()->all();
                    if ($characters !== []) {
                        $groups[] = ['@type' => 'ItemList', 'name' => $label.' — '.$tier, 'itemListElement' => $characters];
                    }
                }
            }
            if ($groups !== []) {
                $data['mainEntity'] = ['@type' => 'ItemList', 'itemListElement' => $groups];
            }
        } elseif ($route === 'library.show' && $entry !== null) {
            $name = config('character_names')[$entry->title] ?? $entry->title;
            $parent = match ($entry->type) {
                'character' => ['Персонажи', 'characters.index'],
                'guide' => ['Гайды', 'guides'],
                'motive' => ['Мотивы', 'catalog.motives'],
                'agnisia' => ['Инсигнии', 'catalog.agnisias'],
                'insight' => ['Озарения', 'catalog.insights'],
                'catalyst' => ['Катализаторы', 'catalog.catalysts'],
                'gift' => ['Подарки', 'catalog.gifts'],
                'material' => ['Материалы', 'catalog.materials'],
                'enemy' => ['Враги и боссы', 'catalog.enemies'],
                default => null,
            };
            if ($parent !== null) {
                $data['breadcrumb'] = ['@type' => 'BreadcrumbList', 'itemListElement' => [
                    ['@type' => 'ListItem', 'position' => 1, 'name' => 'SilverPass', 'item' => $siteUrl],
                    ['@type' => 'ListItem', 'position' => 2, 'name' => $parent[0], 'item' => rtrim($siteUrl, '/').route($parent[1], [], false)],
                    ['@type' => 'ListItem', 'position' => 3, 'name' => $name, 'item' => $url],
                ]];
            }
            if ($entry->type === 'character') {
                $profile = config('character_profiles.'.$entry->slug);
                $details = $entry->character_details !== null ? json_decode($entry->character_details, true) : config('character_details.'.$entry->slug);
                $entity = ['@type' => 'Person', 'name' => $name];
                $bio = self::plainText($details['bio'] ?? '');
                if ($bio !== '') {
                    $entity['description'] = $bio;
                } elseif (! $profile && $entry->summary) {
                    $entity['description'] = $entry->summary;
                }
                if ($profile) {
                    $attributes = array_filter([$profile['element'] ?? null, $profile['role'] ?? null, isset($profile['rarity']) ? $profile['rarity'].' звёзд' : null]);
                    if ($attributes !== []) {
                        $entity['description'] = trim(($entity['description'] ?? '').' '.implode(' · ', $attributes));
                    }
                    $entity['image'] = $siteUrl.'images/characters/'.$entry->slug.'.webp';
                }
                $data['mainEntity'] = $entity;
            } elseif ($entry->type === 'guide') {
                $entity = ['@type' => 'Article', 'headline' => $name, 'description' => $description, 'inLanguage' => 'ru', 'mainEntityOfPage' => $url];
                $entity['publisher'] = ['@type' => 'Organization', 'name' => 'SilverPass', 'url' => $siteUrl];
                $entity['author'] = $entity['publisher'];
                if (! empty($entry->created_at)) {
                    $entity['dateCreated'] = (new DateTimeImmutable($entry->created_at, new DateTimeZone('UTC')))->format(DATE_ATOM);
                }
                if (! empty($entry->published_at)) {
                    $entity['datePublished'] = (new DateTimeImmutable($entry->published_at, new DateTimeZone('UTC')))->format(DATE_ATOM);
                }
                if ($modifiedAt = self::entryModifiedAt($entry)) {
                    $entity['dateModified'] = $modifiedAt;
                }
                $body = self::plainText($entry->body ?? '');
                if ($body !== '') {
                    $entity['articleBody'] = $body;
                }
                if ($entry->cover_image) {
                    $entity['image'] = rtrim($siteUrl, '/').$entry->cover_image;
                }
                $data['mainEntity'] = $entity;
            } elseif (in_array($entry->type, ['motive', 'agnisia', 'insight', 'catalyst', 'gift', 'material', 'enemy'], true)) {
                $entity = ['@type' => 'Thing', 'name' => $name, 'url' => $url, 'description' => $description];
                if (! empty($entry->cover_image)) {
                    $entity['image'] = rtrim($siteUrl, '/').$entry->cover_image;
                }
                $data['mainEntity'] = $entity;
            } elseif ($entry->type === 'promo') {
                $data['mainEntity'] = ['@type' => 'Thing', 'name' => $name, 'description' => $entry->summary ?: $description];
            }
        }

        return $data;
    }

    public static function entryModifiedAt(object $entry): ?string
    {
        $timestamps = array_filter([$entry->updated_at ?? null, $entry->translation_updated_at ?? null]);
        if ($timestamps === []) {
            return null;
        }

        return (new DateTimeImmutable(max($timestamps), new DateTimeZone('UTC')))->format(DATE_ATOM);
    }

    private static function plainText(string $body): string
    {
        return trim(html_entity_decode(strip_tags(ArticleRenderer::render($body, false)), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }
}

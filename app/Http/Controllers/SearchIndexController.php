<?php

namespace App\Http\Controllers;

use App\Http\TimelineEvents;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class SearchIndexController extends Controller
{
    private const TYPES = [
        'character' => 'Персонаж',
        'guide' => 'Гайд',
        'promo' => 'Промокод',
        'motive' => 'Мотив',
        'agnisia' => 'Инсигния',
        'insight' => 'Озарение',
        'catalyst' => 'Катализатор',
        'gift' => 'Подарок',
        'material' => 'Материал',
        'enemy' => 'Противник',
    ];

    public function __invoke(): JsonResponse
    {
        $index = Cache::remember('search.index.v6', 300, function (): array {
            $pages = [
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Трекер откровений', 'summary' => 'История круток, статистика, прогресс гаранта и синхронизация.', 'url' => route('home', [], false), 'keywords' => 'трекер крутки откровения история гарант статистика импорт'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Персонажи', 'summary' => 'Каталог героев Silver Palace: резонанс, роль, редкость и навыки.', 'url' => route('characters.index', [], false), 'keywords' => 'персонажи герои каталог база данных'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Враги и боссы', 'summary' => 'Противники, уровень, режимы боя, места фарма и награды.', 'url' => route('catalog.enemies', [], false), 'keywords' => 'враги противники боссы фарм уровни награды'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Материалы', 'summary' => 'Материалы прокачки, применение, источники и количество для персонажей.', 'url' => route('catalog.materials', [], false), 'keywords' => 'материалы фарм прокачка опыт методы потенциал валюта'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Подарки', 'summary' => 'Любимые подарки персонажей, доверие и способы получения.', 'url' => route('catalog.gifts', [], false), 'keywords' => 'подарки доверие любимый подарок персонаж'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Катализаторы', 'summary' => 'Эффекты, получение и рекомендации по катализаторам.', 'url' => route('catalog.catalysts', [], false), 'keywords' => 'катализатор реактор тактическая атака'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Тир-лист', 'summary' => 'Распределение персонажей по ролям и уровням.', 'url' => route('tier-list', [], false), 'keywords' => 'тир лист рейтинг мета'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Калькулятор и планировщик накоплений', 'summary' => 'Расчёт Reactor Crystals и планирование цели на баннер.', 'url' => route('calculator', [], false), 'keywords' => 'калькулятор планировщик кристаллы крутки накопления'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Моё досье', 'summary' => 'Личная коллекция, уровни персонажей, цели и сохранённый прогресс.', 'url' => route('dossier', [], false), 'keywords' => 'досье коллекция прогресс уровень персонажи'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Планировщик материалов', 'summary' => 'Материалы повышения потенциала и навыков, общие запасы и оставшиеся унции.', 'url' => route('planner', [], false), 'keywords' => 'планировщик материалов прорывы потенциал навыки методы унции калькулятор'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Интерактивная карта', 'summary' => 'Карта Сильвернии с метками, уровнями и прогрессом исследования.', 'url' => route('map', [], false), 'keywords' => 'карта сильверния метки сундуки исследование'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Лента событий', 'summary' => 'События и баннеры Silver Palace в хронологическом порядке.', 'url' => route('timeline', [], false), 'keywords' => 'лента события таймлайн хронология'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Расписание баннеров', 'summary' => 'Текущие и будущие баннеры персонажей и мотивов.', 'url' => route('banner-schedule', [], false), 'keywords' => 'баннеры расписание баннер персонажи мотивы'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Достижения', 'summary' => 'Условия, медали, кристаллы реактора и личные отметки.', 'url' => route('achievements', [], false), 'keywords' => 'достижения награды медали прогресс'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Задания', 'summary' => 'Журнальные задания, дела и награды.', 'url' => route('quests', [], false), 'keywords' => 'квесты задания прохождение прогресс'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Гайды', 'summary' => 'Руководства и полезные материалы по Silver Palace.', 'url' => route('guides', [], false), 'keywords' => 'гайды руководства советы'],
                ['type' => 'page', 'typeLabel' => 'Раздел', 'title' => 'Промокоды', 'summary' => 'Промокоды Silver Palace и награды за активацию.', 'url' => route('promocodes', [], false), 'keywords' => 'промокоды коды награды'],
            ];

            $entries = DB::table('content_entries')
                ->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
                ->where('content_entries.status', 'published')
                ->where('content_translations.locale', 'ru')
                ->whereIn('content_entries.type', array_keys(self::TYPES))
                ->whereNotIn('content_entries.slug', ['hugin', 'munin'])
                ->orderByDesc('content_entries.updated_at')
                ->select('content_entries.type', 'content_entries.slug', 'content_translations.title', 'content_translations.summary')
                ->get();

            $items = [];
            foreach ($entries as $entry) {
                if (! preg_match('/^[a-z]+$/', $entry->type) || ! preg_match('/^[a-z0-9-]+$/', $entry->slug)) {
                    continue;
                }
                $title = trim((string) $entry->title);
                if ($title === '') {
                    continue;
                }
                $items[] = [
                    'type' => $entry->type,
                    'typeLabel' => self::TYPES[$entry->type],
                    'title' => $title,
                    'summary' => mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags((string) $entry->summary))), 0, 180),
                    'url' => route('library.show', ['type' => $entry->type, 'slug' => $entry->slug], false),
                ];
            }

            $events = TimelineEvents::all()->take(60);
            foreach ($events as $event) {
                $name = trim((string) ($event['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $items[] = [
                    'type' => 'event',
                    'typeLabel' => 'Событие',
                    'title' => $name,
                    'summary' => mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags((string) ($event['description'] ?? '')))), 0, 180),
                    'url' => route('timeline', [], false),
                    'keywords' => trim(($event['start'] ?? '').' '.($event['status'] ?? '')),
                ];
            }

            return ['items' => array_merge($pages, $items)];
        });

        return response()->json($index)->header('Cache-Control', 'public, max-age=300');
    }
}

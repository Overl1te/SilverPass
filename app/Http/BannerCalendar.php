<?php

namespace App\Http;

use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Support\Collection;
use Throwable;

class BannerCalendar
{
    private const PHASES = [
        'phase-1' => ['phase-1-character', 'phase-1-motive'],
        'phase-2' => ['phase-2-character', 'phase-2-motive'],
        'future' => ['future-character', 'future-motive'],
    ];

    /**
     * @return list<string>
     */
    public static function phases(): array
    {
        return array_keys(self::PHASES);
    }

    public static function build(?string $phase = null, ?DateTimeImmutable $now = null): string
    {
        $banners = BannerSource::all();
        $now ??= new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $phaseIds = $phase === null ? array_keys(self::PHASES) : (isset(self::PHASES[$phase]) ? [$phase] : []);
        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//SilverPass//Banner Schedule//RU',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'X-WR-CALNAME:SilverPass — баннеры Silver Palace',
            'X-WR-CALDESC:Расписание баннеров Silver Palace с сайта SilverPass',
        ];
        foreach ($phaseIds as $phaseId) {
            $event = self::event($phaseId, self::PHASES[$phaseId], $banners, $now);
            if ($event !== null) {
                array_push($lines, ...$event);
            }
        }
        $lines[] = 'END:VCALENDAR';
        $folded = [];
        foreach ($lines as $line) {
            array_push($folded, ...self::fold($line));
        }

        return implode("\r\n", $folded)."\r\n";
    }

    /**
     * @param  list<string>  $bannerIds
     * @return list<string>|null
     */
    private static function event(string $phaseId, array $bannerIds, Collection $banners, DateTimeImmutable $now): ?array
    {
        $items = [];
        foreach ($bannerIds as $bannerId) {
            $item = $banners[$bannerId] ?? null;
            if (is_array($item)) {
                $items[] = $item;
            }
        }
        if ($items === []) {
            return null;
        }
        $primary = $items[0];
        $start = self::parseDate($primary['start'] ?? null);
        if (! $start) {
            return null;
        }
        $end = self::parseDate($primary['end'] ?? null);
        $phaseTitle = trim((string) ($primary['phase'] ?? 'Баннеры'));
        $primaryName = trim((string) ($primary['name'] ?? ''));
        $summary = $end
            ? sprintf('SilverPass: %s — %s', $phaseTitle, $primaryName)
            : sprintf('SilverPass: старт баннера — %s', $primaryName);

        $details = [];
        foreach ($items as $item) {
            $name = trim((string) ($item['name'] ?? ''));
            $subtitle = trim((string) ($item['subtitle'] ?? ''));
            $details[] = $subtitle !== '' ? sprintf('%s — %s', $name, $subtitle) : $name;
        }
        if (! empty($primary['period'])) {
            $details[] = 'Период: '.$primary['period'];
        }
        if (! empty($primary['update'])) {
            $details[] = 'Обновление: '.$primary['update'];
        }
        $details[] = 'Расписание: '.rtrim((string) config('app.public_url'), '/').'/banner-schedule';

        $event = [
            'BEGIN:VEVENT',
            'UID:'.$phaseId.'@silverpass.site',
            'DTSTAMP:'.$now->setTimezone(new DateTimeZone('UTC'))->format('Ymd\THis\Z'),
            'DTSTART;VALUE=DATE:'.$start->format('Ymd'),
            'DTEND;VALUE=DATE:'.($end ? $end->modify('+1 day')->format('Ymd') : $start->modify('+1 day')->format('Ymd')),
            'SUMMARY:'.self::escape($summary),
            'DESCRIPTION:'.self::escape(implode("\n", array_filter($details, fn (string $line): bool => $line !== ''))),
            'URL:'.rtrim((string) config('app.public_url'), '/').'/banner-schedule',
            'END:VEVENT',
        ];

        $folded = [];
        foreach ($event as $line) {
            array_push($folded, ...self::fold($line));
        }

        return $folded;
    }

    private static function parseDate(mixed $value): ?DateTimeImmutable
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }
        try {
            return new DateTimeImmutable($value);
        } catch (Throwable) {
            return null;
        }
    }

    private static function escape(string $value): string
    {
        $value = str_replace(["\r\n", "\r"], "\n", $value);
        $value = str_replace('\\', '\\\\', $value);
        $value = str_replace(["\n"], '\\n', $value);

        return str_replace([';', ','], ['\;', '\,'], $value);
    }

    /**
     * @return list<string>
     */
    private static function fold(string $line): array
    {
        $characters = preg_split('//u', $line, -1, PREG_SPLIT_NO_EMPTY);
        if ($characters === false) {
            $characters = str_split($line);
        }
        $lines = [];
        $current = '';
        $limit = 75;
        foreach ($characters as $character) {
            if (strlen($current) + strlen($character) > $limit) {
                $lines[] = $current;
                $current = ' '.$character;
                $limit = 75;
            } else {
                $current .= $character;
            }
        }
        $lines[] = $current;

        return $lines;
    }
}

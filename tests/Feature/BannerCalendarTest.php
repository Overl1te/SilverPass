<?php

namespace Tests\Feature;

use App\Http\BannerCalendar;
use DateTimeImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BannerCalendarTest extends TestCase
{
    use RefreshDatabase;

    public function test_calendar_feed_lists_phase_events_with_all_day_dates(): void
    {
        $response = $this->get('/banner-schedule/calendar.ics');
        $response->assertOk();
        $this->assertStringContainsString('text/calendar', (string) $response->headers->get('Content-Type'));
        $this->assertStringContainsString('silverpass-banners.ics', (string) $response->headers->get('Content-Disposition'));

        $body = $response->getContent();
        $this->assertStringStartsWith("BEGIN:VCALENDAR\r\n", $body);
        $this->assertStringEndsWith("END:VCALENDAR\r\n", $body);
        $this->assertStringContainsString("PRODID:-//SilverPass//Banner Schedule//RU\r\n", $body);
        $this->assertSame(3, substr_count($body, 'BEGIN:VEVENT'));
        $this->assertStringContainsString("UID:phase-1@silverpass.site\r\n", $body);
        $this->assertStringContainsString("UID:phase-2@silverpass.site\r\n", $body);
        $this->assertStringContainsString("UID:future@silverpass.site\r\n", $body);
        $this->assertStringContainsString("DTSTART;VALUE=DATE:20261214\r\n", $body);
        $this->assertStringContainsString("DTEND;VALUE=DATE:20270105\r\n", $body);
        $this->assertStringContainsString("DTSTART;VALUE=DATE:20270125\r\n", $body);
        $this->assertStringContainsString("DTEND;VALUE=DATE:20270126\r\n", $body);
        $this->assertStringContainsString("URL:https://silverpass.site/banner-schedule\r\n", $body);
    }

    public function test_calendar_can_be_filtered_by_phase_and_rejects_unknown_phases(): void
    {
        $filtered = $this->get('/banner-schedule/calendar.ics?phase=phase-2');
        $filtered->assertOk();
        $body = $filtered->getContent();
        $this->assertSame(1, substr_count($body, 'BEGIN:VEVENT'));
        $this->assertStringContainsString('UID:phase-2@silverpass.site', $body);
        $this->assertStringNotContainsString('UID:phase-1@silverpass.site', $body);

        $this->get('/banner-schedule/calendar.ics?phase=unknown')->assertNotFound();
    }

    public function test_schedule_page_links_to_calendar_feed(): void
    {
        $this->get('/banner-schedule')->assertOk()
            ->assertSee(route('banner-schedule.calendar'), false)
            ->assertSee('Скачать календарь баннеров (.ics)')
            ->assertSee('Добавить в календарь')
            ->assertSee(route('banner-schedule.calendar', ['phase' => 'phase-1']), false);
    }

    public function test_calendar_escapes_text_and_folds_long_lines(): void
    {
        $entry = DB::table('content_entries')->insertGetId(['type' => 'banner', 'slug' => 'schedule-phase-1-character', 'status' => 'published']);
        DB::table('content_translations')->insert([
            'content_entry_id' => $entry,
            'locale' => 'ru',
            'title' => 'Расписание',
            'body' => json_encode([
                'name' => 'Баннер, тест; A',
                'subtitle' => 'Подзаголовок с очень длинным описанием, которое обязательно нужно перенести по правилам календаря на несколько строк подряд',
                'start' => '2026-12-14T11:00:00+08:00',
                'end' => '2027-01-04T11:59:00+08:00',
                'period' => '14 декабря 2026 — 4 января 2027',
                'phase' => 'Первая половина',
                'update' => 'ОБНОВЛЕНИЕ 1.0',
            ], JSON_UNESCAPED_UNICODE),
        ]);

        $calendar = BannerCalendar::build('phase-1', new DateTimeImmutable('2026-12-29T13:00:00Z'));
        $this->assertStringContainsString('DTSTAMP:20261229T130000Z', $calendar);
        $this->assertStringContainsString('\\,', $calendar);
        $this->assertStringContainsString('\\;', $calendar);
        foreach (explode("\r\n", $calendar) as $line) {
            $this->assertLessThanOrEqual(75, strlen($line), 'Line exceeds RFC 5545 limit: '.$line);
        }
        $this->assertMatchesRegularExpression("/\r\n [^\r\n]+/", $calendar);
    }
}

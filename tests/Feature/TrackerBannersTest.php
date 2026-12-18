<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TrackerBannersTest extends TestCase
{
    public function test_schedule_fetches_both_featured_rewards_and_reuses_cache(): void
    {
        Cache::forget('tracker.banner-schedule.current');
        Cache::forget('tracker.banner-schedule.history');
        Http::preventStrayRequests();
        Http::fake(['https://silverpalacearchive.com/banners' => Http::response('<table><thead><tr><th>Dates</th><th>Character banner</th><th>Featured</th><th>Motive banner</th><th>Featured</th></tr></thead><tbody><tr><td>Dec 14 – Jan 4, 2027 Now</td><td>Banner</td><td>Cinderella</td><td>Motive</td><td>The Burning Stone Mystery</td></tr></tbody></table>')]);

        $this->getJson('/tracker/banner-schedule')->assertOk()
            ->assertJsonPath('banners.0.banner', 'limited_character')
            ->assertJsonPath('banners.0.name', 'Cinderella')
            ->assertJsonPath('banners.0.start', '2026-12-14')
            ->assertJsonPath('banners.0.end', '2027-01-04')
            ->assertJsonPath('banners.1.name', 'The Burning Stone Mystery');
        $this->getJson('/tracker/banner-schedule')->assertOk();
        Http::assertSentCount(1);
    }

    public function test_schedule_retains_verified_history_when_source_fails(): void
    {
        Cache::forget('tracker.banner-schedule.current');
        $history = [['banner' => 'limited_character', 'name' => 'Earlier', 'start' => '2026-12-01', 'end' => '2026-12-14']];
        Cache::forever('tracker.banner-schedule.history', $history);
        Http::preventStrayRequests();
        Http::fake(['https://silverpalacearchive.com/banners' => Http::response('', 503)]);

        $this->getJson('/tracker/banner-schedule')->assertOk()->assertJsonPath('banners.0.name', 'Earlier');
        Http::assertSentCount(1);
    }
}

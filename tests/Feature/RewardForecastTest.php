<?php

namespace Tests\Feature;

use Tests\TestCase;

class RewardForecastTest extends TestCase
{
    public function test_forecast_endpoint_exposes_only_public_reward_data(): void
    {
        $response = $this->getJson('/calculator/reward-data')->assertOk()
            ->assertJsonStructure(['map' => ['markers', 'kinds'], 'achievements' => [['id', 'crystals', 'unconfirmed']], 'quests' => [['id', 'crystals', 'unconfirmed']], 'event' => ['id', 'crystals', 'startsAt', 'expiresAt']]);

        $payload = $response->json();
        $this->assertGreaterThan(0, count($payload['map']['markers']));
        $this->assertSame(1745, array_sum(array_column(array_filter($payload['achievements'], fn ($row) => ! $row['unconfirmed']), 'crystals')));
        $this->assertSame(2510, array_sum(array_column(array_filter($payload['quests'], fn ($row) => ! $row['unconfirmed']), 'crystals')));
        $this->assertSame(120, $payload['event']['crystals']);
    }
}

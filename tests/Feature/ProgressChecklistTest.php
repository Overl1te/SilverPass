<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgressChecklistTest extends TestCase
{
    use RefreshDatabase;

    public function test_both_checklists_are_public_and_include_verified_counts(): void
    {
        $this->get('/achievements')->assertOk()->assertSee('<h1>Достижения</h1>', false)->assertSee('0 из 265')->assertSee('1745')->assertSee('data-secret="true"', false);
        $this->get('/quests')->assertOk()->assertSee('<h1>Задания</h1>', false)->assertSee('0 из 101')->assertSee('2510')->assertSee('Растерянный кролик и мистер Конь')->assertSee('Награда не подтверждена');
        $this->get('/sitemap.xml')->assertOk()->assertSee('/achievements')->assertSee('/quests');
        $this->getJson('/search-index.json')->assertOk()->assertJsonFragment(['title' => 'Достижения', 'url' => '/achievements'])->assertJsonFragment(['title' => 'Задания', 'url' => '/quests']);
    }
}

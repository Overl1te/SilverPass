<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MaterialPlannerTest extends TestCase
{
    use RefreshDatabase;

    public function test_planner_page_renders_interactive_root_explanations_and_structured_data(): void
    {
        $response = $this->get('/planner?source=test');

        $response->assertOk()
            ->assertSee('id="material-planner"', false)
            ->assertSee('Планировщик материалов')
            ->assertSee('1 894 500 унций')
            ->assertSee('335 750 за 12 дополнительных узлов методов')
            ->assertSee('Частые вопросы')
            ->assertSee('<details class="mp-faq-item"', false)
            ->assertSee('<summary>Сколько унций нужно, чтобы полностью прокачать персонажа?</summary>', false)
            ->assertSee('Двойных Серебряных пути')
            ->assertDontSee('noindex');

        $this->assertSame(1, preg_match('~<script type="application/ld\+json">(.*?)</script>~s', $response->getContent(), $matches));
        $data = json_decode($matches[1], true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('WebPage', $data['@type']);
        $this->assertSame('WebApplication', $data['mainEntity']['@type']);
        $this->assertSame('Планировщик материалов Silver Palace', $data['mainEntity']['name']);
        $this->assertContains('Повышение потенциала', $data['mainEntity']['featureList']);
    }

    public function test_planner_is_linked_from_navigation_search_and_sitemap(): void
    {
        $this->get('/')->assertOk()
            ->assertSee(route('planner'))
            ->assertSee('Планировщик');

        $this->getJson('/search-index.json')->assertOk()
            ->assertJsonFragment(['title' => 'Планировщик материалов', 'url' => route('planner', [], false)]);

        $this->get('/sitemap.xml')->assertOk()
            ->assertSee('<loc>https://silverpass.site/planner</loc>', false);
    }

    public function test_character_pages_link_to_the_planner_with_the_character_selected(): void
    {
        $cinderella = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'cinderella', 'status' => 'published']);
        $bunsen = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'bunsen', 'status' => 'published']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $cinderella, 'locale' => 'ru', 'title' => 'Cinderella', 'body' => null],
            ['content_entry_id' => $bunsen, 'locale' => 'ru', 'title' => 'Bunsen', 'body' => null],
        ]);

        $this->get('/library/character/cinderella')->assertOk()
            ->assertSee(route('planner', ['character' => 'cinderella']))
            ->assertSee('Планировщик материалов');

        $this->get('/library/character/bunsen')->assertOk()
            ->assertDontSee(route('planner', ['character' => 'bunsen']));
    }
}

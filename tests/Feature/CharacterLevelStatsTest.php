<?php

namespace Tests\Feature;

use App\Http\CharacterLevelStats;
use Database\Seeders\CharacterLevelStatsSeeder;
use Database\Seeders\ResearchCharactersSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CharacterLevelStatsTest extends TestCase
{
    use RefreshDatabase;

    public function test_migration_populates_exact_level_and_break_stats(): void
    {
        $this->assertDatabaseCount('character_stat_profiles', 22);
        $this->assertDatabaseCount('character_level_stats', 1806);
        $this->assertDatabaseHas('character_level_stats', ['character_slug' => 'hugin', 'level' => 20, 'after_potential_break' => false, 'health' => 1369, 'attack' => 116, 'defense' => 133]);
        $this->assertDatabaseHas('character_level_stats', ['character_slug' => 'hugin', 'level' => 20, 'after_potential_break' => true, 'health' => 1648, 'attack' => 147, 'defense' => 175]);
        $this->assertDatabaseHas('character_level_stats', ['character_slug' => 'cinderella', 'level' => 80, 'health' => 4830, 'attack' => 566, 'defense' => 811]);
        $this->assertDatabaseMissing('character_level_stats', ['character_slug' => 'bunsen']);
        $this->assertDatabaseHas('character_stat_profiles', ['slug' => 'red-rose', 'status' => 'pre-release']);

        $this->assertCount(86, CharacterLevelStats::forCharacter('detective')['rows']);
        $this->assertSame(CharacterLevelStats::forCharacter('hugin')['rows'], CharacterLevelStats::forCharacter('munin')['rows']);
    }

    public function test_reseeding_is_idempotent_and_preserves_editorial_content(): void
    {
        $id = DB::table('content_entries')->insertGetId(['type' => 'guide', 'slug' => 'preserved-editorial-test', 'status' => 'published']);
        DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Редакторская статья', 'body' => 'Оригинальный текст']);

        $this->seed(CharacterLevelStatsSeeder::class);
        $this->seed(CharacterLevelStatsSeeder::class);

        $this->assertDatabaseCount('character_level_stats', 1806);
        $this->assertDatabaseHas('content_translations', ['content_entry_id' => $id, 'body' => 'Оригинальный текст']);
    }

    public function test_character_page_reads_db_stats_and_does_not_show_fabricated_bunsen_values(): void
    {
        $this->seed();
        $this->seed(ResearchCharactersSeeder::class);
        DB::table('character_level_stats')->where('character_slug', 'hugin')->where('level', 10)->update(['health' => 9999]);

        $response = $this->get('/library/character/detective');
        $response->assertOk()->assertSee('id="character-stats-board"', false)->assertSee('9999');
        $data = CharacterLevelStats::forCharacter('detective');
        $this->assertSame(9999, array_values(array_filter($data['rows'], static fn (array $row): bool => $row[0] === 10))[0][2]);

        $this->get('/library/character/bunsen')->assertOk()->assertDontSee('id="character-stats-board"', false)->assertSee('Подтверждённые характеристики пока недоступны');
    }
}

<?php

namespace Tests\Feature;

use Database\Seeders\ResearchCharactersSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DetectiveCharacterTest extends TestCase
{
    use RefreshDatabase;

    public function test_fresh_catalog_contains_one_detective_and_old_link_redirects(): void
    {
        $this->seed(ResearchCharactersSeeder::class);

        $this->get('/characters/data')->assertOk()->assertSee('Детектив')->assertDontSee('Мунин');
        $this->get('/library/character/detective')->assertOk()->assertSee('Детектив')
            ->assertSee('href="https://silverpass.site/library/character/detective"', false)
            ->assertSee('images/characters/detective.webp');
        $this->get('/library/character/hugin')->assertStatus(301)->assertRedirect('/library/character/detective');
        $this->get('/library/character/munin')->assertStatus(301)->assertRedirect('/library/character/detective');
        $this->get('/database/characters')->assertOk()->assertSee('/library/character/detective');
        $this->get('/characters')->assertStatus(301)->assertRedirect('/database/characters');
        $this->get('/sitemap.xml')->assertOk()->assertSee('/library/character/detective')->assertDontSee('/library/character/hugin');
        $this->assertDatabaseHas('content_entries', ['type' => 'character', 'slug' => 'detective']);
        $this->assertDatabaseMissing('content_entries', ['type' => 'character', 'slug' => 'hugin']);
        $this->assertDatabaseMissing('content_entries', ['type' => 'character', 'slug' => 'munin']);
    }

    public function test_slug_migration_preserves_existing_character_and_placements(): void
    {
        $id = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hugin', 'status' => 'published']);
        DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => 'Детектив', 'body' => 'Сохранённый текст']);
        DB::table('tier_list_entries')->insert(['content_entry_id' => $id, 'role' => 'dps', 'tier' => 'S', 'position' => 2]);

        $migration = require database_path('migrations/2026_12_18_114352_rename_detective_character_slug.php');
        $migration->up();

        $this->assertDatabaseHas('content_entries', ['id' => $id, 'slug' => 'detective']);
        $this->assertDatabaseHas('content_translations', ['content_entry_id' => $id, 'body' => 'Сохранённый текст']);
        $this->assertDatabaseHas('tier_list_entries', ['content_entry_id' => $id, 'role' => 'dps', 'tier' => 'S']);
        $this->get('/tier-list')->assertOk()->assertSee('/library/character/detective');
    }

    public function test_slug_migration_refuses_to_overwrite_an_existing_detective(): void
    {
        DB::table('content_entries')->insert([
            ['type' => 'character', 'slug' => 'hugin', 'status' => 'published'],
            ['type' => 'character', 'slug' => 'detective', 'status' => 'draft'],
        ]);

        $migration = require database_path('migrations/2026_12_18_114352_rename_detective_character_slug.php');

        $this->expectException(\RuntimeException::class);
        $migration->up();
    }

    public function test_existing_entries_keep_content_and_tier_placement(): void
    {
        $hugin = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hugin', 'status' => 'published']);
        $munin = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'munin', 'status' => 'published']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $hugin, 'locale' => 'ru', 'title' => 'Hugin', 'body' => 'Основная статья'],
            ['content_entry_id' => $munin, 'locale' => 'ru', 'title' => 'Munin', 'body' => 'Сохранённая статья'],
        ]);
        DB::table('tier_list_entries')->insert(['content_entry_id' => $munin, 'role' => 'dps', 'tier' => 'S', 'position' => 2]);

        $migration = require database_path('migrations/2026_12_17_205640_merge_detective_character_entries.php');
        $migration->up();

        $this->assertDatabaseHas('content_translations', ['content_entry_id' => $hugin, 'title' => 'Детектив', 'body' => 'Основная статья']);
        $this->assertDatabaseHas('content_translations', ['content_entry_id' => $munin, 'body' => 'Сохранённая статья']);
        $this->assertDatabaseHas('content_entries', ['id' => $munin, 'status' => 'draft']);
        $this->assertDatabaseHas('tier_list_entries', ['content_entry_id' => $hugin, 'role' => 'dps', 'tier' => 'S', 'position' => 2]);
        $this->get('/tier-list')->assertOk()->assertSee('Детектив')->assertDontSee('Мунин');
    }
}

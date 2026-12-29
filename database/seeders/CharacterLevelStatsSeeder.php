<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CharacterLevelStatsSeeder extends Seeder
{
    public function run(): void
    {
        $data = json_decode(file_get_contents(database_path('seeders/data/character-level-stats.json')), true, flags: JSON_THROW_ON_ERROR);

        DB::transaction(function () use ($data): void {
            foreach ($data['characters'] as $slug => $character) {
                DB::table('character_stat_profiles')->upsert([[
                    'slug' => $slug,
                    'status' => $character['status'],
                    'fixed_stats' => json_encode($data['fixed_stats'], JSON_THROW_ON_ERROR),
                    'sources' => json_encode($character['sources'] ?? [], JSON_THROW_ON_ERROR),
                    'source_version' => $data['source_version'],
                    'verified_on' => $data['as_of'],
                ]], ['slug'], ['status', 'fixed_stats', 'sources', 'source_version', 'verified_on']);

                $rows = [];
                foreach ($character['rows'] as [$level, $afterBreak, $health, $attack, $defense]) {
                    $rows[] = [
                        'character_slug' => $slug,
                        'level' => $level,
                        'after_potential_break' => (bool) $afterBreak,
                        'health' => $health,
                        'attack' => $attack,
                        'defense' => $defense,
                    ];
                }

                if ($rows !== []) {
                    DB::table('character_level_stats')->upsert($rows, ['character_slug', 'level', 'after_potential_break'], ['health', 'attack', 'defense']);
                }
            }
        });
    }
}

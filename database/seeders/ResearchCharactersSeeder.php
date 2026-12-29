<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ResearchCharactersSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $file = database_path('seeders/data/characters.json');
        if (! is_file($file)) {
            return;
        }

        $research = json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR);
        foreach ($research['data'] as $character) {
            $slug = Str::slug($character['id'] ?? $character['name'] ?? '');
            if ($slug === 'munin') {
                continue;
            }
            if ($slug === 'hugin') {
                $slug = 'detective';
            }
            if ($slug === '' || empty($character['name'])) {
                continue;
            }
            DB::transaction(function () use ($character, $slug): void {
                if (DB::table('content_entries')->where('type', 'character')->where('slug', $slug)->exists()) {
                    return;
                }
                $now = now();
                $id = DB::table('content_entries')->insertGetId([
                    'type' => 'character', 'slug' => $slug, 'status' => 'published',
                    'verification_status' => 'preliminary', 'created_at' => $now, 'updated_at' => $now,
                ]);
                DB::table('content_translations')->insert([
                    'content_entry_id' => $id, 'locale' => 'ru', 'title' => $slug === 'detective' ? 'Детектив' : $character['name'],
                    'summary' => $character['status'] ?? null,
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            });
        }
    }
}

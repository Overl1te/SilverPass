<?php

namespace App\Http;

use Illuminate\Support\Facades\DB;

class CharacterLevelStats
{
    public static function forCharacter(string $slug): ?array
    {
        $slug = $slug === 'detective' ? 'hugin' : $slug;

        $profile = DB::table('character_stat_profiles')->where('slug', $slug)->first();

        if ($profile === null) {
            return null;
        }

        return [
            'status' => $profile->status,
            'verifiedOn' => $profile->verified_on,
            'fixedStats' => json_decode($profile->fixed_stats, true, flags: JSON_THROW_ON_ERROR),
            'rows' => DB::table('character_level_stats')->where('character_slug', $slug)
                ->orderBy('level')->orderBy('after_potential_break')
                ->get(['level', 'after_potential_break', 'health', 'attack', 'defense'])
                ->map(static fn (object $row): array => [
                    (int) $row->level,
                    (int) $row->after_potential_break,
                    (int) $row->health,
                    (int) $row->attack,
                    (int) $row->defense,
                ])->all(),
            'sources' => json_decode($profile->sources, true, flags: JSON_THROW_ON_ERROR),
        ];
    }
}

<?php

namespace App\Http;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TierList
{
    public function save(Request $request): void
    {
        $data = $request->validate([
            'placements' => ['present', 'array', 'max:500'],
            'placements.*.content_entry_id' => ['required', 'integer', Rule::exists('content_entries', 'id')->where('type', 'character')],
            'placements.*.role' => ['required', Rule::in(['dps', 'breaker', 'support', 'survival'])],
            'placements.*.tier' => ['required', Rule::in(['S', 'A', 'B', 'C'])],
            'placements.*.psychic_level' => ['nullable', 'integer', 'between:1,6'],
        ]);

        $keys = collect($data['placements'])->map(fn (array $item): string => $item['content_entry_id'].'|'.$item['role'].'|'.$item['tier']);
        if ($keys->unique()->count() !== $keys->count()) {
            throw ValidationException::withMessages(['placements' => 'Персонаж уже добавлен в эту ячейку.']);
        }

        DB::transaction(function () use ($data): void {
            DB::table('tier_list_entries')->delete();
            foreach ($data['placements'] as $position => $placement) {
                DB::table('tier_list_entries')->insert($placement + ['position' => $position]);
            }
        });
    }
}

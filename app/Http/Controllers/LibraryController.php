<?php

namespace App\Http\Controllers;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;

class LibraryController extends Controller
{
    public function catalog(string $type): View
    {
        $titles = ['motive' => 'Мотивы', 'agnisia' => 'Инсигнии', 'insight' => 'Озарения', 'catalyst' => 'Катализаторы', 'gift' => 'Подарки', 'material' => 'Материалы', 'enemy' => 'Враги и боссы'];
        abort_unless(isset($titles[$type]), 404);

        $entries = DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
            ->where('content_entries.type', $type)->where('content_entries.status', 'published')
            ->where('content_translations.locale', 'ru')->orderBy('content_translations.title')
            ->get(['content_entries.slug', 'content_entries.cover_image', 'content_translations.title', 'content_translations.summary']);

        $giftMetadata = $type === 'gift' ? \Illuminate\Support\Facades\File::json(database_path('seeders/data/gift-metadata.json')) : [];
        $materialMetadata = $type === 'material' ? \Illuminate\Support\Facades\File::json(database_path('seeders/data/material-metadata.json')) : [];
        $enemyMetadata = $type === 'enemy' ? \Illuminate\Support\Facades\File::json(database_path('seeders/data/enemy-metadata.json')) : [];

        return view('catalog', ['entries' => $entries, 'type' => $type, 'title' => $titles[$type], 'giftMetadata' => $giftMetadata, 'materialMetadata' => $materialMetadata, 'enemyMetadata' => $enemyMetadata]);
    }

    public function tierList(): View
    {
        $placements = DB::table('tier_list_entries')
            ->join('content_entries', 'content_entries.id', '=', 'tier_list_entries.content_entry_id')
            ->join('content_translations', 'content_translations.content_entry_id', '=', 'content_entries.id')
            ->where('content_entries.type', 'character')->where('content_entries.status', 'published')
            ->where('content_translations.locale', 'ru')
            ->orderBy('tier_list_entries.position')->orderBy('content_translations.title')
            ->get(['tier_list_entries.role', 'tier_list_entries.tier', 'tier_list_entries.psychic_level', 'content_entries.slug', 'content_translations.title']);

        return view('tier-list', ['placements' => $placements]);
    }

    public function characters(): View
    {
        return view('characters', [
            'entries' => $this->characterEntries(),
            'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
        ]);
    }

    public function characterList(): View
    {
        return view('character-list', [
            'entries' => $this->characterEntries(),
            'text' => DB::table('translations')->where('locale', 'ru')->pluck('value', 'key'),
        ]);
    }

    private function characterEntries(): Collection
    {
        return DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
            ->where('content_entries.type', 'character')->where('content_entries.status', 'published')
            ->where('content_translations.locale', 'ru')->orderBy('content_translations.title')
            ->select('content_entries.slug', 'content_entries.verification_status', 'content_translations.title', 'content_translations.summary')->get();
    }
}

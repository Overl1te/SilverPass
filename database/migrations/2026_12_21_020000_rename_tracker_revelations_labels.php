<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const LABELS = [
        'nav.tracker' => ['История круток', 'История откровений'],
        'home.intro' => ['Персонажи, игровые материалы и история круток.', 'Персонажи, игровые материалы и история откровений.'],
        'home.tracker_description' => ['История круток и импорт из игры находятся в разработке.', 'История откровений и импорт из игры находятся в разработке.'],
    ];

    public function up(): void
    {
        $this->translate(0, 1);
    }

    public function down(): void
    {
        $this->translate(1, 0);
    }

    private function translate(int $from, int $to): void
    {
        foreach (self::LABELS as $key => $labels) {
            DB::table('translations')->where('locale', 'ru')->where('key', $key)
                ->where('value', $labels[$from])->update(['value' => $labels[$to]]);
        }
    }
};
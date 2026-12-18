<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $common = '«Наука обо всём» том III ×2, золотая закладка симуляции ×2, унции ×20 000.';
        $entries = [
            ['promo', 'jpooh', 'JPOOH', $common.' Добавлен 15.12.2026.'],
            ['promo', 'silverpalacespb', 'SILVERPALACESPB', '«Наука обо всём» том III ×3, золотая закладка симуляции ×3, унции ×20 000. Доступен после задания «Возвращение» и достижения 6 уровня. Добавлен 14.12.2026.'],
            ['promo', 'sp1214', 'SP1214', $common.' Добавлен 14.12.2026.'],
            ['promo', 'sp777', 'SP777', $common.' Добавлен 14.12.2026.'],
            ['promo', 'sp888', 'SP888', $common.' Добавлен 14.12.2026.'],
            ['promo', 'silvergift', 'SILVERGIFT', $common.' Добавлен 14.12.2026.'],
            ['promo', 'silverpalace1214', 'SILVERPALACE1214', 'Кристаллы реактора ×1 600, унции ×30 000, «Наука обо всём» том I ×40, бумажная закладка о заговоре ×40, сундук с запасами чутья ×10, стандартный полимеризованный концентрат ×4, пылающий цепной меч ×1, протогомункул ×1, двойной серебряный путь ×1. По данным источника доступен до 21.12.2026.'],
            ['guide', 'kak-aktivirovat-promokody', 'Как активировать промокоды в Silver Palace', 'Где ввести код и как получить награды.', <<<'BODY'
Промокоды Silver Palace можно активировать в браузере или в настройках игры. Награды отправляются на внутриигровую почту.

## Активация на сайте

1. Откройте [официальную страницу активации](https://silverpalace.elementagames.com/special/gift/).
2. Войдите в аккаунт через значок в правом верхнем углу.
3. Вставьте промокод в поле и подтвердите активацию.

## Активация в игре

1. Войдите в игру и откройте главное меню.
2. Перейдите в «Настройки» → «Учётная запись» → «Промокод».
3. Введите код и подтвердите обмен.

## Как забрать награды

Откройте игровую почту и получите предметы из письма. По данным источника, письма с наградами хранятся 30 дней, поэтому заберите их вовремя.

## Если код не работает

Проверьте написание и пробелы. Код может быть уже использован на этом аккаунте, истечь, достичь лимита активаций или действовать только в определённом регионе. Некоторые коды также требуют прохождения заданий или определённого уровня.
BODY],
        ];

        foreach ($entries as $entry) {
            [$type, $slug, $title, $summary] = $entry;
            $body = $entry[4] ?? null;
            // Existing editorial content must not be overwritten by an import.
            if (DB::table('content_entries')->where('type', $type)->where('slug', $slug)->exists()) {
                continue;
            }
            $now = now();
            $id = DB::table('content_entries')->insertGetId([
                'type' => $type, 'slug' => $slug, 'status' => 'published', 'verification_status' => 'unverified',
                'source_url' => 'https://wotpack.ru/promokody-silver-palace-na-dekabr-2026/', 'created_at' => $now, 'updated_at' => $now,
            ]);
            DB::table('content_translations')->insert([
                'content_entry_id' => $id, 'locale' => 'ru', 'title' => $title, 'summary' => $summary,
                'body' => $body, 'created_at' => $now, 'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        // Published content may have been edited after the import.
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('translations')->where('locale', 'ru')->where('key', 'home.research')
            ->update(['value' => 'Информация о персонажах и игровых материалах.']);
        DB::table('translations')->where('locale', 'ru')->where('key', 'home.characters_description')
            ->update(['value' => 'Каталог персонажей Silver Palace.']);
        DB::table('translations')->where('locale', 'ru')->where('key', 'library.characters_description')
            ->update(['value' => 'Каталог персонажей Silver Palace.']);
        DB::table('translations')->where('locale', 'ru')->whereIn('key', ['library.note', 'library.source_note'])
            ->update(['value' => '']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('translations')->where('locale', 'ru')->where('key', 'home.research')
            ->update(['value' => 'Информация о персонажах предварительная и может измениться после релиза.']);
        DB::table('translations')->where('locale', 'ru')->where('key', 'home.characters_description')
            ->update(['value' => 'Каталог персонажей по материалам исследования.']);
        DB::table('translations')->where('locale', 'ru')->where('key', 'library.characters_description')
            ->update(['value' => 'Каталог персонажей Silver Palace на основе предварительных данных.']);
        DB::table('translations')->where('locale', 'ru')->where('key', 'library.note')
            ->update(['value' => 'Сведения предварительные: данные тестирования и анонсов ещё не подтверждены для релиза.']);
        DB::table('translations')->where('locale', 'ru')->where('key', 'library.source_note')
            ->update(['value' => 'Предварительное исследование от 12 декабря 2026 года.']);
    }
};

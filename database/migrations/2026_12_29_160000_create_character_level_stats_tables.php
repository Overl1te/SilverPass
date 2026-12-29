<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('character_stat_profiles', function (Blueprint $table) {
            $table->string('slug', 80)->primary();
            $table->string('status', 24);
            $table->json('fixed_stats');
            $table->json('sources');
            $table->string('source_version');
            $table->date('verified_on');
        });

        Schema::create('character_level_stats', function (Blueprint $table) {
            $table->string('character_slug', 80);
            $table->unsignedTinyInteger('level');
            $table->boolean('after_potential_break');
            $table->unsignedInteger('health');
            $table->unsignedInteger('attack');
            $table->unsignedInteger('defense');
            $table->primary(['character_slug', 'level', 'after_potential_break']);
            $table->foreign('character_slug')->references('slug')->on('character_stat_profiles')->cascadeOnDelete();
        });

        (new \Database\Seeders\CharacterLevelStatsSeeder)->run();
    }

    public function down(): void
    {
        Schema::dropIfExists('character_level_stats');
        Schema::dropIfExists('character_stat_profiles');
    }
};

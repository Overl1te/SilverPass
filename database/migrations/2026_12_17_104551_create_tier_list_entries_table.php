<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tier_list_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('content_entry_id')->constrained('content_entries')->cascadeOnDelete();
            $table->string('role', 20);
            $table->string('tier', 1);
            $table->unsignedInteger('position')->default(0);
            $table->unique(['content_entry_id', 'role', 'tier']);
        });

        $placements = [
            ['dps', 'S', ['cinderella', 'munin']], ['breaker', 'S', ['tinsley']], ['support', 'S', ['cynthia-ii']],
            ['dps', 'A', ['munin']], ['breaker', 'A', ['cordelia', 'captain-kaboom']], ['survival', 'A', ['gratia']],
            ['dps', 'B', ['rex', 'alf', 'bentham']], ['breaker', 'B', ['captain-kaboom']], ['support', 'B', ['morgane', 'susan', 'grimm', 'argos']], ['survival', 'B', ['feys', 'firtho']],
            ['dps', 'C', ['bentham', 'alf']], ['breaker', 'C', ['lorin']], ['support', 'C', ['skink', 'gucia']],
        ];
        foreach ($placements as [$role, $tier, $slugs]) {
            foreach ($slugs as $position => $slug) {
                $id = DB::table('content_entries')->where('type', 'character')->where('slug', $slug)->value('id');
                if ($id) {
                    DB::table('tier_list_entries')->insert(['content_entry_id' => $id, 'role' => $role, 'tier' => $tier, 'position' => $position]);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tier_list_entries');
    }
};

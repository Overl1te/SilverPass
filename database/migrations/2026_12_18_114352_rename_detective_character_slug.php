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
        $this->renameSlug('hugin', 'detective');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $this->renameSlug('detective', 'hugin');
    }

    private function renameSlug(string $from, string $to): void
    {
        $source = DB::table('content_entries')->where('type', 'character')->where('slug', $from);
        if (! $source->exists()) {
            return;
        }

        if (DB::table('content_entries')->where('type', 'character')->where('slug', $to)->exists()) {
            throw new RuntimeException("Cannot rename character slug: {$to} already exists.");
        }

        $source->update(['slug' => $to]);
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function (): void {
            $detectiveId = DB::table('content_entries')->where('type', 'character')->where('slug', 'hugin')->value('id');
            $muninId = DB::table('content_entries')->where('type', 'character')->where('slug', 'munin')->value('id');

            if (! $detectiveId) {
                return;
            }

            DB::table('content_translations')->where('content_entry_id', $detectiveId)->where('locale', 'ru')->update(['title' => 'Детектив']);

            if (! $muninId) {
                return;
            }

            foreach (DB::table('tier_list_entries')->where('content_entry_id', $muninId)->get() as $placement) {
                $duplicate = DB::table('tier_list_entries')->where('content_entry_id', $detectiveId)
                    ->where('role', $placement->role)->where('tier', $placement->tier)->exists();
                if ($duplicate) {
                    DB::table('tier_list_entries')->where('id', $placement->id)->delete();
                } else {
                    DB::table('tier_list_entries')->where('id', $placement->id)->update(['content_entry_id' => $detectiveId]);
                }
            }

            DB::table('content_entries')->where('id', $muninId)->update(['status' => 'draft']);
        });
    }

    public function down(): void
    {
        // The original publication status and tier placements cannot be recovered safely.
    }
};

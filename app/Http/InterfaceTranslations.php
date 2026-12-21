<?php

namespace App\Http;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InterfaceTranslations
{
    public function save(Request $request, string $key): void
    {
        $data = $request->validate(['value' => ['required', 'string', 'max:10000']]);
        $query = DB::table('translations')->where('locale', 'ru')->where('key', $key);
        abort_unless($query->exists(), 404);
        $query->update(['value' => $data['value'], 'updated_at' => now()]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\ArticleRenderer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    private const TYPES = ['character', 'motive', 'equipment', 'item', 'event', 'banner', 'guide', 'promo', 'mechanic'];

    public function preview(Request $request)
    {
        $data = $request->validate(['body' => ['nullable', 'string', 'max:100000'], 'table_of_contents' => ['sometimes', 'boolean']]);

        return response()->json(['html' => ArticleRenderer::render($data['body'] ?? '', $data['table_of_contents'] ?? true)]);
    }

    public function uploadImage(Request $request)
    {
        $data = $request->validate(['image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp,gif', 'max:5120']]);
        $directory = public_path('images/articles');
        if (! is_dir($directory)) {
            mkdir($directory, 0755, true);
        }
        $name = Str::uuid().'.'.$data['image']->extension();
        $data['image']->move($directory, $name);

        return response()->json(['url' => '/images/articles/'.$name]);
    }

    public function login(Request $request)
    {
        $credentials = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        if (! Auth::attempt($credentials + ['is_admin' => true])) {
            return response()->json(['message' => 'Неверные данные для входа.'], 422);
        }
        $request->session()->regenerate();

        return response()->json(['ok' => true]);
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['ok' => true]);
    }

    public function tierList()
    {
        return DB::table('tier_list_entries')->orderBy('position')->get(['content_entry_id', 'role', 'tier', 'psychic_level']);
    }

    public function saveTierList(Request $request)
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

        return response()->json(['ok' => true]);
    }

    public function entries()
    {
        return DB::table('content_entries')->leftJoin('content_translations', function ($join) {
            $join->on('content_entries.id', '=', 'content_translations.content_entry_id')->where('content_translations.locale', 'ru');
        })->select('content_entries.*', 'content_translations.title', 'content_translations.summary', 'content_translations.body', 'content_translations.seo_title', 'content_translations.seo_description', 'content_translations.character_details')->orderByDesc('content_entries.updated_at')->get()->map(function ($entry) {
            $entry->character_details = $entry->character_details !== null
                ? json_decode($entry->character_details, true)
                : ($entry->type === 'character' ? config('character_details.'.$entry->slug) : null);

            return $entry;
        });
    }

    public function save(Request $request, ?int $id = null)
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(self::TYPES)],
            'slug' => ['required', 'max:160', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('content_entries')->where('type', $request->input('type'))->ignore($id)],
            'status' => ['required', Rule::in(['draft', 'published'])],
            'verification_status' => ['required', Rule::in(['unverified', 'preliminary', 'verified'])],
            'source_url' => ['nullable', 'url:http,https', 'max:2048'],
            'cover_image' => ['sometimes', 'nullable', 'string', 'max:2048', 'regex:~^/images/articles/[a-f0-9-]+\.(?:jpg|jpeg|png|webp|gif)$~i'],
            'title' => ['required', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'body' => ['nullable', 'string', 'max:100000'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:1000'],
            'character_details' => ['sometimes', 'nullable', 'array:bio,combat,basic'],
            'character_details.bio' => ['nullable', 'string', 'max:100000'],
            'character_details.combat' => ['nullable', 'string', 'max:100000'],
            'character_details.basic' => ['nullable', 'string', 'max:100000'],
        ]);
        if ($id !== null && ! DB::table('content_entries')->where('id', $id)->exists()) {
            abort(404);
        }

        return DB::transaction(function () use ($data, $id) {
            $now = now();
            $entry = array_intersect_key($data, array_flip(['type', 'slug', 'status', 'verification_status', 'source_url', 'cover_image']));
            $entry['updated_at'] = $now;
            $previous = $id === null ? null : DB::table('content_entries')->where('id', $id)->first(['verification_status', 'verified_at']);
            $entry['verified_at'] = $data['verification_status'] === 'verified'
                ? (($previous && $previous->verification_status === 'verified') ? $previous->verified_at : $now)
                : null;
            if ($id === null) {
                $id = DB::table('content_entries')->insertGetId($entry + ['created_at' => $now]);
            } else {
                DB::table('content_entries')->where('id', $id)->update($entry);
            }
            $translation = array_intersect_key($data, array_flip(['title', 'summary', 'body', 'seo_title', 'seo_description']));
            if ($data['type'] === 'character' && is_array($data['character_details'] ?? null)) {
                $translation['character_details'] = json_encode($data['character_details'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
            }
            DB::table('content_translations')->updateOrInsert(['content_entry_id' => $id, 'locale' => 'ru'], $translation + ['updated_at' => $now]);

            return response()->json(['id' => $id]);
        });
    }

    public function translations()
    {
        return DB::table('translations')->where('locale', 'ru')->orderBy('key')->get(['key', 'value']);
    }

    public function saveTranslation(Request $request, string $key)
    {
        $data = $request->validate(['value' => ['required', 'string', 'max:10000']]);
        $changed = DB::table('translations')->where('locale', 'ru')->where('key', $key)->update(['value' => $data['value'], 'updated_at' => now()]);
        if (! $changed && ! DB::table('translations')->where('locale', 'ru')->where('key', $key)->exists()) {
            abort(404);
        }

        return response()->json(['ok' => true]);
    }
}

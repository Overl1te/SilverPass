<?php

namespace App\Http\Controllers;

use App\Http\ArticleRenderer;
use App\Http\BannerSource;
use App\Http\EditorialContent;
use App\Http\EditorialMedia;
use App\Http\EventSource;
use App\Http\ImageOptimizer;
use App\Http\InterfaceTranslations;
use App\Http\TierList;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    private const TYPES = ['character', 'motive', 'agnisia', 'insight', 'catalyst', 'gift', 'material', 'enemy', 'equipment', 'item', 'event', 'banner', 'guide', 'promo', 'mechanic'];

    public function sourceBanners()
    {
        $entries = $this->entries(app(EditorialContent::class))->where('type', 'banner')->keyBy('slug');

        return BannerSource::originals()->map(function (array $original, string $id) use ($entries) {
            $entry = $entries->get('schedule-'.$id);
            $body = $entry?->revision['body'] ?? $entry?->body;
            $fields = is_string($body) ? json_decode($body, true) : null;

            return ['id' => $id, 'original' => $original, 'fields' => is_array($fields) ? array_replace($original, array_intersect_key($fields, $original)) : $original, 'entry_id' => $entry?->id, 'status' => $entry?->status, 'revision_id' => $entry?->revision_id];
        })->values();
    }

    public function saveSourceBanner(Request $request, EditorialContent $content, string $sourceId)
    {
        abort_unless(BannerSource::originals()->has($sourceId), 404);
        $original = BannerSource::originals()->get($sourceId);
        $fields = array_intersect_key($request->validate(BannerSource::rules()), $original);
        $slug = 'schedule-'.$sourceId;

        return DB::transaction(function () use ($content, $fields, $slug) {
            $entry = DB::table('content_entries')->where('type', 'banner')->where('slug', $slug)->lockForUpdate()->first();
            $data = ['type' => 'banner', 'slug' => $slug, 'verification_status' => 'unverified', 'title' => $fields['name'], 'body' => json_encode($fields, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)];
            if ($entry && $entry->status === 'published') {
                return response()->json(['id' => $entry->id, 'revision_id' => $content->createRevision($entry->id, $data + ['locale' => 'ru'])]);
            }

            return response()->json(['id' => $content->apply($data, $entry?->id, 'draft')]);
        });
    }

    public function sourceEvents()
    {
        $entries = $this->entries(app(EditorialContent::class))->where('type', 'event')->keyBy('slug');

        return EventSource::originals()->map(function (array $event) use ($entries) {
            $entry = $entries->get(EventSource::key($event));
            $body = $entry?->revision['body'] ?? $entry?->body;
            $fields = is_string($body) ? json_decode($body, true) : null;

            return ['id' => $event['_id'], 'original' => $event, 'fields' => is_array($fields) ? $fields : array_intersect_key($event, EventSource::rules()), 'entry_id' => $entry?->id, 'status' => $entry?->status, 'revision_id' => $entry?->revision_id];
        });
    }

    public function saveSourceEvent(Request $request, EditorialContent $content, string $sourceId)
    {
        $source = EventSource::originals()->firstWhere('_id', $sourceId);
        abort_unless($source, 404);
        $fields = $request->validate(EventSource::rules());
        $slug = EventSource::key($source);

        return DB::transaction(function () use ($content, $fields, $slug) {
            $entry = DB::table('content_entries')->where('type', 'event')->where('slug', $slug)->lockForUpdate()->first();
            $data = ['type' => 'event', 'slug' => $slug, 'verification_status' => 'unverified', 'title' => $fields['name'], 'body' => json_encode($fields, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)];
            if ($entry && $entry->status === 'published') {
                return response()->json(['id' => $entry->id, 'revision_id' => $content->createRevision($entry->id, $data + ['locale' => 'ru'])]);
            }

            return response()->json(['id' => $content->apply($data, $entry?->id, 'draft')]);
        });
    }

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
        $id = Str::uuid();
        $webp = in_array($data['image']->getMimeType(), ['image/jpeg', 'image/png', 'image/webp'], true) ? ImageOptimizer::fromUploadedFile($data['image'], 1600, 82) : null;
        if ($webp !== null) {
            $name = $id.'.webp';
            file_put_contents($directory.'/'.$name, $webp);
        } else {
            $name = $id.'.'.$data['image']->extension();
            $data['image']->move($directory, $name);
        }

        return response()->json(['url' => '/images/articles/'.$name]);
    }

    public function media()
    {
        return DB::table('editor_media')->select('id', 'mime', 'size', 'title', 'alt', 'created_at')->orderByDesc('id')->limit(100)->get()->map(function ($item) {
            $item->url = '/editor-media/'.$item->id;

            return $item;
        });
    }

    public function uploadMedia(Request $request, EditorialMedia $media)
    {
        $data = $request->validate(['file' => ['required', 'file', 'max:51200'], 'title' => ['nullable', 'string', 'max:255'], 'alt' => ['nullable', 'string', 'max:255']]);

        return response()->json($media->upload($data['file'], $data['title'] ?? '', $data['alt'] ?? ''), 201);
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

    public function saveTierList(Request $request, TierList $tierList)
    {
        $tierList->save($request);

        return response()->json(['ok' => true]);
    }

    public function entries(EditorialContent $content)
    {
        $revisions = DB::table('editor_revisions')->where('locale', 'ru')->orderByDesc('id')->get()->groupBy('content_entry_id');

        return DB::table('content_entries')->leftJoin('content_translations', function ($join) {
            $join->on('content_entries.id', '=', 'content_translations.content_entry_id')->where('content_translations.locale', 'ru');
        })->select('content_entries.*', 'content_translations.title', 'content_translations.summary', 'content_translations.body', 'content_translations.seo_title', 'content_translations.seo_description', 'content_translations.character_details')->orderByDesc('content_entries.updated_at')->get()->map(function ($entry) use ($revisions, $content) {
            $entry->character_details = $entry->character_details !== null
                ? json_decode($entry->character_details, true)
                : ($entry->type === 'character' ? config('character_details.'.$entry->slug) : null);

            $candidates = $revisions->get($entry->id);
            $snapshot = $candidates ? $content->snapshot($entry->id, 'ru') : null;
            $revision = $candidates?->first(fn ($item) => hash_equals($item->base_hash, $snapshot));
            $entry->revision_id = $revision?->id;
            $entry->revision = $revision ? json_decode($revision->payload, true, 512, JSON_THROW_ON_ERROR) : null;

            return $entry;
        });
    }

    public function save(Request $request, EditorialContent $content, ?int $id = null)
    {
        $data = $request->validate($content->fieldRules() + [
            'type' => ['required', Rule::in(self::TYPES)],
            'slug' => ['required', 'max:160', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('content_entries')->where('type', $request->input('type'))->ignore($id)],
            'status' => ['required', Rule::in(['draft', 'published'])],
            'cover_image' => ['sometimes', 'nullable', 'string', 'max:2048', 'regex:~^(?:/images/articles/[a-f0-9-]+\.(?:jpg|jpeg|png|webp|gif)|/editor-media/[0-9]+)$~i'],
            'character_details' => ['sometimes', 'nullable', 'array:bio,combat,basic'],
            'character_details.bio' => ['nullable', 'string', 'max:100000'],
            'character_details.combat' => ['nullable', 'string', 'max:100000'],
            'character_details.basic' => ['nullable', 'string', 'max:100000'],
        ]);

        return DB::transaction(function () use ($data, $id, $content) {
            $entry = $id !== null ? DB::table('content_entries')->where('id', $id)->lockForUpdate()->first() : null;
            abort_if($id !== null && ! $entry, 404);
            if ($entry && $entry->status === 'published') {
                $revision = $content->createRevision($id, $data + ['locale' => 'ru']);

                return response()->json(['id' => $id, 'revision_id' => $revision]);
            }
            $id = $content->apply($data, $id, $data['status']);

            return response()->json(['id' => $id]);
        });
    }

    public function publishEntry(EditorialContent $content, int $id)
    {
        DB::transaction(fn () => $content->publish($id));

        return response()->json(['ok' => true]);
    }

    public function approveRevision(EditorialContent $content, int $id)
    {
        DB::transaction(fn () => $content->approve($id));

        return response()->json(['ok' => true]);
    }

    public function translations()
    {
        return DB::table('translations')->where('locale', 'ru')->orderBy('key')->get(['key', 'value']);
    }

    public function saveTranslation(Request $request, InterfaceTranslations $translations, string $key)
    {
        $translations->save($request, $key);

        return response()->json(['ok' => true]);
    }
}

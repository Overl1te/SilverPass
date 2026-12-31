<?php

namespace App\Http\Controllers;

use App\Http\ArticleRenderer;
use App\Http\EditorialContent;
use App\Http\EditorialMedia;
use App\Http\InterfaceTranslations;
use App\Http\TierList;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class EditorialApiController extends Controller
{
    private const TYPES = ['guide', 'promo', 'character', 'motive', 'agnisia', 'insight', 'catalyst', 'gift', 'material', 'enemy', 'equipment', 'item', 'event', 'banner', 'mechanic'];

    private function permit(Request $request, string $scope): void
    {
        abort_unless(in_array($scope, json_decode($request->attributes->get('editor')->scopes, true) ?? [], true), 403);
    }

    private function audit(Request $request, string $action, string $resource, string|int|null $id = null): void
    {
        DB::table('editor_audit')->insert(['editor_token_id' => $request->attributes->get('editor')->id, 'action' => $action, 'resource' => $resource, 'resource_id' => $id, 'created_at' => now()]);
    }

    public function entries(Request $request)
    {
        $this->permit($request, 'read');
        $data = $request->validate(['type' => ['sometimes', Rule::in(self::TYPES)], 'status' => ['sometimes', Rule::in(['draft', 'published'])], 'locale' => ['sometimes', Rule::in(['ru'])], 'search' => ['sometimes', 'string', 'max:100'], 'per_page' => ['sometimes', 'integer', 'between:1,100']]);
        $query = DB::table('content_entries as e')->leftJoin('content_translations as t', function ($join) use ($data) {
            $join->on('e.id', '=', 't.content_entry_id')->where('t.locale', $data['locale'] ?? 'ru');
        })->select('e.*', 't.locale', 't.title', 't.summary', 't.body', 't.seo_title', 't.seo_description', 't.character_details');
        foreach (['type', 'status'] as $field) {
            if (isset($data[$field])) {
                $query->where('e.'.$field, $data[$field]);
            }
        }
        if (isset($data['search'])) {
            $query->where('t.title', 'like', '%'.str_replace(['%', '_'], ['\\%', '\\_'], $data['search']).'%');
        }

        return response()->json($query->orderByDesc('e.id')->paginate($data['per_page'] ?? 25));
    }

    public function entry(Request $request, int $id)
    {
        $this->permit($request, 'read');
        $entry = DB::table('content_entries')->where('id', $id)->first();
        abort_unless($entry, 404);
        $entry->translations = DB::table('content_translations')->where('content_entry_id', $id)->get();
        $entry->revisions = DB::table('editor_revisions')->where('content_entry_id', $id)->get();

        return response()->json($entry);
    }

    private function validated(Request $request, EditorialContent $content, ?int $id = null): array
    {
        return $request->validate($content->fieldRules() + [
            'type' => ['required', Rule::in(self::TYPES)],
            'status' => ['prohibited'],
            'slug' => ['required', 'string', 'max:160', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('content_entries')->where('type', $request->input('type'))->ignore($id)],
            'locale' => ['required', Rule::in(['ru'])],
            'cover_media_id' => ['nullable', 'integer', Rule::exists('editor_media', 'id')->whereIn('mime', ['image/jpeg', 'image/png', 'image/webp', 'image/gif'])],
            'character_details' => ['nullable', 'array:bio,combat,basic'], 'character_details.*' => ['nullable', 'string', 'max:100000'],
        ]);
    }

    public function save(Request $request, EditorialContent $content, ?int $id = null)
    {
        $this->permit($request, 'write');
        $data = $this->validated($request, $content, $id);
        $data['cover_media_id'] = $data['cover_media_id'] ?? null;
        $data['character_details'] = $data['character_details'] ?? null;

        return DB::transaction(function () use ($request, $id, $data, $content) {
            $entry = $id ? DB::table('content_entries')->where('id', $id)->lockForUpdate()->first() : null;
            abort_if($id && ! $entry, 404);
            if ($entry && $entry->status === 'published') {
                $revision = $content->createRevision($id, $data);
                $this->audit($request, 'create', 'revision', $revision);

                return response()->json(['id' => $id, 'revision_id' => $revision], 201);
            }
            $id = $content->apply($data, $id, 'draft');
            $this->audit($request, 'save', 'entry', $id);

            return response()->json(['id' => $id, 'status' => 'draft'], 201);
        });
    }

    public function publish(Request $request, EditorialContent $content, int $id)
    {
        $this->permit($request, 'publish');

        return DB::transaction(function () use ($request, $id, $content) {
            $content->publish($id);
            $this->audit($request, 'publish', 'entry', $id);

            return response()->json(['ok' => true]);
        });
    }

    public function approve(Request $request, EditorialContent $content, int $id)
    {
        $this->permit($request, 'publish');

        return DB::transaction(function () use ($request, $id, $content) {
            $content->approve($id);
            $this->audit($request, 'approve', 'revision', $id);

            return response()->json(['ok' => true]);
        });
    }

    public function delete(Request $request, int $id)
    {
        $this->permit($request, 'delete');

        return DB::transaction(function () use ($request, $id) {
            abort_unless(DB::table('content_entries')->where('id', $id)->delete(), 404);
            $this->audit($request, 'delete', 'entry', $id);

            return response()->json(['ok' => true]);
        });
    }

    public function translations(Request $request)
    {
        $this->permit($request, 'read');

        return response()->json(DB::table('translations')->where('locale', 'ru')->orderBy('key')->paginate(50));
    }

    public function translation(Request $request, InterfaceTranslations $translations, string $key)
    {
        $this->permit($request, 'publish');
        $translations->save($request, $key);
        $this->audit($request, 'publish', 'translation', $key);

        return response()->json(['ok' => true]);
    }

    public function translationDetail(Request $request, string $key)
    {
        $this->permit($request, 'read');
        $translation = DB::table('translations')->where('locale', 'ru')->where('key', $key)->first(['key', 'locale', 'value']);
        abort_unless($translation, 404);

        return response()->json($translation);
    }

    public function tierList(Request $request)
    {
        $this->permit($request, 'read');

        return response()->json(DB::table('tier_list_entries')->orderBy('position')->get());
    }

    public function saveTierList(Request $request, TierList $tierList)
    {
        $this->permit($request, 'publish');
        $tierList->save($request);
        $this->audit($request, 'publish', 'tier-list');

        return response()->json(['ok' => true]);
    }

    public function preview(Request $request)
    {
        $this->permit($request, 'read');
        $data = $request->validate(['body' => ['nullable', 'string', 'max:100000']]);

        return response()->json(['html' => ArticleRenderer::render($data['body'] ?? '')]);
    }

    public function media(Request $request)
    {
        $this->permit($request, 'read');
        $data = $request->validate(['mime' => ['sometimes', 'string', 'max:100'], 'per_page' => ['sometimes', 'integer', 'between:1,100']]);
        $query = DB::table('editor_media')->select('id', 'mime', 'size', 'title', 'alt', 'created_at')->orderByDesc('id');
        if (isset($data['mime'])) {
            $query->where('mime', $data['mime']);
        }
        $items = $query->paginate($data['per_page'] ?? 25);
        $items->getCollection()->transform(function ($item) {
            $item->url = '/editor-media/'.$item->id;

            return $item;
        });

        return response()->json($items);
    }

    public function mediaDetail(Request $request, int $id)
    {
        $this->permit($request, 'read');
        $item = DB::table('editor_media')->where('id', $id)->first(['id', 'mime', 'size', 'title', 'alt', 'created_at']);
        abort_unless($item, 404);
        $item->url = '/editor-media/'.$item->id;

        return response()->json($item);
    }

    public function legacyMedia(Request $request)
    {
        $this->permit($request, 'read');
        $files = glob(public_path('images/articles/*')) ?: [];
        $items = [];
        foreach ($files as $file) {
            $name = basename($file);
            if (is_file($file) && ! is_link($file) && preg_match('/^[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|gif)$/i', $name)) {
                $items[] = ['name' => $name, 'url' => '/images/articles/'.$name];
            }
        }

        return response()->json($items);
    }

    public function importLegacyMedia(Request $request)
    {
        $this->permit($request, 'media');
        $data = $request->validate(['name' => ['required', 'string', 'regex:/^[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|gif)$/i']]);
        $source = public_path('images/articles/'.$data['name']);
        abort_unless(is_file($source) && ! is_link($source), 404);
        $image = @getimagesize($source);
        $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($source);
        abort_unless($image && isset($allowed[$mime]) && $image['mime'] === $mime && filesize($source) <= 51200 * 1024, 422);
        $path = 'editor-media/'.Str::uuid().'.'.$allowed[$mime];
        $stream = fopen($source, 'rb');
        abort_unless($stream !== false, 500);
        try {
            abort_unless(Storage::disk('local')->put($path, $stream), 500);
        } finally {
            fclose($stream);
        }
        $id = DB::table('editor_media')->insertGetId(['path' => $path, 'mime' => $mime, 'size' => filesize($source), 'title' => '', 'alt' => '', 'created_at' => now(), 'updated_at' => now()]);
        $this->audit($request, 'import', 'media', $id);

        return response()->json(['id' => $id, 'url' => '/editor-media/'.$id, 'mime' => $mime, 'size' => filesize($source), 'title' => '', 'alt' => ''], 201);
    }

    public function upload(Request $request, EditorialMedia $media)
    {
        $this->permit($request, 'media');
        $data = $request->validate(['file' => ['required', 'file', 'max:51200'], 'title' => ['nullable', 'string', 'max:255'], 'alt' => ['nullable', 'string', 'max:255']]);
        $item = $media->upload($data['file'], $data['title'] ?? '', $data['alt'] ?? '');
        $this->audit($request, 'upload', 'media', $item['id']);

        return response()->json($item, 201);
    }

    public function updateMedia(Request $request, int $id)
    {
        $this->permit($request, 'media');
        $data = $request->validate(['title' => ['required', 'string', 'max:255'], 'alt' => ['present', 'nullable', 'string', 'max:255']]);
        abort_unless(DB::table('editor_media')->where('id', $id)->exists(), 404);
        DB::table('editor_media')->where('id', $id)->update(['title' => $data['title'], 'alt' => $data['alt'] ?? '', 'updated_at' => now()]);
        $this->audit($request, 'update', 'media', $id);

        return response()->json(['ok' => true]);
    }

    public function deleteMedia(Request $request, EditorialMedia $media, int $id): JsonResponse
    {
        $this->permit($request, 'media');
        $this->permit($request, 'delete');

        $path = DB::transaction(function () use ($request, $media, $id): string {
            $item = DB::table('editor_media')->where('id', $id)->lockForUpdate()->first();
            abort_unless($item, 404);
            abort_unless(preg_match('~^editor-media/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:jpg|jpeg|png|gif|webp|mp4|webm|txt)$~i', $item->path), 409, 'Media storage path cannot be safely removed.');
            abort_if(is_link(Storage::disk('local')->path($item->path)), 409, 'Media storage path cannot be safely removed.');
            $media->assertUnused($id);
            abort_unless(DB::table('editor_media')->where('id', $id)->delete() === 1, 409);
            $this->audit($request, 'delete', 'media', $id);

            return $item->path;
        });

        // Only remove the file after the record and audit have been committed.
        // If storage fails, the removed record still makes the URL inaccessible.
        abort_unless(Storage::disk('local')->delete($path), 500, 'Media record removed; storage cleanup failed.');

        return response()->json(['ok' => true]);
    }

    public function serveMedia(int $id)
    {
        $media = DB::table('editor_media')->where('id', $id)->first();
        abort_unless($media && Storage::disk('local')->exists($media->path), 404);

        return Storage::disk('local')->response($media->path, null, ['Content-Type' => $media->mime, 'X-Content-Type-Options' => 'nosniff', 'Content-Security-Policy' => "default-src 'none'; sandbox", 'Content-Disposition' => str_starts_with($media->mime, 'image/') ? 'inline' : 'attachment']);
    }
}

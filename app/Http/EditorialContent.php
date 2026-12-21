<?php

namespace App\Http;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class EditorialContent
{
    public function fieldRules(): array
    {
        return [
            'verification_status' => ['required', Rule::in(['unverified', 'preliminary', 'verified'])],
            'source_url' => ['nullable', 'url:http,https', 'max:2048'],
            'title' => ['required', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'body' => ['nullable', 'string', 'max:100000'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function snapshot(int $id, string $locale): string
    {
        return hash('sha256', json_encode([DB::table('content_entries')->where('id', $id)->first(), DB::table('content_translations')->where('content_entry_id', $id)->where('locale', $locale)->first()], JSON_THROW_ON_ERROR));
    }

    public function createRevision(int $id, array $data): int
    {
        $locale = $data['locale'] ?? 'ru';

        return DB::table('editor_revisions')->insertGetId(['content_entry_id' => $id, 'locale' => $locale, 'payload' => json_encode($data, JSON_THROW_ON_ERROR), 'base_hash' => $this->snapshot($id, $locale), 'created_at' => now(), 'updated_at' => now()]);
    }

    public function apply(array $data, ?int $id, string $status): int
    {
        $now = now();
        $entry = array_intersect_key($data, array_flip(['type', 'slug', 'verification_status', 'source_url', 'cover_image']));
        if (array_key_exists('cover_media_id', $data)) {
            $entry['cover_image'] = ! empty($data['cover_media_id']) ? '/editor-media/'.$data['cover_media_id'] : null;
        }
        $entry['status'] = $status;
        $previous = $id === null ? null : DB::table('content_entries')->where('id', $id)->first(['verification_status', 'verified_at']);
        $entry['verified_at'] = $data['verification_status'] === 'verified'
            ? (($previous && $previous->verification_status === 'verified') ? $previous->verified_at : $now)
            : null;
        $entry['updated_at'] = $now;
        if ($id === null) {
            $id = DB::table('content_entries')->insertGetId($entry + ['created_at' => $now]);
        } else {
            DB::table('content_entries')->where('id', $id)->update($entry);
        }
        $translation = array_intersect_key($data, array_flip(['title', 'summary', 'body', 'seo_title', 'seo_description']));
        if (array_key_exists('character_details', $data)) {
            $translation['character_details'] = $data['character_details'] !== null ? json_encode($data['character_details'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) : null;
        }
        DB::table('content_translations')->updateOrInsert(['content_entry_id' => $id, 'locale' => $data['locale'] ?? 'ru'], $translation + ['updated_at' => $now]);

        return $id;
    }

    public function approve(int $id): void
    {
        $revision = DB::table('editor_revisions')->where('id', $id)->lockForUpdate()->first();
        abort_unless($revision, 404);
        $entry = DB::table('content_entries')->where('id', $revision->content_entry_id)->lockForUpdate()->first();
        abort_unless($entry && $entry->status === 'published' && hash_equals($revision->base_hash, $this->snapshot($entry->id, $revision->locale)), 409, 'The published entry changed; create a new revision.');
        $this->apply(json_decode($revision->payload, true, 512, JSON_THROW_ON_ERROR), $entry->id, 'published');
        DB::table('editor_revisions')->where('id', $id)->delete();
    }

    public function publish(int $id): void
    {
        $entry = DB::table('content_entries')->where('id', $id)->lockForUpdate()->first();
        abort_unless($entry, 404);
        abort_unless($entry->status === 'draft', 409);
        DB::table('content_entries')->where('id', $id)->update(['status' => 'published', 'updated_at' => now()]);
    }
}

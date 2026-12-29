<?php

namespace App\Http;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class EditorialMedia
{
    public function upload(UploadedFile $file, string $title = '', string $alt = ''): array
    {
        $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp', 'video/mp4' => 'mp4', 'video/webm' => 'webm', 'text/plain' => 'txt'];
        $mime = $file->getMimeType();
        abort_unless(isset($allowed[$mime]), 422, 'Unsupported file type.');
        $extension = strtolower($file->getClientOriginalExtension());
        abort_unless($extension === $allowed[$mime] || ($mime === 'image/jpeg' && $extension === 'jpeg'), 422, 'File extension does not match its type.');
        if (str_starts_with($mime, 'image/')) {
            abort_unless(@getimagesize($file->getRealPath()) !== false, 422, 'Invalid image.');
        }

        $webp = in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true) ? ImageOptimizer::fromUploadedFile($file, 1600, 82) : null;
        if ($webp !== null) {
            $path = 'editor-media/'.Str::uuid().'.webp';
            abort_unless(Storage::disk('local')->put($path, $webp), 500, 'File storage failed.');
            $mime = 'image/webp';
            $size = strlen($webp);
        } else {
            $path = $file->storeAs('editor-media', Str::uuid().'.'.$allowed[$mime], 'local');
            abort_unless(is_string($path), 500, 'File storage failed.');
            $size = $file->getSize();
        }
        $id = DB::table('editor_media')->insertGetId(['path' => $path, 'mime' => $mime, 'size' => $size, 'title' => $title, 'alt' => $alt, 'created_at' => now(), 'updated_at' => now()]);

        return ['id' => $id, 'url' => '/editor-media/'.$id, 'mime' => $mime, 'size' => $size, 'title' => $title, 'alt' => $alt];
    }

    private function referencesMedia(mixed $value, int $id): bool
    {
        if (is_array($value)) {
            foreach ($value as $item) {
                if ($this->referencesMedia($item, $id)) {
                    return true;
                }
            }

            return false;
        }
        if (! is_string($value)) {
            return false;
        }

        // The numeric boundary keeps media 41 different from media 410.
        $pattern = '~\beditor-media/0*'.preg_quote((string) $id, '~').'(?![0-9])~i';
        for ($i = 0; $i < 3; $i++) {
            $decoded = str_ireplace(['\\/', '\\u002f'], '/', rawurldecode(html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8')));
            if ($decoded === $value) {
                break;
            }
            $value = $decoded;
        }

        return preg_match($pattern, $value) === 1;
    }

    public function assertUnused(int $id): void
    {
        $fields = [
            'content_entries' => ['cover_image', 'source_url'],
            'content_translations' => ['title', 'summary', 'body', 'seo_title', 'seo_description', 'character_details'],
            'translations' => ['value'],
        ];
        foreach ($fields as $table => $columns) {
            foreach (DB::table($table)->select($columns)->cursor() as $row) {
                abort_if($this->referencesMedia((array) $row, $id), 409, 'Media is still referenced by content.');
            }
        }

        foreach (DB::table('editor_revisions')->select('payload')->cursor() as $revision) {
            try {
                $data = json_decode($revision->payload, true, 512, JSON_THROW_ON_ERROR);
            } catch (\JsonException) {
                abort(409, 'A pending revision cannot be safely checked.');
            }
            abort_unless(is_array($data), 409, 'A pending revision cannot be safely checked.');
            $coverId = $data['cover_media_id'] ?? null;
            if ($coverId !== null) {
                abort_unless(is_int($coverId) || (is_string($coverId) && ctype_digit($coverId)), 409, 'A pending revision cannot be safely checked.');
                abort_if((int) $coverId === $id, 409, 'Media is still referenced by a pending revision.');
            }
            abort_if($this->referencesMedia($data, $id), 409, 'Media is still referenced by a pending revision.');
        }

        foreach ([config('character_details', []), EventSource::originals()->all(), BannerSource::originals()->all()] as $source) {
            abort_if($this->referencesMedia($source, $id), 409, 'Media is still referenced by site content.');
        }
    }
}

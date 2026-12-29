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
}

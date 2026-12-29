<?php

namespace App\Http;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Validator;

class EventSource
{
    public static function key(array $event): string
    {
        return 'source-'.$event['_id'];
    }

    public static function originals(): Collection
    {
        return collect(File::json(database_path('seeders/data/events.json'))['data']);
    }

    public static function rules(): array
    {
        return ['name' => ['required', 'string', 'max:255'], 'description' => ['nullable', 'string', 'max:10000'], 'start' => ['required', 'date'], 'end' => ['nullable', 'date', 'after_or_equal:start']];
    }

    public static function all(): Collection
    {
        $entries = DB::table('content_entries')
            ->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
            ->where('content_entries.type', 'event')->where('content_entries.status', 'published')
            ->where('content_translations.locale', 'ru')
            ->pluck('content_translations.body', 'content_entries.slug');

        return self::originals()->map(function (array $event) use ($entries): array {
            $body = $entries->get(self::key($event));
            $override = is_string($body) ? json_decode($body, true) : null;
            unset($event['_id']);
            $validator = Validator::make(is_array($override) ? $override : [], self::rules());

            return $validator->fails() ? $event : array_replace($event, $validator->validated());
        });
    }
}

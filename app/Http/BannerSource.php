<?php

namespace App\Http;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class BannerSource
{
    public static function originals(): Collection
    {
        return collect([
            'phase-1-character' => ['name' => 'Мстительный муравей', 'image' => '/images/banners/limited-character.webp', 'alt' => 'Баннер Золушки «Мстительный муравей»', 'subtitle' => 'Золушка', 'suffix' => ' · Игнис · отступник', 'rarity' => '5★', 'description' => 'С повышенным шансом: Бентам, Аргос и Фирто (4★).', 'start' => '2026-12-14T11:00:00+08:00', 'end' => '2027-01-04T11:59:00+08:00', 'period' => '14 декабря 2026 — 4 января 2027', 'phase' => 'Первая половина', 'update' => 'ОБНОВЛЕНИЕ 1.0'],
            'phase-1-motive' => ['name' => 'Пламя в её сердце', 'image' => '/images/banners/limited-motive.webp', 'alt' => 'Баннер мотива «Пламя в её сердце»', 'subtitle' => 'Тайна горящего камня', 'rarity' => '5★', 'description' => 'С повышенным шансом: Тайна кабинета, Тайна притворной искренности и Тайна сердцебиения (4★).'],
            'phase-2-character' => ['name' => 'Цветок на крови', 'image' => '/images/banners/red-rose-character.webp', 'alt' => 'Баннер Алой Розы «Цветок на крови»', 'subtitle' => 'Алая Роза', 'suffix' => ' · Игнис · спаситель', 'rarity' => '5★', 'start' => '2027-01-04T12:00:00+08:00', 'end' => '2027-01-25T05:59:00+08:00', 'period' => '4–25 января 2027', 'phase' => 'Вторая половина', 'update' => 'ОБНОВЛЕНИЕ 1.0'],
            'phase-2-motive' => ['name' => 'Войны роз', 'image' => '/images/banners/red-rose-motive.webp', 'alt' => 'Баннер мотива «Войны роз»', 'subtitle' => 'Тайна кровавой бойни', 'rarity' => '5★'],
            'future-character' => ['name' => 'Звезда в сумерках', 'image' => '/images/characters/bunsen.webp', 'alt' => 'Баннер Бунзен', 'subtitle' => 'Бунзен', 'suffix' => ' · Гравитас · страж', 'rarity' => '5★', 'start' => '2027-01-25', 'period' => 'С 25 января 2027 · дата окончания не объявлена', 'phase' => 'Будущие баннеры', 'update' => 'СЛЕДУЮЩЕЕ ОБНОВЛЕНИЕ'],
            'future-motive' => ['name' => 'Ни зова сердца, ни родного крова', 'image' => null, 'subtitle' => 'Сигнатурный мотив Бунзен'],
        ]);
    }

    public static function rules(): array
    {
        return ['name' => ['required', 'string', 'max:255'], 'image' => ['sometimes', 'nullable', 'string', 'max:2048', 'regex:~^/(?:images/[a-zA-Z0-9_/-]+\.(?:png|jpg|jpeg|webp|gif)|editor-media/[0-9]+)$~'], 'alt' => ['sometimes', 'nullable', 'string', 'max:255'], 'subtitle' => ['sometimes', 'nullable', 'string', 'max:255'], 'suffix' => ['sometimes', 'nullable', 'string', 'max:255'], 'rarity' => ['sometimes', 'nullable', 'string', 'max:30'], 'description' => ['sometimes', 'nullable', 'string', 'max:2000'], 'start' => ['sometimes', 'required', 'date'], 'end' => ['sometimes', 'nullable', 'date', 'after_or_equal:start'], 'period' => ['sometimes', 'required', 'string', 'max:255'], 'phase' => ['sometimes', 'required', 'string', 'max:255'], 'update' => ['sometimes', 'required', 'string', 'max:255']];
    }

    public static function all(): Collection
    {
        $entries = DB::table('content_entries')->join('content_translations', 'content_entries.id', '=', 'content_translations.content_entry_id')
            ->where('content_entries.type', 'banner')->where('content_entries.status', 'published')->where('content_translations.locale', 'ru')
            ->pluck('content_translations.body', 'content_entries.slug');

        return self::originals()->map(function (array $original, string $id) use ($entries): array {
            $body = $entries->get('schedule-'.$id);
            $data = is_string($body) ? json_decode($body, true) : null;
            $validator = Validator::make(is_array($data) ? $data : [], self::rules());

            return $validator->fails() ? $original : array_replace($original, array_intersect_key($validator->validated(), $original));
        });
    }
}

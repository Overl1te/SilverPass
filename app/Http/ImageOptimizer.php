<?php

namespace App\Http;

use Illuminate\Http\UploadedFile;

class ImageOptimizer
{
    public static function fromUploadedFile(UploadedFile $file, int $maxDimension = 1600, int $quality = 82): ?string
    {
        $path = $file->getRealPath();
        if (! is_string($path) || ! is_file($path)) {
            return null;
        }
        $mime = $file->getMimeType();
        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            return null;
        }
        $binary = @file_get_contents($path);
        if (! is_string($binary) || $binary === '') {
            return null;
        }
        $orientation = 1;
        if ($mime === 'image/jpeg' && function_exists('exif_read_data')) {
            $exif = @exif_read_data($path);
            if (is_array($exif) && isset($exif['Orientation'])) {
                $orientation = (int) $exif['Orientation'];
            }
        }

        return self::toWebp($binary, $maxDimension, $quality, $orientation);
    }

    public static function toWebp(string $binary, int $maxDimension = 1600, int $quality = 82, int $orientation = 1): ?string
    {
        if (! function_exists('imagecreatefromstring') || ! function_exists('imagewebp')) {
            return null;
        }
        $source = @imagecreatefromstring($binary);
        if (! $source) {
            return null;
        }
        if (! imageistruecolor($source)) {
            @imagepalettetotruecolor($source);
        }
        if (in_array($orientation, [2, 3, 4, 5, 6, 7, 8], true)) {
            $angle = match ($orientation) {
                3, 4 => 180,
                5, 6 => -90,
                7, 8 => 90,
                default => 0,
            };
            if ($angle !== 0) {
                $rotated = @imagerotate($source, $angle, 0);
                if ($rotated) {
                    imagedestroy($source);
                    $source = $rotated;
                }
            }
        }
        $width = imagesx($source);
        $height = imagesy($source);
        if ($width < 1 || $height < 1) {
            imagedestroy($source);

            return null;
        }
        $scale = min(1, $maxDimension / max($width, $height));
        if ($scale < 1) {
            $resized = @imagescale($source, max(1, (int) round($width * $scale)), max(1, (int) round($height * $scale)), IMG_BICUBIC);
            if ($resized) {
                imagedestroy($source);
                $source = $resized;
            }
        }
        ob_start();
        $saved = @imagewebp($source, null, $quality);
        $output = ob_get_clean();
        imagedestroy($source);

        return $saved && is_string($output) && $output !== '' ? $output : null;
    }
}

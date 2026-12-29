<?php

namespace App\Http;

use Illuminate\Support\Str;

class ArticleRenderer
{
    public static function render(string $body, bool $tableOfContents = true): string
    {
        $html = Str::markdown($body, ['html_input' => 'escape', 'allow_unsafe_links' => false, 'renderer' => ['soft_break' => "<br>\n"]]);
        // The surrounding page already supplies its H1. Keep imported Markdown headings within the article hierarchy.
        $html = str_replace(['<h1>', '</h1>'], ['<h2>', '</h2>'], $html);
        $html = self::renderImages($html);
        $html = preg_replace_callback('~<p><a href="([^"]+)">Видео</a></p>~u', function (array $matches): string {
            $url = html_entity_decode($matches[1], ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $parts = parse_url($url);
            if (! is_array($parts) || ($parts['scheme'] ?? '') !== 'https') {
                return $matches[0];
            }
            $host = strtolower($parts['host'] ?? '');
            $path = $parts['path'] ?? '';
            parse_str($parts['query'] ?? '', $query);
            $id = match (true) {
                $host === 'youtu.be' => ltrim($path, '/'),
                in_array($host, ['youtube.com', 'www.youtube.com', 'm.youtube.com'], true) && $path === '/watch' => $query['v'] ?? '',
                in_array($host, ['youtube.com', 'www.youtube.com', 'm.youtube.com'], true) && preg_match('~^/(?:shorts|embed)/([A-Za-z0-9_-]{11})$~', $path, $idMatch) === 1 => $idMatch[1],
                default => '',
            };
            if (! is_string($id) || ! preg_match('/^[A-Za-z0-9_-]{11}$/', $id)) {
                return $matches[0];
            }

            return '<div class="article-video"><iframe src="https://www.youtube-nocookie.com/embed/'.$id.'" title="Видео YouTube" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>';
        }, $html);

        if (! $tableOfContents) {
            return $html;
        }

        $headings = [];
        $html = preg_replace_callback('~<h([23])>(.*?)</h\1>~s', function (array $matches) use (&$headings): string {
            $id = 'article-section-'.(count($headings) + 1);
            $title = html_entity_decode(strip_tags($matches[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $headings[] = ['id' => $id, 'title' => $title, 'level' => $matches[1]];

            return '<h'.$matches[1].' id="'.$id.'">'.$matches[2].'</h'.$matches[1].'>';
        }, $html);
        if ($headings === []) {
            return $html;
        }
        $navigation = '<nav class="article-toc" aria-label="Содержание статьи"><strong>Содержание</strong><ol>';
        foreach ($headings as $heading) {
            $navigation .= '<li class="article-toc-level-'.$heading['level'].'"><a href="#'.$heading['id'].'">'.e($heading['title']).'</a></li>';
        }

        return $navigation.'</ol></nav>'.$html;
    }

    private static function renderImages(string $html): string
    {
        $parts = preg_split('~(<pre\b[^>]*>.*?</pre>|<code\b[^>]*>.*?</code>)~is', $html, -1, PREG_SPLIT_DELIM_CAPTURE);

        foreach ($parts as $index => $part) {
            if ($index % 2 === 1) {
                continue;
            }
            $parts[$index] = preg_replace_callback('~&lt;img\b(?:(?!&gt;).)*&gt;~is', function (array $matches): string {
                $tag = html_entity_decode($matches[0], ENT_QUOTES | ENT_HTML5, 'UTF-8');
                $document = new \DOMDocument;
                $previous = libxml_use_internal_errors(true);
                $document->loadHTML('<?xml encoding="utf-8" ?>'.$tag, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
                libxml_clear_errors();
                libxml_use_internal_errors($previous);
                $image = $document->getElementsByTagName('img')->item(0);
                if (! $image) {
                    return $matches[0];
                }
                $src = trim($image->getAttribute('src'));
                $isLocal = preg_match('~^/images/[a-zA-Z0-9_./-]+$~', $src) && ! str_contains($src, '..');
                $isHttps = filter_var($src, FILTER_VALIDATE_URL) && strtolower((string) parse_url($src, PHP_URL_SCHEME)) === 'https';
                if (! $isLocal && ! $isHttps) {
                    return $matches[0];
                }
                $result = '<img src="'.e($src).'" alt="'.e($image->getAttribute('alt')).'"';
                $style = $image->getAttribute('style');
                foreach (['width', 'height'] as $dimension) {
                    $value = $image->getAttribute($dimension);
                    if (! preg_match('/^[0-9]{1,4}$/', $value) && preg_match('/(?:^|;)\s*'.$dimension.'\s*:\s*([0-9]{1,4})px\s*(?:;|$)/i', $style, $size)) {
                        $value = $size[1];
                    }
                    if (preg_match('/^[0-9]{1,4}$/', $value) && (int) $value > 0) {
                        $result .= ' '.$dimension.'="'.(int) $value.'"';
                    }
                }

                return $result.' loading="lazy">';
            }, $part);
        }

        return implode('', $parts);
    }
}

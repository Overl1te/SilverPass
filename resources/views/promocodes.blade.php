@extends('tool')
@section('title', 'Промокоды')
@section('description', 'Промокоды Silver Palace и награды за их активацию.')
@section('seo_title', 'Промокоды Silver Palace — коды и награды')
@section('seo_description', 'Промокоды Silver Palace: список кодов, награды и инструкция по их активации. Проверяйте срок действия кодов.')
@section('tool')
@php
    $guideHtml = $guide ? \App\Http\ArticleRenderer::render($guide->body ?? '') : '';
    preg_match('~^<nav class="article-toc".*?</nav>~s', $guideHtml, $contentsMatch);
    $contents = $contentsMatch[0] ?? '';
    $guideHtml = substr($guideHtml, strlen($contents));
@endphp
<div class="promo-layout">
<div class="promo-main">
<section id="promo-codes" class="panel tool-panel promo-panel">
    <p class="tool-note promo-note">Срок действия и доступность кодов могут меняться.</p>
    <div class="promo-list">
    @forelse($entries as $entry)
        <article class="promo-card">
            <div class="promo-card-content">
                <h2><a href="{{ route('library.show', ['type' => 'promo', 'slug' => $entry->slug]) }}">{{ $entry->title }}</a></h2>
                <p>{{ $entry->summary }}</p>
            </div>
            <button type="button" class="promo-copy" data-code="{{ $entry->title }}">Скопировать код</button>
        </article>
    @empty
        <p class="tool-note">Промокоды пока не опубликованы.</p>
    @endforelse
    </div>
</section>
@if($guide)
    <section id="promo-guide" class="panel tool-panel promo-guide">
        <h2>{{ $guide->title }}</h2>
        <div class="entry-body">{!! $guideHtml !!}</div>
    </section>
@endif
</div>
<aside class="promo-contents" aria-label="Навигация по странице">
    <div class="article-toc">
        <strong>Содержание</strong>
        <ol>
            <li><a href="#promo-codes">Промокоды</a></li>
            @if($guide)<li><a href="#promo-guide">{{ $guide->title }}</a></li>@endif
        </ol>
        @if($contents){!! $contents !!}@endif
    </div>
</aside>
</div>
<script>
    document.querySelectorAll('.promo-copy').forEach(button => {
        button.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(button.dataset.code);
                button.textContent = 'Скопировано';
            } catch {
                button.textContent = 'Не удалось скопировать';
            }
        });
    });
</script>
@endsection

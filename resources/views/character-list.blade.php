<div class="character-grid catalog-grid" id="character-list">
    @forelse($entries as $character)
        @php($profile = config('character_profiles.'.$character->slug))
        @php($displayName = config('character_names')[$character->title] ?? $character->title)
        <a class="character-card" data-character-name="{{ $displayName }} {{ $character->title }}" data-element="{{ $profile['element'] ?? '' }}" data-role="{{ $profile['role'] ?? '' }}" data-rarity="{{ $profile['rarity'] ?? '' }}" data-collection-item data-collection-type="character" data-collection-slug="{{ $character->slug }}" data-collection-title="{{ $displayName }}" href="{{ route('library.show', ['type' => 'character', 'slug' => $character->slug]) }}">
            <span class="character-art">@if($profile)<img src="{{ asset('images/characters/thumbs/'.$character->slug.'.webp') }}" alt="" loading="lazy">@else<span class="character-monogram" aria-hidden="true">{{ mb_substr($displayName, 0, 1) }}</span>@endif @if($character->slug === 'cinderella')<span class="character-new-badge">НОВОЕ</span>@endif</span>
            <span class="character-card-copy">@if($profile && $profile['rarity'])<span class="character-stars character-stars--{{ $profile['rarity'] }}" aria-label="{{ $profile['rarity'] }} звёзд">{{ str_repeat('★', $profile['rarity']) }}</span>@endif<strong>{{ $displayName }}</strong>@if($profile)<span class="character-status">@include('resonance', ['element' => $profile['element'] ?? null])@if(! empty($profile['element']) && ! empty($profile['role'])) · @endif{{ $profile['role'] ?? '' }}</span>@endif</span>
        </a>
    @empty
        <p>{{ $text['library.empty'] ?? '' }}</p>
    @endforelse
</div>

@extends('layout')
@section('description', 'Документы проекта SilverPass.')
@section('content')
<article class="legal-page">
    <p class="eyebrow">Документы SilverPass</p>
    <h1>@yield('title')</h1>
    @yield('legal')
</article>
@endsection

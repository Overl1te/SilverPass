@extends('layout')
@section('content')
<header class="page-heading">
    <h1>@yield('title')</h1>
    <p class="tool-intro">@yield('description')</p>
</header>
@yield('tool')
@endsection

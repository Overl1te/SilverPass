<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><meta name="csrf-token" content="{{ csrf_token() }}">
<title>{{ $text['admin.title'] ?? '' }}</title>
@vite(['resources/css/app.css', 'resources/js/admin.jsx'])</head>
<body><div id="admin"></div><script>window.adminData = {{ Illuminate\Support\Js::from(['text' => $text, 'authenticated' => $authenticated, 'characterNames' => config('character_names')]) }};</script></body></html>

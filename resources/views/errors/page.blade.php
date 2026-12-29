@php
    $code = $exception->getStatusCode();
    [$heading, $description] = match ($code) {
        401 => ['Требуется авторизация', 'Войдите в аккаунт, чтобы открыть эту страницу.'],
        403 => ['Доступ закрыт', 'Похоже, у вас нет доступа к этой странице.'],
        404 => ['Страница не найдена', 'Кажется, эта страница затерялась на улицах Сильвернии. Проверьте адрес или вернитесь на главную.'],
        419 => ['Время сессии истекло', 'Обновите страницу и попробуйте ещё раз.'],
        429 => ['Слишком много запросов', 'Пожалуйста, подождите немного и попробуйте снова.'],
        500 => ['Что-то пошло не так', 'На сервере произошла ошибка. Попробуйте вернуться немного позже.'],
        503 => ['Сайт временно недоступен', 'Возможно, сейчас ведутся технические работы. Пожалуйста, зайдите чуть позже.'],
        default => $code >= 500
            ? ['Что-то пошло не так', 'Сервис временно недоступен. Попробуйте вернуться немного позже.']
            : ['Не удалось открыть страницу', 'Проверьте адрес или вернитесь на главную страницу.'],
    };
@endphp
<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>{{ $code }} — {{ $heading }} · SilverPass</title>
    <link rel="icon" type="image/png" sizes="64x64" href="{{ asset('images/silverpass-mascot-favicon-64.png') }}">
    <style>
        @font-face { font-family: Cormorant; src: url('{{ asset('fonts/cormorant-garamond.woff2') }}') format('woff2'); font-weight: 300 700; font-display: swap; }
        @font-face { font-family: Manrope; src: url('{{ asset('fonts/manrope.woff2') }}') format('woff2'), url('{{ asset('fonts/manrope.ttf') }}') format('truetype'); font-weight: 200 800; font-display: swap; }
        * { box-sizing: border-box; }
        body { margin: 0; min-height: 100vh; color: #f2e9d7; background: #0c1219; font: 500 15px/1.65 Manrope, sans-serif; }
        a { color: inherit; }
        a:focus-visible { outline: 2px solid #dec08c; outline-offset: 5px; }
        .shell { min-height: 100vh; display: flex; flex-direction: column; padding: 32px clamp(24px, 6vw, 88px); background: linear-gradient(90deg, #0c1219e8, #171820b3), url('{{ asset('images/palace-pattern.svg') }}') center / 180px repeat, #171820; }
        .brand { align-self: flex-start; text-decoration: none; font: 700 30px/.9 Cormorant, serif; }
        .brand span { color: #dec08c; }
        main { width: min(100%, 1100px); margin: auto; padding: 80px 0; }
        .panel { max-width: 640px; padding: clamp(24px, 5vw, 56px); border: 1px solid #ad98777a; outline: 1px solid #ad98772b; outline-offset: -10px; background: linear-gradient(145deg, #1d2730f5, #111821f7); box-shadow: 0 24px 80px #0005; }
        .label { margin: 0; color: #dec08c; text-transform: uppercase; letter-spacing: .18em; font-size: 11px; font-weight: 800; }
        .code { margin: 20px 0 0; color: #dec08c; font: 600 clamp(80px, 15vw, 150px)/.8 Cormorant, serif; }
        h1 { margin: 24px 0 14px; font: 600 clamp(38px, 6vw, 64px)/1 Cormorant, serif; letter-spacing: -.03em; }
        .description { max-width: 48ch; margin: 0; color: #b7bec6; }
        .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }
        .button { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; padding: 9px 17px; border: 1px solid #dec08c; background: #dec08c; color: #181510; text-decoration: none; font-size: 13px; font-weight: 800; }
        .button:hover { background: #f3d8a7; }
        footer { color: #b7bec6; font-size: 11px; }
        @media (max-width: 600px) { .shell { padding: 25px 20px; } main { padding: 64px 0; } }
    </style>
</head>
<body>
    <div class="shell">
        <a class="brand" href="{{ url('/') }}">Silver<span>Pass</span></a>
        <main>
            <section class="panel" aria-labelledby="error-heading">
                <p class="label">SilverPass / Ошибка</p>
                <p class="code" aria-label="Код ошибки {{ $code }}">{{ $code }}</p>
                <h1 id="error-heading">{{ $heading }}</h1>
                <p class="description">{{ $description }}</p>
                <div class="actions"><a class="button" href="{{ url('/') }}">На главную <span aria-hidden="true">&nbsp; →</span></a></div>
            </section>
        </main>
        <footer>SilverPass · Путеводитель по миру Silver Palace</footer>
    </div>
</body>
</html>

<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="csrf-token" content="{{ csrf_token() }}"><title>Редактор SilverPass</title></head>
<body><main><h1>Редактор SilverPass</h1>
<form id="login"><label>Токен <input name="token" type="password" autocomplete="off" required></label> <button>Войти</button></form>
<button id="logout" type="button">Выйти</button>
<p>Все действия выполняются с правами выданного токена. Для редактирования опубликованного материала создаётся черновая редакция.</p>
<form id="upload"><label>Файл <input type="file" name="file" required></label> <label>Название <input name="title"></label> <label>Альтернативный текст <input name="alt"></label> <button>Загрузить</button></form>
<form id="api"><label>Метод <select name="method"><option>GET</option><option>POST</option><option>PUT</option><option>DELETE</option></select></label> <label>Путь API <input name="path" value="entries" required></label><p><label>JSON<br><textarea name="body" rows="12" cols="80"></textarea></label></p><button>Выполнить</button></form>
<pre id="result" aria-live="polite"></pre></main>
<script>
(() => {
 const output = document.getElementById('result'), csrf = document.querySelector('meta[name="csrf-token"]');
 const send = async (url, options) => { const response = await fetch(url, options); const data = await response.json(); if (!response.ok) throw Error(JSON.stringify(data, null, 2)); return data; };
 const headers = () => ({ Accept: 'application/json', 'X-CSRF-TOKEN': csrf.content });
 document.getElementById('login').onsubmit = async e => { e.preventDefault(); const input = e.currentTarget.elements.token; try { const data = await send('/editor/login', { method: 'POST', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify({ token: input.value }) }); csrf.content = data.csrf; output.textContent = 'Вход выполнен.'; } catch (error) { output.textContent = error.message; } finally { input.value = ''; } };
 document.getElementById('logout').onclick = async () => { try { await send('/editor/logout', { method: 'POST', headers: headers() }); location.reload(); } catch (error) { output.textContent = error.message; } };
 document.getElementById('upload').onsubmit = async e => { e.preventDefault(); try { output.textContent = JSON.stringify(await send('/editor/api/media', { method: 'POST', headers: headers(), body: new FormData(e.currentTarget) }), null, 2); } catch (error) { output.textContent = error.message; } };
 document.getElementById('api').onsubmit = async e => { e.preventDefault(); const f = e.currentTarget, path = f.elements.path.value; if (!/^[a-z0-9/?&=_%.\-]+$/i.test(path) || path.includes('..')) { output.textContent = 'Неверный путь'; return; } try { const method = f.elements.method.value; const body = f.elements.body.value; output.textContent = JSON.stringify(await send('/editor/api/' + path, { method, headers: { ...headers(), 'Content-Type': 'application/json' }, body: method === 'GET' || !body ? undefined : JSON.stringify(JSON.parse(body)) }), null, 2); } catch (error) { output.textContent = error.message; } };
})();
</script></body></html>

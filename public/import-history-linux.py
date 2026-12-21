#!/usr/bin/env python3
# ============================================================================
#  Silver Palace — импорт истории круток
#  Copyright (C) 2025  Overl1te
#
#  This program is free software: you can redistribute it and/or modify
#  it under the terms of the GNU General Public License as published by
#  the Free Software Foundation, either version 3 of the License, or
#  (at your option) any later version.
#
#  This program is distributed in the hope that it will be useful,
#  but WITHOUT ANY WARRANTY; without even the implied warranty of
#  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
#  GNU General Public License for more details.
#
#  You should have received a copy of the GNU General Public License
#  along with this program.  If not, see <https://www.gnu.org/licenses/>.
# ============================================================================

# SPDX-License-Identifier: GPL-3.0-or-later
# Derived from import-history.ps1, Copyright (C) 2025 Overl1te.
# Dependencies (source): Python 3.9+, cryptography, Wine/Proton and
# history-unprotect.exe (built from history-unprotect.c with MinGW-w64:
# x86_64-w64-mingw32-gcc -O2 -o history-unprotect.exe history-unprotect.c -lcrypt32).
# The standalone distribution bundles Python, cryptography and the helper.
import argparse
import base64
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import ssl
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zlib

SERVER_KEY = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEkd8yy112w3su3dipez5r14KmsZ1U7Yz4lWB6KOwQgbSg5i2/c6c1qwPaVvNngZq5TNw6itYAlIn7U5MrLcT5GQ=='
GACHA_SECRET = 'x8flJNZFMnUbEoJtueR2cyr0ytNEfs7h'
WORLDS = {'976': ('asia', '28800'), '977': ('hmt', '28800'), '978': ('eu', '3600'), '979': ('na', '-18000')}
POOLS = ('2001', '1001', '3001', '1002', '4001')
POOL_NAMES = ('Ивентовые персонажи', 'Стандартные персонажи', 'Ивентовые мотивы',
              'Стандартные мотивы', 'Баннер новичка')


def paint(text, code):
    if sys.stdout.isatty() and os.environ.get('TERM') != 'dumb' and 'NO_COLOR' not in os.environ:
        return f'\033[{code}m{text}\033[0m'
    return text


def heading():
    print()
    print(paint('  ◆  S I L V E R P A S S', '1;38;5;222'))
    print(paint('  ИСТОРИЯ ОТКРОВЕНИЙ  /  LINUX', '38;5;247'))
    print(paint('  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', '38;5;179'))


def status(icon, text, color='38;5;114'):
    print(f'  {paint(icon, color)}  {text}', flush=True)


def banner_progress(completed, name):
    filled = completed * 20 // len(POOLS)
    bar = paint('━' * filled, '38;5;114') + paint('─' * (20 - filled), '38;5;240')
    status('◆', f'[{bar}]  {completed}/{len(POOLS)}  {name}', '38;5;222')


def copy_keys(keys):
    # Native clipboard tools keep ownership after the importer exits. Pass the
    # credentials via stdin, never as process arguments or terminal output.
    commands = []
    if os.environ.get('WAYLAND_DISPLAY'):
        commands.append(['wl-copy', '--type', 'text/plain;charset=utf-8'])
    if os.environ.get('DISPLAY'):
        commands.extend([['xclip', '-selection', 'clipboard', '-in'],
                         ['xsel', '--clipboard', '--input']])
    env = os.environ.copy()
    if getattr(sys, 'frozen', False):
        original = env.pop('LD_LIBRARY_PATH_ORIG', None)
        if original is None:
            env.pop('LD_LIBRARY_PATH', None)
        else:
            env['LD_LIBRARY_PATH'] = original
    for command in commands:
        if not shutil.which(command[0]):
            continue
        try:
            subprocess.run(command, input=keys.encode('utf-8'), stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL, env=env, check=True, timeout=10)
            return True
        except (OSError, subprocess.SubprocessError):
            continue
    return False




def read_varint(data, pos):
    value = 0
    for shift in range(0, 70, 7):
        if pos >= len(data):
            raise ValueError('Повреждены данные сессии.')
        byte = data[pos]; pos += 1
        value |= (byte & 127) << shift
        if byte < 128:
            return value, pos
    raise ValueError('Повреждены данные сессии.')


def parse_store(data, crc):
    if len(data) < 8 or len(crc) < 36:
        raise ValueError('Неполные данные сессии.')
    version = struct.unpack_from('<I', crc, 4)[0]
    size = struct.unpack_from('<I', crc, 28)[0] if version >= 4 else struct.unpack_from('<I', data)[0]
    digest = struct.unpack_from('<I', crc, 0)[0]

    def valid_checksum(length, checksum):
        return 0 < length <= len(data) - 4 and zlib.crc32(data[4:4 + length]) == checksum

    if not valid_checksum(size, digest):
        if version < 4 or len(crc) < 40:
            raise ValueError('Контрольная сумма сессии не совпадает.')
        backup, backup_digest = struct.unpack_from('<II', crc, 32)
        if not valid_checksum(backup, backup_digest):
            raise ValueError('Контрольная сумма сессии не совпадает.')
        size = backup
    end = 4 + size
    _, pos = read_varint(data[:end], 4)
    items = {}
    while pos < end:
        length, pos = read_varint(data[:end], pos)
        if not 0 < length <= 300 or pos + length > end:
            raise ValueError('Повреждены данные сессии.')
        key = data[pos:pos + length].decode('utf-8'); pos += length
        length, pos = read_varint(data[:end], pos)
        if pos + length > end:
            raise ValueError('Повреждены данные сессии.')
        items[key] = data[pos:pos + length]; pos += length
    return items


def kv_string(value):
    if not value:
        return ''
    length, pos = read_varint(value, 0)
    if pos + length > len(value):
        raise ValueError('Повреждены данные сессии.')
    return value[pos:pos + length].decode('utf-8')


SESSION_FILES = ('HeSDK', 'HeSDK.crc', '.kv_mk.bin')
EXCLUDED = {'.cache', '.git', 'node_modules', 'proc', 'sys', 'dev', 'dosdevices'}


def xdg_paths():
    home = Path.home()
    return (Path(os.environ.get('XDG_DATA_HOME') or home / '.local/share'),
            Path(os.environ.get('XDG_CONFIG_HOME') or home / '.config'))


def is_prefix(path):
    return (path / 'drive_c').is_dir() and (path / 'user.reg').is_file()


def game_prefix(path):
    # The launcher registers the device in the actual game prefix. Runner
    # templates and unrelated Wine installations usually lack this entry.
    for name in ('user.reg', 'system.reg'):
        try:
            if b'silverpalacelauncherglobal' in (path / name).read_bytes().lower():
                return True
        except OSError:
            pass
    return False


def steam_libraries():
    home = Path.home()
    data, _ = xdg_paths()
    roots = {data / 'Steam', home / '.steam/steam', home / '.steam/root',
             home / '.var/app/com.valvesoftware.Steam/data/Steam'}
    libraries = set(roots)
    for root in roots:
        try:
            config = (root / 'steamapps/libraryfolders.vdf').read_text(encoding='utf-8')
        except (OSError, UnicodeError):
            continue
        for path in re.findall(r'"path"\s+"((?:\\.|[^"\\])+)"', config):
            libraries.add(Path(path.replace('\\\\', '\\').replace('\\"', '"')))
    return {path.resolve() for path in libraries if path.is_dir()}


def running_game_prefixes():
    # The environment of the current user's running game can identify custom
    # launcher profiles, including prefixes outside the usual search roots.
    prefixes = set()
    for process in Path('/proc').glob('[0-9]*'):
        try:
            if not (process / 'comm').read_text().casefold().startswith('silverpalace'):
                continue
            variables = (process / 'environ').read_bytes().split(b'\0')
            for variable in variables:
                name, _, value = variable.partition(b'=')
                if name == b'WINEPREFIX':
                    prefixes.add(Path(os.fsdecode(value)))
                elif name == b'STEAM_COMPAT_DATA_PATH':
                    prefixes.add(Path(os.fsdecode(value)) / 'pfx')
        except OSError:
            continue
    return prefixes


def known_prefixes():
    home = Path.home()
    data, config = xdg_paths()
    patterns = {
        data: ('nadare/profiles/*/prefix', 'nadare/runners/*/files/share/default_pfx',
               'lutris/prefixes/*', 'bottles/bottles/*', 'Steam/steamapps/compatdata/*/pfx'),
        config: ('heroic/tools/proton/*/files/share/default_pfx',),
        home: ('Games/*/prefix', 'Games/Heroic/Prefixes/*', '.steam/steam/steamapps/compatdata/*/pfx',
               '.var/app/com.usebottles.bottles/data/bottles/bottles/*',
               '.var/app/com.heroicgameslauncher.hgl/config/heroic/tools/proton/*/files/share/default_pfx',
               '.var/app/com.valvesoftware.Steam/data/Steam/steamapps/compatdata/*/pfx', '.wine'),
    }
    paths = [path for root, globs in patterns.items() for pattern in globs for path in root.glob(pattern)]
    paths.extend(path for library in steam_libraries() for path in library.glob('steamapps/compatdata/*/pfx'))
    paths.extend(running_game_prefixes())
    if os.environ.get('WINEPREFIX'):
        paths.append(Path(os.environ['WINEPREFIX']))
    if os.environ.get('STEAM_COMPAT_DATA_PATH'):
        paths.append(Path(os.environ['STEAM_COMPAT_DATA_PATH']) / 'pfx')
    return {path.expanduser().resolve() for path in paths if is_prefix(path)}


def discover(roots, prefixes):
    sessions = set()
    visited = set()
    for root in roots:
        if not root.is_dir():
            continue
        for directory, dirs, files in os.walk(root, followlinks=False):
            path = Path(directory)
            if path in visited:
                dirs[:] = []
                continue
            visited.add(path)
            depth = len(path.relative_to(root).parts)
            dirs[:] = [name for name in dirs if name not in EXCLUDED] if depth < 12 else []
            if is_prefix(path):
                prefixes.add(path.resolve())
            if path.parts[-3:] == ('Saved', 'HeSDKGlobal', 'Data') and set(SESSION_FILES).issubset(files):
                sessions.add(path.resolve())
                dirs[:] = []
    return sessions


def session_candidates(sessions, prefixes, explicit_prefix=None):
    candidates = []
    game_prefixes = {prefix for prefix in prefixes if game_prefix(prefix) and prefix.name != 'default_pfx'}
    for session in sessions:
        internal = [prefix for prefix in prefixes if prefix in session.parents]
        if explicit_prefix:
            associated = [explicit_prefix]
        elif internal:
            associated = [max(internal, key=lambda path: len(path.parts))]
        else:
            # Portable installations (Nadare, Lutris, etc.) often put install
            # and prefix side by side inside a dedicated game directory.
            nearby = [prefix for prefix in game_prefixes if prefix.parent in session.parents]
            if nearby:
                depth = max(len(prefix.parent.parts) for prefix in nearby)
                associated = [prefix for prefix in nearby if len(prefix.parent.parts) == depth]
            else:
                associated = sorted(game_prefixes)
        for prefix in associated:
            try:
                modified = (session / 'HeSDK').stat().st_mtime
            except OSError:
                continue
            candidates.append((session, prefix, modified))
    return sorted(candidates, key=lambda candidate: (-candidate[2], str(candidate[0]), str(candidate[1])))


def read_session(data_dir):
    # Keep all three files together and verify that none changed during the
    # snapshot. TemporaryDirectory is private and removes the copies on exit.
    for attempt in range(4):
        try:
            def fingerprint():
                return [(stat.st_ino, stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns)
                        for stat in ((data_dir / name).stat() for name in SESSION_FILES)]

            before = fingerprint()
            with tempfile.TemporaryDirectory(prefix='silverpass-session-') as temporary:
                snapshot = Path(temporary)
                for name in SESSION_FILES:
                    shutil.copyfile(data_dir / name, snapshot / name)
                if before != fingerprint():
                    raise ValueError('Сессия обновляется.')
                items = parse_store((snapshot / 'HeSDK').read_bytes(), (snapshot / 'HeSDK.crc').read_bytes())
                master_blob = (snapshot / '.kv_mk.bin').read_bytes()
                if not master_blob or not items.get('HeSDKAccount.HeSDKUserInfo_onekey'):
                    raise ValueError('Сессия отсутствует.')
                return items, master_blob
        except (OSError, ValueError):
            if attempt == 3:
                raise RuntimeError('Не удалось прочитать согласованные данные сессии. Войдите в игру и повторите попытку.') from None
            time.sleep(0.25 * 2 ** attempt)


def run_checked(command, **kwargs):
    try:
        return subprocess.run(command, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90, **kwargs).stdout
    except (OSError, subprocess.SubprocessError) as error:
        raise RuntimeError('Не удалось запустить Wine или вспомогательную программу. Проверьте Wine и выбранный префикс.') from error


def find_wine(prefix):
    data, config = xdg_paths()
    # Proton records its template path in config_info. Use the same Wine
    # version as the game whenever available, before falling back to PATH.
    try:
        for line in (prefix / 'config_info').read_text().splitlines():
            template = Path(line)
            if template.name == 'default_pfx' and template.is_absolute():
                wine = template.parent.parent / 'bin/wine'
                if os.access(wine, os.X_OK):
                    return str(wine)
    except OSError:
        pass
    installed = shutil.which('wine')
    if installed:
        return installed
    patterns = [(data, 'nadare/runners/*/files/bin/wine'),
                (data, 'lutris/runners/wine/*/bin/wine'),
                (data, 'bottles/runners/*/bin/wine'),
                (data, 'Steam/compatibilitytools.d/*/files/bin/wine'),
                (data, 'Steam/steamapps/common/Proton*/files/bin/wine'),
                (config, 'heroic/tools/wine/*/bin/wine'),
                (config, 'heroic/tools/proton/*/files/bin/wine'),
                (Path.home(), '.steam/root/compatibilitytools.d/*/files/bin/wine'),
                (Path.home(), '.var/app/com.usebottles.bottles/data/bottles/runners/*/bin/wine'),
                (Path.home(), '.var/app/com.heroicgameslauncher.hgl/config/heroic/tools/*/*/files/bin/wine'),
                (Path.home(), '.var/app/com.heroicgameslauncher.hgl/config/heroic/tools/wine/*/bin/wine'),
                (Path.home(), '.var/app/net.lutris.Lutris/data/lutris/runners/wine/*/bin/wine')]
    patterns.extend((library, 'steamapps/common/Proton*/files/bin/wine') for library in steam_libraries())
    candidates = sorted({str(path) for root, pattern in patterns for path in root.glob(pattern)
                         if os.access(path, os.X_OK)}, reverse=True)
    if candidates:
        return candidates[0]
    raise RuntimeError('Wine или Proton не найден. Укажите путь к Wine через --wine.')


def unprotect(blob, wine, prefix):
    helper = Path(getattr(sys, '_MEIPASS', Path(__file__).resolve().parent)) / 'history-unprotect.exe'
    if not helper.is_file():
        raise RuntimeError('Вспомогательная программа не найдена. Скачайте полную сборку со страницы импорта.')
    env = {**os.environ, 'WINEPREFIX': str(prefix), 'WINEDEBUG': '-all'}
    return run_checked([wine, str(helper)], input=blob, env=env)


def device_udid(wine, prefix):
    env = {**os.environ, 'WINEPREFIX': str(prefix), 'WINEDEBUG': '-all'}
    for key in (r'HKLM\Software\Happyelements\SilverPalaceLauncherGlobal', r'HKCU\Software\Happyelements\SilverPalaceLauncherGlobal', r'HKLM\Software\WOW6432Node\Happyelements\SilverPalaceLauncherGlobal'):
        try:
            output = run_checked([wine, 'reg', 'query', key, '/v', 'DeviceUDID'], env=env).decode('utf-8', errors='replace')
            match = re.search(r'DeviceUDID\s+REG_SZ\s+([^\r\n]+)', output, re.I)
            if match:
                return match.group(1).strip()
        except RuntimeError:
            continue
    raise RuntimeError('Идентификатор устройства не найден в реестре префикса. Проверьте выбранный префикс и вход в игру.')


def load_user(items, master):
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    from cryptography.hazmat.primitives.padding import PKCS7
    digest = hashlib.sha256(master).hexdigest().encode('ascii')
    decryptor = Cipher(algorithms.AES(digest[:24]), modes.CBC(digest[24:40])).decryptor()
    plaintext = decryptor.update(base64.b64decode(kv_string(items['HeSDKAccount.HeSDKUserInfo_onekey']), validate=True)) + decryptor.finalize()
    unpadder = PKCS7(128).unpadder()
    return json.loads(unpadder.update(plaintext) + unpadder.finalize())


def tls_context():
    # Bundled OpenSSL may use paths from the distribution where it was built.
    # Prefer the current Linux system trust store, while honoring user overrides.
    if not (os.environ.get('SSL_CERT_FILE') or os.environ.get('SSL_CERT_DIR')):
        for path in ('/etc/ssl/certs/ca-certificates.crt',
                     '/etc/pki/tls/certs/ca-bundle.crt',
                     '/etc/ssl/ca-bundle.pem', '/etc/ssl/cert.pem'):
            if Path(path).is_file():
                return ssl.create_default_context(cafile=path)
    return ssl.create_default_context()


def game_request(request, stage):
    try:
        with urllib.request.urlopen(request, timeout=20, context=tls_context()) as response:
            return response.read()
    except urllib.error.HTTPError as error:
        raise RuntimeError(f'{stage}: HTTP {error.code}. Проверьте подключение и вход в игру.') from None
    except urllib.error.URLError as error:
        if isinstance(error.reason, ssl.SSLCertVerificationError):
            raise RuntimeError(f'{stage}: не удалось проверить TLS-сертификат сервера. Проверьте системные CA-сертификаты и дату.') from None
        raise RuntimeError(f'{stage}: не удалось подключиться к игровому серверу ({type(error.reason).__name__}).') from None
    except (TimeoutError, ssl.SSLError) as error:
        raise RuntimeError(f'{stage}: ошибка защищённого соединения ({type(error).__name__}).') from None


def get_ticket(user, udid, version):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    private = ec.generate_private_key(ec.SECP256R1())
    server = serialization.load_der_public_key(base64.b64decode(SERVER_KEY))
    shared = hashlib.sha256(private.exchange(ec.ECDH(), server)).digest()
    public = base64.b64encode(private.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
    channel = user.get('ChannelName') or 'email'
    body = json.dumps({'channelToken': user.get('ChannelToken'), 'heiToken': user.get('HeiToken'), 'udid': udid, 'channelName': channel}, separators=(',', ':')).encode()
    nonce = os.urandom(12)
    headers = {'Content-Type': 'application/json', 'Lys-Service': 'app', 'Lys-Client-Pub': public, 'lys-request-base64encoded': 'true', 'sdk-udid': udid, 'sdk-appid': 'silver', 'sdk-channelname': channel, 'sdk-gameversion': version or '1.0.1.0', 'sdk-platform': 'windows', 'Lys-TraceId': uuid.uuid4().hex, 'Lys-DcAppId': 'silver_pcen_prod', 'Lys-SessionId': uuid.uuid4().hex.upper(), 'Lys-PageSource': 'login'}
    request = urllib.request.Request('https://login.elementagames.com/v3/api/v3/passport/authorize', data=base64.b64encode(nonce + AESGCM(shared).encrypt(nonce, body, None)), headers=headers, method='POST')
    result = json.loads(game_request(request, 'Авторизация SDK'))
    if result.get('code') != 0:
        raise RuntimeError('Игровой сервер отклонил сессию. Войдите в игру снова.')
    encrypted = base64.b64decode(result['data'])
    ticket = json.loads(AESGCM(shared).decrypt(encrypted[:12], encrypted[12:], None)).get('ticket')
    if not ticket:
        raise RuntimeError('Игровой сервер не вернул билет авторизации.')
    return ticket


def pool_token(pool, role, world, user_id, udid, ticket):
    region, offset = WORLDS[world]
    params = {'inapp': '1', 'lang': 'c_en', 'packtype': 'release', 'pool_id': pool, 'region': region, 'role_id': role, 'ticket': ticket, 'timeoffset': offset, 'timestamp': str(int(time.time())), 'udid': udid, 'user_id': user_id, 'world_id': world}
    query = urllib.parse.urlencode(params, quote_via=urllib.parse.quote, safe='~')
    sign = hashlib.md5((query + GACHA_SECRET).encode(), usedforsecurity=False).hexdigest()
    url = f'https://pd-release-{region}-gacha.silverpalacegame.com/gacha/redirect?{query}&sign={sign}'
    body = game_request(url, f'Получение ключа баннера {pool}').decode('utf-8')
    match = re.search(r'GACHA_ACCESS_TOKEN\s*=\s*"([A-Za-z0-9._~-]{1,4096})"', body)
    if not match:
        raise RuntimeError('Игра не вернула ключ баннера. Войдите в игру и попробуйте снова.')
    return match.group(1)


def main():
    parser = argparse.ArgumentParser(description='Импорт истории Silver Palace для Linux.')
    parser.add_argument('--search', action='append', help='Папка для поиска игры; можно указать несколько раз')
    parser.add_argument('--data-dir', type=Path, help='Папка HeSDKGlobal/Data, если автоматический поиск не нашёл её')
    parser.add_argument('--prefix', type=Path, help='Wine-префикс игры, если он не определился автоматически')
    parser.add_argument('--wine', help='Путь к wine от используемой версии Wine/Proton')
    parser.add_argument('--data-file', type=Path, help='Файл HeSDK (два сопутствующих файла должны быть рядом)')
    parser.add_argument('--auto', action='store_true', help='Выбрать самую свежую установку без вопросов')
    parser.add_argument('--verbose', action='store_true', help='Показать готовую строку ключей в терминале')
    parser.add_argument('--dry-run', action='store_true', help='Проверить поиск и чтение файлов без Wine и сетевых запросов')
    args = parser.parse_args()
    if args.data_dir and args.data_file:
        parser.error('Используйте --data-dir или --data-file.')
    if not sys.platform.startswith('linux'):
        raise RuntimeError('Этот скрипт предназначен для Linux.')
    heading()
    status('◈', 'Ищем локальную сессию игры…', '38;5;222')
    home = Path.home()
    data, config = xdg_paths()
    explicit_prefix = args.prefix.expanduser().resolve() if args.prefix else None
    if explicit_prefix and not is_prefix(explicit_prefix):
        raise RuntimeError(f'Некорректный Wine-префикс: {explicit_prefix}')
    prefixes = known_prefixes()
    if explicit_prefix:
        prefixes.add(explicit_prefix)
    default_roots = [data, config, home, '/mnt', '/media', Path('/run/media') / home.name,
                     *(library / 'steamapps/common' for library in steam_libraries())]
    roots = [Path(path).expanduser().resolve() for path in (args.search or default_roots)]
    profile_roots = {prefix.parent for prefix in prefixes if prefix.name in ('prefix', 'pfx')}
    roots = list(dict.fromkeys([*sorted(prefixes), *sorted(profile_roots), *roots]))
    if args.data_file:
        file = args.data_file.expanduser().resolve()
        if file.name != 'HeSDK' or not file.is_file():
            raise RuntimeError('--data-file должен указывать на существующий файл HeSDK.')
        sessions = {file.parent}
    elif args.data_dir:
        sessions = {args.data_dir.expanduser().resolve()}
    else:
        sessions = discover(roots, prefixes)
    if explicit_prefix and not (args.data_file or args.data_dir):
        local = {session for session in sessions if explicit_prefix in session.parents or explicit_prefix.parent in session.parents}
        sessions = local or sessions
    if args.data_file or args.data_dir:
        for session in sessions:
            prefixes.update(path for path in session.parents if is_prefix(path))
        if not explicit_prefix and not any(prefix in session.parents for session in sessions for prefix in prefixes):
            discover(roots, prefixes)
    if not sessions:
        raise RuntimeError('Данные игры не найдены. Проверены: ' + ', '.join(map(str, roots)) + '. Войдите в игру или укажите --data-file /путь/HeSDK.')
    candidates = session_candidates(sessions, prefixes, explicit_prefix)
    if not candidates:
        raise RuntimeError('Данные игры найдены, но подходящий префикс отсутствует. Укажите --prefix.')
    if len(candidates) > 1:
        print('Найдены установки игры:')
        for index, (session, prefix, modified) in enumerate(candidates, 1):
            print(f'{index}. {session} ({datetime.fromtimestamp(modified):%Y-%m-%d %H:%M:%S})\n   Префикс: {prefix}')
    choice = 1
    if len(candidates) > 1 and not args.auto:
        try:
            choice = int(input('Номер установки: '))
        except (ValueError, EOFError):
            raise RuntimeError('Укажите номер установки или запустите с --auto.') from None
    if not 1 <= choice <= len(candidates):
        raise RuntimeError('Выбрана несуществующая установка.')
    data_dir, prefix, _ = candidates[choice - 1]
    status('✓', 'Установка найдена')
    print(paint(f'     Данные   {data_dir}\n     Префикс  {prefix}', '38;5;247'), flush=True)
    items, master_blob = read_session(data_dir)
    if args.dry_run:
        status('✓', 'Файлы сессии прочитаны. Wine и сетевые запросы не запускались.')
        return
    try:
        import cryptography  # noqa: F401
    except ImportError as error:
        raise RuntimeError('Не найден пакет Python cryptography. Установите его средствами вашего дистрибутива.') from error
    wine = args.wine or find_wine(prefix)
    master = unprotect(master_blob, wine, prefix)
    user = load_user(items, master)
    role = kv_string(items.get('HeSDKUserInfo.HeSDKGameRoleId'))
    world = kv_string(items.get('HeSDKUserInfo.HeSDKGameServerId'))
    user_id = kv_string(items.get('HeSDKUserInfo.HeSDKGameUserId')) or str(user.get('SdkUid') or '')
    version = kv_string(items.get('HeSDKMetaInfo.LastVersion'))
    if world not in WORLDS or not re.fullmatch(r'\d{1,30}', role) or not user_id:
        raise RuntimeError('Не удалось прочитать игровую сессию. Войдите в игру и попробуйте снова.')
    udid = device_udid(wine, prefix)
    status('✓', f'Сессия расшифрована · регион {WORLDS[world][0].upper()}')
    print()
    banner_progress(0, 'Получаем ключи баннеров…')
    tokens = []
    for pool, name in zip(POOLS, POOL_NAMES):
        ticket = get_ticket(user, udid, version)
        tokens.append(f'{pool}:{pool_token(pool, role, world, user_id, udid, ticket)}')
        banner_progress(len(tokens), name)
    result = '|'.join([role, world, *tokens])
    print()
    status('✓', f'Готово — получено {len(tokens)} из {len(POOLS)} ключей')
    copied = copy_keys(result)
    if copied:
        status('✓', 'Ключи скопированы в буфер обмена')
        print('     Откройте страницу импорта SilverPass и нажмите Ctrl+V.')
    if args.verbose:
        print('     Строка для импорта:')
        print(result)
    elif not copied:
        # mkstemp creates an owner-only file, including on shared systems.
        fd, path = tempfile.mkstemp(prefix='silverpass-keys-', suffix='.txt')
        with os.fdopen(fd, 'w', encoding='utf-8') as output:
            output.write(result + '\n')
        status('!', 'Буфер обмена недоступен. Ключи сохранены в локальном файле.', '38;5;214')
        print(f'     {path}')
        print('     Откройте файл, вставьте строку на странице импорта и удалите файл.')
    print(paint('  ──────────────────────────────────────', '38;5;240'))
    print('     Не передавайте ключи другим.')


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print('  ✕  Импорт отменён.', file=sys.stderr)
        sys.exit(130)
    except RuntimeError as error:
        print(f'  ✕  {paint(f"Не удалось завершить импорт: {error}", "1;31")}', file=sys.stderr)
        sys.exit(1)
    except Exception:
        print('  ✕  Не удалось прочитать сессию или связаться с игровым сервером. Проверьте вход в игру и подключение.', file=sys.stderr)
        sys.exit(1)

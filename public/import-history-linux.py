#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Derived from import-history.ps1, Copyright (C) 2025 Overl1te.
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import uuid
import zlib

SERVER_KEY = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEkd8yy112w3su3dipez5r14KmsZ1U7Yz4lWB6KOwQgbSg5i2/c6c1qwPaVvNngZq5TNw6itYAlIn7U5MrLcT5GQ=='
GACHA_SECRET = 'x8flJNZFMnUbEoJtueR2cyr0ytNEfs7h'
WORLDS = {'976': ('asia', '28800'), '977': ('hmt', '28800'), '978': ('eu', '3600'), '979': ('na', '-18000')}
POOLS = ('2001', '1001', '3001', '1002', '4001')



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
    if version >= 4:
        size = struct.unpack_from('<I', crc, 28)[0]
        if len(crc) >= 40:
            backup = struct.unpack_from('<I', crc, 32)[0]
            digest = struct.unpack_from('<I', crc, 0)[0]
            if (not size or 4 + size > len(data) or zlib.crc32(data[4:4 + size]) != digest) and backup and 4 + backup <= len(data) and zlib.crc32(data[4:4 + backup]) == struct.unpack_from('<I', crc, 36)[0]:
                size = backup
    else:
        size = struct.unpack_from('<I', data)[0]
    end = min(len(data), 4 + (size or len(data) - 4))
    _, pos = read_varint(data[:end], 4)
    items = {}
    while pos < end:
        length, pos = read_varint(data[:end], pos)
        if not 0 < length <= 300 or pos + length > end:
            break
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


def find_sessions(roots):
    found = []
    excluded = {'.cache', '.git', 'node_modules', 'proc', 'sys', 'dev'}
    for root in roots:
        root = Path(root).expanduser()
        if not root.is_dir():
            continue
        for directory, dirs, files in os.walk(root, followlinks=False, onerror=lambda error: None):
            depth = len(Path(directory).relative_to(root).parts)
            dirs[:] = [name for name in dirs if name not in excluded] if depth < 12 else []
            if {'HeSDK', 'HeSDK.crc', '.kv_mk.bin'}.issubset(files):
                path = Path(directory)
                if path not in found:
                    found.append(path)
    return sorted(found)


def find_prefix(data_dir):
    for path in (data_dir, *data_dir.parents):
        if (path / 'drive_c').is_dir() and (path / 'user.reg').is_file():
            return path
    return None


def find_prefixes(roots):
    found = set()
    excluded = {'.cache', '.git', 'node_modules', 'proc', 'sys', 'dev'}
    for root in roots:
        root = Path(root).expanduser()
        if not root.is_dir():
            continue
        for directory, dirs, files in os.walk(root, followlinks=False, onerror=lambda error: None):
            depth = len(Path(directory).relative_to(root).parts)
            if 'drive_c' in dirs and 'user.reg' in files:
                found.add(Path(directory))
                dirs.remove('drive_c')
            dirs[:] = [name for name in dirs if name not in excluded] if depth < 12 else []
    return sorted(found)


def run_checked(command, **kwargs):
    try:
        return subprocess.run(command, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90, **kwargs).stdout
    except (OSError, subprocess.SubprocessError) as error:
        raise RuntimeError('Не удалось запустить Wine или вспомогательную программу. Проверьте Wine и выбранный префикс.') from error


def find_wine():
    installed = shutil.which('wine')
    if installed:
        return installed
    home = Path.home()
    patterns = [
        '.config/heroic/tools/wine/*/bin/wine',
        '.config/heroic/tools/proton/*/files/bin/wine',
        '.local/share/Steam/compatibilitytools.d/*/files/bin/wine',
        '.steam/root/compatibilitytools.d/*/files/bin/wine',
        '.local/share/lutris/runners/wine/*/bin/wine',
        '.var/app/com.heroicgameslauncher.hgl/config/heroic/tools/wine/*/bin/wine',
        '.var/app/com.heroicgameslauncher.hgl/config/heroic/tools/proton/*/files/bin/wine',
    ]
    candidates = sorted({str(path) for pattern in patterns for path in home.glob(pattern) if path.is_file()}, reverse=True)
    if candidates:
        return candidates[0]
    raise RuntimeError('Не удалось найти Wine или Proton. Запустите игру через установленный лаунчер и попробуйте снова.')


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
    with urllib.request.urlopen(request, timeout=20) as response:
        result = json.load(response)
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
    with urllib.request.urlopen(url, timeout=20) as response:
        body = response.read().decode('utf-8')
    match = re.search(r'GACHA_ACCESS_TOKEN\s*=\s*"([A-Za-z0-9._~-]{1,4096})"', body)
    if not match:
        raise RuntimeError('Игра не вернула ключ баннера. Войдите в игру и попробуйте снова.')
    return match.group(1)


def main():
    parser = argparse.ArgumentParser(description='Экспериментальный импорт истории Silver Palace для Linux.')
    parser.add_argument('--search', action='append', help='Папка для поиска игры; можно указать несколько раз')
    parser.add_argument('--data-dir', type=Path, help='Папка HeSDKGlobal/Data, если автоматический поиск не нашёл её')
    parser.add_argument('--prefix', type=Path, help='Wine-префикс игры, если он не определился автоматически')
    parser.add_argument('--wine', help='Путь к wine от используемой версии Wine/Proton')
    args = parser.parse_args()
    if not sys.platform.startswith('linux'):
        raise RuntimeError('Этот скрипт предназначен для Linux.')
    try:
        import cryptography  # noqa: F401
    except ImportError as error:
        raise RuntimeError('Не найден пакет Python cryptography. Установите его средствами вашего дистрибутива.') from error
    roots = args.search or [Path.home(), Path('/mnt'), Path('/media')]
    sessions = [args.data_dir.expanduser().resolve()] if args.data_dir else find_sessions(roots)
    if not sessions:
        raise RuntimeError('Данные игры не найдены. Войдите в игру; при нестандартном расположении используйте --search или --data-dir.')
    for index, path in enumerate(sessions, 1):
        print(f'{index}. {path}')
    choice = int(input('Номер установки: ')) if len(sessions) > 1 else 1
    if not 1 <= choice <= len(sessions):
        raise RuntimeError('Выбрана несуществующая установка.')
    data_dir = sessions[choice - 1]
    prefix = args.prefix.expanduser().resolve() if args.prefix else find_prefix(data_dir)
    if not prefix and not args.prefix:
        prefixes = find_prefixes(roots)
        if len(prefixes) == 1:
            prefix = prefixes[0]
        elif prefixes:
            print('Выберите префикс игры:')
            for index, candidate in enumerate(prefixes, 1):
                print(f'{index}. {candidate}')
            selection = int(input('Номер префикса: '))
            if 1 <= selection <= len(prefixes):
                prefix = prefixes[selection - 1]
    if not prefix or not (prefix / 'drive_c').is_dir() or not (prefix / 'user.reg').is_file():
        raise RuntimeError('Префикс игры не найден. Проверьте расположение игры и запустите программу снова.')
    print(f'Префикс: {prefix}')
    wine = args.wine or find_wine()
    items = parse_store((data_dir / 'HeSDK').read_bytes(), (data_dir / 'HeSDK.crc').read_bytes())
    master = unprotect((data_dir / '.kv_mk.bin').read_bytes(), wine, prefix)
    user = load_user(items, master)
    role = kv_string(items.get('HeSDKUserInfo.HeSDKGameRoleId'))
    world = kv_string(items.get('HeSDKUserInfo.HeSDKGameServerId'))
    user_id = kv_string(items.get('HeSDKUserInfo.HeSDKGameUserId')) or str(user.get('SdkUid') or '')
    version = kv_string(items.get('HeSDKMetaInfo.LastVersion'))
    if world not in WORLDS or not re.fullmatch(r'\d{1,30}', role) or not user_id:
        raise RuntimeError('Не удалось прочитать игровую сессию. Войдите в игру и попробуйте снова.')
    udid = device_udid(wine, prefix)
    tokens = []
    for pool in POOLS:
        print(f'Получаем ключ баннера {len(tokens) + 1} из {len(POOLS)}…', flush=True)
        ticket = get_ticket(user, udid, version)
        tokens.append(f'{pool}:{pool_token(pool, role, world, user_id, udid, ticket)}')
    print('\nСкопируйте строку целиком и вставьте на странице импорта. Не передавайте её другим:')
    print('|'.join([role, world, *tokens]))


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as error:
        print(f'Не удалось завершить импорт: {error}', file=sys.stderr)
        sys.exit(1)
    except Exception:
        print('Не удалось прочитать сессию или связаться с игровым сервером. Проверьте вход в игру и подключение.', file=sys.stderr)
        sys.exit(1)

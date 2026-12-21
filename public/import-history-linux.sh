#!/bin/sh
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
# Run the current SilverPass release without installing it.
set -eu

if [ "$#" -lt 1 ]; then
    printf '%s\n' 'Укажите URL этого скрипта первым аргументом.' >&2
    exit 2
fi
base=${1%/*}
shift
if [ "$(uname -s)" != Linux ]; then
    printf '%s\n' 'Этот запуск предназначен для Linux.' >&2
    exit 1
fi
work=$(mktemp -d "${TMPDIR:-/tmp}/silverpass.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
trap 'exit 130' INT
trap 'exit 143' HUP TERM

fetch() {
    if command -v curl >/dev/null 2>&1; then
        curl -fsSL "$1" -o "$2"
    elif command -v wget >/dev/null 2>&1; then
        wget -q -O "$2" "$1"
    else
        printf '%s\n' 'Для запуска нужен curl или wget.' >&2
        return 1
    fi
}

# The packaged executable is x86-64/glibc. Probe its runtime without loading
# local game data. Older glibc and other executable environments use Python.
if [ "$(uname -m)" = x86_64 ] && getconf GNU_LIBC_VERSION >/dev/null 2>&1; then
    printf '%s\n' '  ◆  SilverPass · загружаем актуальную версию…'
    fetch "$base/import-history-linux" "$work/import-history-linux"
    chmod 700 "$work/import-history-linux"
    if "$work/import-history-linux" --help >/dev/null 2>&1; then
        "$work/import-history-linux" "$@"
        exit 0
    fi
fi

if ! command -v python3 >/dev/null 2>&1 || ! python3 -c 'import sys, cryptography; assert sys.version_info >= (3, 9)' 2>/dev/null; then
    printf '%s\n' 'Нужны Python 3.9+ и пакет cryptography для вашего дистрибутива.' >&2
    exit 1
fi
printf '%s\n' '  ◆  SilverPass · запускаем совместимую Python-версию…'
fetch "$base/import-history-linux.py" "$work/import-history-linux.py"
fetch "$base/history-unprotect.exe" "$work/history-unprotect.exe"
python3 "$work/import-history-linux.py" "$@"

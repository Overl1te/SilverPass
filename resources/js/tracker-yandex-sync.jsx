import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {STORAGE_KEY, mergeImportedEntries, parseBackup, serializeBackup} from './tracker-data';
import {applyPreferences, mergePreferences, preferencesEqual, readLocalPreferences, serializePreferences} from './tracker-preferences';

const DEVICE_KEY = 'silver-palace.yandex-device';

export default function TrackerYandexSync() {
    const [connected, setConnected] = useState(false);
    const [status, setStatus] = useState(() => new URLSearchParams(window.location.search).get('yandex') === 'error' ? 'Не удалось подключить Яндекс Диск. Попробуйте ещё раз.' : '');
    const running = useRef(false);
    const pending = useRef(false);

    useEffect(() => {
        let disposed = false;
        let device;
        try {
            device = navigator.locks ? localStorage.getItem(DEVICE_KEY) : null;
            if (!device) {
                device = crypto.randomUUID();
                if (navigator.locks) localStorage.setItem(DEVICE_KEY, device);
            }
        } catch {
            setStatus('Не удалось открыть хранилище браузера.');
            return;
        }
        const csrf = document.querySelector('meta[name="csrf-token"]')?.content;
        const readLocal = () => {
            const saved = localStorage.getItem(STORAGE_KEY);
            return saved === null ? [] : parseBackup(saved);
        };
        const request = async (url, options = {}) => {
            const response = await fetch(url, {credentials: 'same-origin', headers: {'Accept': 'application/json', ...options.headers}, ...options});
            const data = await response.json();
            if (!response.ok) {
                if (response.status === 401 && !disposed) setConnected(false);
                throw new Error(data.message || 'Ошибка синхронизации.');
            }
            return data;
        };
        const perform = async () => {
            if (disposed) return;
            setStatus('Синхронизация с Яндекс Диском…');
            const data = await request('/tracker/yandex/history');
            if (!Array.isArray(data.histories)) throw new Error('Не удалось прочитать историю с Диска.');
            let merged = readLocal();
            for (const history of data.histories) merged = mergeImportedEntries(merged, parseBackup(history));
            merged = mergeImportedEntries(readLocal(), merged);
            const serialized = serializeBackup(merged);
            parseBackup(serialized);
            localStorage.setItem(STORAGE_KEY, serialized);
            window.dispatchEvent(new Event('tracker-history-synced'));
            const localPreferences = readLocalPreferences();
            const mergedPreferences = mergePreferences(localPreferences, Array.isArray(data.preferences) ? data.preferences : []);
            if (!preferencesEqual(localPreferences, mergedPreferences)) {
                applyPreferences(mergedPreferences);
                window.dispatchEvent(new Event('silverpass-preferences-synced'));
            }
            await request('/tracker/yandex/history', {method: 'POST', headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf}, body: JSON.stringify({device, history: serialized, preferences: serializePreferences(mergedPreferences)})});
            if (!disposed) setStatus('История и настройки синхронизированы.');
        };
        const sync = async () => {
            if (running.current) { pending.current = true; return; }
            running.current = true;
            try {
                if (navigator.locks) await navigator.locks.request('silver-palace-yandex-sync', perform);
                else await perform();
            } catch (error) {
                if (!disposed) setStatus(error.message || 'Не удалось синхронизировать историю.');
            } finally {
                running.current = false;
                if (pending.current && !disposed) { pending.current = false; sync(); }
            }
        };
        const onHistory = () => sync();
        const onPreferences = () => sync();
        const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
        let timer;
        request('/tracker/yandex/status').then(data => {
            if (disposed || !data.connected) return;
            setConnected(true);
            sync();
            window.addEventListener('tracker-history-changed', onHistory);
            window.addEventListener('silverpass-preferences-changed', onPreferences);
            document.addEventListener('visibilitychange', onVisible);
            timer = window.setInterval(onVisible, 60000);
        }).catch(() => { if (!disposed) setStatus('Не удалось проверить подключение Яндекс Диска.'); });
        return () => {
            disposed = true;
            window.removeEventListener('tracker-history-changed', onHistory);
            window.removeEventListener('silverpass-preferences-changed', onPreferences);
            document.removeEventListener('visibilitychange', onVisible);
            window.clearInterval(timer);
        };
    }, []);

    const disconnect = async () => {
        try {
            const response = await fetch('/tracker/yandex/disconnect', {method: 'POST', headers: {'Accept': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content}});
            if (!response.ok) throw new Error();
            window.location.reload();
        } catch { setStatus('Не удалось отключить Яндекс Диск.'); }
    };

    const settings = document.getElementById('yandex-sync-settings');
    if (!settings) return null;
    return createPortal(<section className="panel" aria-label="Синхронизация данных">
        <h2>Яндекс Диск</h2>
        <p>История, коллекция, цель планировщика и отметки на карте автоматически сохраняются и объединяются на подключённых устройствах.</p>
        {connected ? <button type="button" className="archive-button archive-button--quiet" onClick={disconnect}>Отключить</button> : <a className="archive-button archive-button--quiet" href="/auth/yandex" data-no-navigation>Подключить Яндекс Диск</a>}
        {status && <p role="status">{status}</p>}
    </section>, settings);
}

import React, { useEffect, useRef, useState } from 'react';
import { BANNERS } from './tracker-data.js';
import { parseImageText, validImageRow, imageTextFromTsv } from './tracker-image-data.js';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGES = 8;
const MAX_BYTES = 16 * 1024 * 1024;
const imageLabel = (files) => `Выбрано файлов: ${files.length}`;

export default function TrackerImageImport({available, bannerLabel, aliases, onImport}) {
    const [files, setFiles] = useState([]);
    const [previews, setPreviews] = useState([]);
    const [rows, setRows] = useState([]);
    const [account, setAccount] = useState('');
    const [banner, setBanner] = useState('');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [needsReview, setNeedsReview] = useState(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => { active.current = false; };
    }, []);
    useEffect(() => {
        const urls = files.map(file => URL.createObjectURL(file));
        setPreviews(urls);
        return () => urls.forEach(url => URL.revokeObjectURL(url));
    }, [files]);

    function choose(event) {
        const selected = [...(event.target.files ?? [])];
        event.target.value = '';
        if (!selected.length) return;
        if (selected.length > MAX_IMAGES || selected.some(file => !ACCEPT.includes(file.type) || !file.size || file.size > MAX_BYTES)) {
            setNotice('Выберите до 8 файлов JPG, PNG или WebP, не больше 16 МБ каждый.');
            return;
        }
        setFiles(selected); setRows([]); setNotice(imageLabel(selected)); setNeedsReview(false);
    }

    async function recognize() {
        setBusy(true); setRows([]); setNeedsReview(false); setNotice('Загружаем модуль распознавания…');
        let worker;
        try {
            const { createImageWorker, prepareImage } = await import('./tracker-image-ocr.js');
            if (!active.current) return;
            worker = await createImageWorker();
            let result = [];
            let missed = [];
            for (let i = 0; i < files.length && active.current; i++) {
                setNotice(`Распознаём фото ${i + 1} из ${files.length}…`);
                try {
                    const {data} = await worker.recognize(await prepareImage(files[i]), {}, {text: true, tsv: true});
                    const recognized = parseImageText(imageTextFromTsv(data.tsv, data.text), aliases);
                    if (!recognized.length) missed.push(i + 1);
                    result.push(...recognized.map((row, j) => ({...row, page: i, key: `${i}-${j}`, include: true})));
                } catch { missed.push(i + 1); }
            }
            if (!active.current) return;
            setRows(result);
            setNeedsReview(!!result.length);
            const missedText = missed.length ? ` Не прочитаны изображения: ${missed.join(', ')}.` : '';
            setNotice(result.length ? `Найдено строк: ${result.length}. Проверьте их перед добавлением.${missedText}` : `Не удалось найти строки с датой и временем.${missedText} Обрежьте снимки до таблицы или переснимите экран.`);
        } catch {
            if (active.current) setNotice('Не удалось запустить распознавание. Обновите страницу или попробуйте другой браузер.');
        } finally {
            if (worker) await worker.terminate().catch(() => {});
            if (active.current) setBusy(false);
        }
    }

    function edit(key, patch) { setRows(current => current.map(row => row.key === key ? {...row, ...patch} : row)); }
    const chosen = rows.filter(row => row.include);
    const ready = available && !busy && needsReview && account.trim() && banner && chosen.length && chosen.every(validImageRow);

    function save(event) {
        event.preventDefault();
        if (!ready) return;
        const added = onImport(chosen, account, banner);
        if (added === null) return;
        setRows([]); setFiles([]); setNeedsReview(false);
        setNotice(`Добавлено записей: ${added}. Пропущено похожих записей: ${chosen.length - added}.`);
    }

    return <section className="panel tracker-import-guide tracker-manual-entry tracker-photo-import">
        <h2>Импорт по фото или скриншоту</h2>
        <p>Откройте историю откровений, выберите один баннер и добавьте снимки его страниц. Изображения обрабатываются в браузере и не отправляются на сервер.</p>
        <p><strong>На PS5:</strong> сфотографируйте экран телефоном ровно, без бликов, чтобы были видны название предмета и время. Откройте SilverPass на том устройстве, где храните историю.</p>
        <p><strong>На macOS:</strong> откройте SilverPass в браузере и добавьте фото или скриншоты этим же способом.</p>
        <label className="tracker-photo-picker">Фото или скриншоты (JPG, PNG, WebP)
            <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple onChange={choose} disabled={!available || busy}/>
        </label>
        {!!files.length && <div className="tracker-photo-previews">{previews.map((url, i) => <img key={url} src={url} alt={`Изображение ${i + 1}`}/>)}</div>}
        {!!files.length && <button type="button" className="tracker-button" onClick={recognize} disabled={!available || busy}>{busy ? 'Распознаём…' : 'Распознать'}</button>}
        {notice && <p className="tracker-message" role="status">{notice}</p>}
        {needsReview && <form onSubmit={save} className="tracker-photo-review">
            <div className="tracker-form">
                <label>Аккаунт<input required maxLength={100} value={account} onChange={e => setAccount(e.target.value)} placeholder="Как в вашей истории"/></label>
                <label>Баннер<select required value={banner} onChange={e => setBanner(e.target.value)}>
                    <option value="">Выберите баннер снимков</option>
                    {BANNERS.map(key => <option key={key} value={key}>{bannerLabel(key)}</option>)}
                </select></label>
            </div>
            <p>Проверьте название, дату, время и редкость. Снимите галочку со строк, которые не нужно сохранять. Одинаковые строки на разных фото считаются перекрытием.</p>
            {rows.map((row, index) => <fieldset className="tracker-photo-row" key={row.key}>
                <legend>Строка {index + 1}, фото {row.page + 1}</legend>
                <label className="tracker-photo-include"><input type="checkbox" checked={row.include} onChange={e => edit(row.key, {include: e.target.checked})}/> Добавить</label>
                <small className="tracker-photo-source">{row.source}</small>
                <div className="tracker-form">
                    <label>Название<input maxLength={150} value={row.name} disabled={!row.include} onChange={e => edit(row.key, {name: e.target.value})}/></label>
                    <label>Дата и время<input type="datetime-local" step="1" value={row.date} disabled={!row.include} onChange={e => edit(row.key, {date: e.target.value})}/></label>
                    <label>Редкость<select value={row.rarity} disabled={!row.include} onChange={e => edit(row.key, {rarity: e.target.value})}>
                        <option value="">Выберите</option>{[3, 4, 5].map(n => <option key={n} value={n}>{n}★</option>)}
                    </select></label>
                </div>
            </fieldset>)}
            <button className="tracker-button" disabled={!ready}>Добавить проверенные строки ({chosen.length})</button>
        </form>}
    </section>;
}

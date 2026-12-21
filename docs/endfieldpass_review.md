# EndfieldPass — анализ исходников

Дата: 2026-12-12. Репозиторий: [https://github.com/Overl1te/EndfieldPass](https://github.com/Overl1te/EndfieldPass). Ветка `main`; идентификатор дерева/коммита из GitHub API: `305765aeb29c810355543891deb21fa936295eb4`. Публичный сайт **не использовался**. Сведения о реализации получены из прочитанных файлов; приложение не запускалось, доступность облака и продакшена не тестировалась. Изменений в репозитории нет.

## Функциональность

| Раздел | Наблюдение в исходниках | Источник |
|---|---|---|
| Импорт | Ссылка, ручной ввод, тип персонажного/оружейного импорта; статус загрузки; инструкции Windows, Linux, Android/iOS (beta) | [import_view.html](https://github.com/Overl1te/EndfieldPass/blob/main/templates/endfield_tracker/import_view.html), [services.py](https://github.com/Overl1te/EndfieldPass/blob/main/core/services.py) |
| Dashboard | Счётчики 6★ и 5★, фильтры редкости, история и график по датам, отдельная статистика постоянных оружейных и специальных баннеров | [dashboard.html](https://github.com/Overl1te/EndfieldPass/blob/main/templates/core/dashboard.html) |
| Characters | Каталог и учёт коллекции; фильтры элемент, оружие, роль, редкость | [characters.html](https://github.com/Overl1te/EndfieldPass/blob/main/templates/core/characters.html) |
| Weapons | Каталог оружия; редкость/тип, модальное окно ATK и навыков, связанные операторы | [weapons.html](https://github.com/Overl1te/EndfieldPass/blob/main/templates/core/weapons.html) |
| Settings | Импорт/экспорт истории, облачные карточки и действия синхронизации; Google Drive заявлен README | [settings.html](https://github.com/Overl1te/EndfieldPass/blob/main/templates/core/settings.html), [README.md](https://github.com/Overl1te/EndfieldPass/blob/main/README.md) |
| Приватность | История в localStorage по README; сессия для OAuth; отдельные страницы политик | [README.md](https://github.com/Overl1te/EndfieldPass/blob/main/README.md), [urls.py](https://github.com/Overl1te/EndfieldPass/blob/main/core/urls.py) |
| Языки | RU, EN, DE, ZH-Hans, JA заявлены README | [README.md](https://github.com/Overl1te/EndfieldPass/blob/main/README.md) |
| Лицензия | GPL v3 | [LICENSE](https://github.com/Overl1te/EndfieldPass/blob/main/LICENSE) |

## Навигация

`Dashboard` → история и статистика; `Import` → получение истории; `Characters` → коллекция; `Weapons` → предметы; `Settings` → сохранение и синхронизация. В изученном [core/urls.py](https://github.com/Overl1te/EndfieldPass/blob/main/core/urls.py) нет отдельных маршрутов календаря, гайдов и симулятора. Это не доказывает отсутствие любых скрытых или будущих возможностей.

## Сопоставление с аналогами

EndfieldPass объединяет личную историю, отслеживание коллекции и резервное копирование. Paimon.moe добавляет планирование, Star Rail Station и WuWa Tracker — агрегированную статистику; Wiki и Prydwen специализируются на справочных материалах. Различия описаны в `competitors.csv`. Глобальные статистические функции EndfieldPass не подтверждены прочитанными файлами. Не переносить специфичные механики Endfield в Silver Palace.

## Ограничения

Проверены README, маршруты, основные HTML-шаблоны, фрагменты services.py и лицензия. Полный аудит всех файлов, безопасность и запуск не выполнялись. Ссылки на исходники также перечислены в `sources.json` (GH01–GH09).

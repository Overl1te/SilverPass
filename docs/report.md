# Silver Palace: предварительная информационная база

Дата актуальности: 2026-12-12. **Это распределение предыдущего отчёта по файлам с частичной повторной проверкой, а не завершённое полное исследование.**

## Оглавление

| Раздел | Файл |
|---|---|
| Общие сведения, мир и механики | [game_info.json](game_info.json) |
| Хронология и календарь | [events.json](events.json) |
| Гача, гаранты, вероятности, история, статистика | [gacha_rules.json](gacha_rules.json) |
| Баннеры | [banners.json](banners.json) |
| Персонажи | [characters.json](characters.json) |
| Навыки | [skills.json](skills.json) |
| Оружие | [weapons.json](weapons.json) |
| Экипировка | [equipment.json](equipment.json) |
| Предметы | [items.json](items.json) |
| Гайды | [guides_catalog.json](guides_catalog.json) |
| Конкуренты | [competitors.csv](competitors.csv) |
| Цвета | [color_palette.json](color_palette.json) |
| Изображения | [assets_catalog.json](assets_catalog.json) |
| Источники | [sources.json](sources.json) |
| Пробелы и противоречия | [unknown_data.md](unknown_data.md) |

## Игра

Silver Palace — бесплатная детективная action RPG Elementa на UE5. Глобальный релиз объявлен на 14 декабря 2026 года, 11:00 UTC+8. Платформы: PC, PS5, Android, iOS. Мир Silvernia сочетает индустриальную фантазию, викторианские мотивы и расследования. См. [пресс-релиз](https://www.gamespress.com/nl/Silver-Palace-Sets-Global-Launch-Date-for-December-14-2026) и [официальный канал](https://www.youtube.com/channel/UC53zdVfeiX0CSqm-pwol-3A).

## Гача

Revelations — крутки; Repertoires — персонажные баннеры, Monologues — оружейные. Официальный канал сообщает о целевом лимитированном персонаже в пределах 100 круток. Предрелизные обзоры указывают 80 для любого 5★, 80 для лимитированного Motive, 80 для стандартного 5★ и 50 для новичкового. При цене 160 кристаллов 100 круток стоят 16 000 кристаллов. Тестовые базовые вероятности 5★/4★/3★: 0,8/6/93,2%. Не переносить их на релиз без проверки. [Разбор правил](https://silverpalacegame.wiki/guides/gacha-rates-and-pity-guide/).

## Персонажи и предметы

В файле персонажей 22 записи, из них 15 относятся к тестовому составу (две формы детектива); 7 дополнительных имён не подтверждены повторно. Индивидуальные навыки и характеристики оставлены null. Предметы представлены известными категориями и валютами, не полным каталогом.

## EndfieldPass: анализ исходников

Источник: [https://github.com/Overl1te/EndfieldPass](https://github.com/Overl1te/EndfieldPass), ветка main, commit `305765aeb29c810355543891deb21fa936295eb4`. Опубликованный сайт не использован. Подтверждены дашборд, история и pity 5★/6★, фильтрация редкости, статистика специальных баннеров, графики по датам, импорт по ссылке или вручную, каталог персонажей с фильтрами по элементу, оружию, роли и редкости, каталог оружия с характеристиками и навыками, JSON-бэкапы, предусмотренная синхронизация Google Drive, локальное хранение истории по README, пять языков (RU, EN, DE, ZH-Hans, JA). Android/iOS инструкции импорта помечены beta. Отдельные календарь, гайды и симулятор не обнаружены. Лицензия GPL-3.0. Приложение не запускалось.

| Файл исходников | Подтверждаемая функция |
|---|---|
| [README.md](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/README.md) | назначение, локальное хранение, синхронизация |
| [core/urls.py](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/core/urls.py) | маршруты разделов |
| [templates/core/dashboard.html](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/templates/core/dashboard.html) | pity, история, графики |
| [templates/core/characters.html](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/templates/core/characters.html) | каталог и фильтры |
| [templates/core/weapons.html](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/templates/core/weapons.html) | характеристики оружия |
| [templates/core/settings.html](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/templates/core/settings.html) | бэкапы и облако |
| [templates/endfield_tracker/import_view.html](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/templates/endfield_tracker/import_view.html) | импорт и инструкции |
| [core/services.py](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/core/services.py) | разделение персонажных и оружейных записей |
| [LICENSE](https://github.com/Overl1te/EndfieldPass/blob/305765aeb29c810355543891deb21fa936295eb4/LICENSE) | GPL v3 |

## Сравнение сервисов

Paimon.moe и Star Rail Station сочетают историю с планировщиками; WuWa Tracker ориентирован на статистику и сравнение; Prydwen — на гайды. SilverPalaceTools, Silver Palace Meta и Red Rose Wiki — прямые тематические аналоги. Подробная матрица в CSV; данные других сервисов перенесены из предыдущего отчёта без полного повторного аудита.

## Визуальная идентичность и типографика

Предварительные мотивы: тёмный сине-фиолетовый фон, латунь, золото, серебро, бумажные текстуры, архивные карточки, тонкие рамки, индустриальный модерн. Палитра оценочная. Оригинальный шрифт не установлен. Cormorant Garamond, Playfair Display, Noto Serif и Inter — предложенные альтернативы, а не найденные шрифты игры. Проверять наличие кириллицы и лицензию конкретного дистрибутива. Ссылки на графические материалы находятся в каталоге; изображения не скачивались. Публичная доступность не даёт автоматически права коммерческого использования.

## Дополнительные сведения и ограничения

Перечень отсутствующих данных вынесен в unknown_data.md. Все сведения относятся к предрелизному периоду. Этот набор не является техническим заданием и не содержит плана реализации.

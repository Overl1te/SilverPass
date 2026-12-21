<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        foreach ([
            'home.title' => 'Silver Palace',
            'home.description' => 'Справочник и инструменты для игроков Silver Palace.',
            'home.status' => 'Сайт находится в разработке.',
            'nav.home' => 'Главная',
            'nav.library' => 'Энциклопедия',
            'nav.characters' => 'Персонажи',
            'nav.tracker' => 'История откровений',
            'nav.admin' => 'Администрирование',
            'home.heading' => 'Справочник Silver Palace',
            'home.intro' => 'Персонажи, игровые материалы и история откровений.',
            'home.research' => 'Информация о персонажах и игровых материалах.',
            'home.characters_description' => 'Каталог персонажей Silver Palace.',
            'home.tracker_description' => 'История откровений и импорт из игры находятся в разработке.',
            'home.open_catalog' => 'Открыть каталог',
            'home.recent' => 'Персонажи',
            'home.all_characters' => 'Все персонажи',
            'library.characters_title' => 'Персонажи Silver Palace',
            'library.characters_description' => 'Каталог персонажей Silver Palace.',
            'library.note' => '',
            'library.empty' => 'Пока нет опубликованных персонажей.',
            'library.search' => 'Найти персонажа',
            'library.no_results' => 'Персонажи не найдены.',
            'library.back' => 'К персонажам',
            'library.source_note' => '',
            'site.unofficial' => 'Неофициальный фанатский проект Silver Palace.',
            'tracker.home_description' => 'Добавляйте записи вручную и сохраняйте историю в браузере.',
            'tracker.open' => 'Открыть историю',
            'tracker.description' => 'Личная история Revelation и резервное копирование.',
            'tracker.local_note' => 'История хранится в этом браузере. Сохраняйте резервную копию перед очисткой данных или сменой устройства.',
            'tracker.import_note' => 'Импорт истории из игры и синхронизация с Google Drive находятся в разработке.',
            'tracker.total' => 'Всего записей',
            'tracker.rare5' => 'Записей 5★',
            'tracker.rare4' => 'Записей 4★',
            'tracker.add' => 'Добавить запись',
            'tracker.name' => 'Название',
            'tracker.banner' => 'Категория баннера',
            'tracker.limited_character' => 'Лимитированный персонаж',
            'tracker.limited_weapon' => 'Лимитированный Motive',
            'tracker.standard' => 'Стандартный',
            'tracker.beginner' => 'Новичковый',
            'tracker.other' => 'Другой',
            'tracker.rarity' => 'Редкость',
            'tracker.date' => 'Дата и время',
            'tracker.account' => 'Игровой аккаунт',
            'tracker.all_accounts' => 'Все аккаунты',
            'tracker.account_hint' => 'Укажите одинаковое имя для записей одного аккаунта.',
            'tracker.save' => 'Сохранить запись',
            'tracker.history' => 'История',
            'tracker.empty' => 'Записей пока нет. Добавьте первую вручную.',
            'tracker.delete' => 'Удалить',
            'tracker.confirm_delete' => 'Удалить эту запись?',
            'tracker.export' => 'Скачать резервную копию',
            'tracker.backup' => 'Резервная копия',
            'tracker.restore' => 'Добавить записи из копии',
            'tracker.restore_note' => 'При восстановлении новые записи добавляются, существующие с тем же идентификатором сохраняются.',
            'tracker.restore_success' => 'Резервная копия обработана.',
            'tracker.invalid_file' => 'Не удалось прочитать резервную копию. Данные в браузере не изменены.',
            'tracker.storage_error' => 'Не удалось сохранить или прочитать данные браузера. Проверьте настройки хранения.',
            'tracker.required' => 'Заполните все поля.',
            'tracker.count_note' => 'Только записи, сохранённые на этом устройстве.',
            'admin.title' => 'Управление Silver Palace',
            'admin.email' => 'Электронная почта',
            'admin.password' => 'Пароль',
            'admin.login' => 'Войти',
            'admin.logout' => 'Выйти',
            'admin.entries' => 'Материалы',
            'admin.translations' => 'Тексты интерфейса',
            'admin.new' => 'Новый материал',
            'admin.save' => 'Сохранить',
            'admin.saved' => 'Сохранено',
            'admin.error' => 'Не удалось выполнить действие. Проверьте данные и повторите попытку.',
            'admin.type' => 'Тип материала',
            'admin.slug' => 'Адрес латиницей',
            'admin.status' => 'Статус публикации',
            'admin.verification_status' => 'Проверка информации',
            'admin.source_url' => 'Ссылка на источник',
            'admin.entry_title' => 'Название',
            'admin.summary' => 'Краткое описание',
            'admin.body' => 'Содержание',
            'admin.seo_title' => 'SEO-заголовок',
            'admin.seo_description' => 'SEO-описание',
            'admin.draft' => 'Черновик',
            'admin.published' => 'Опубликован',
            'admin.unverified' => 'Не проверено',
            'admin.preliminary' => 'Предварительно',
            'admin.verified' => 'Проверено',
            'admin.character' => 'Персонаж',
            'admin.motive' => 'Motive',
            'admin.equipment' => 'Экипировка',
            'admin.item' => 'Предмет',
            'admin.event' => 'Событие',
            'admin.banner' => 'Баннер',
            'admin.guide' => 'Гайд',
            'admin.promo' => 'Промокод',
            'admin.mechanic' => 'Механика',
        ] as $key => $value) {
            DB::table('translations')->insertOrIgnore([
                'locale' => 'ru', 'key' => $key, 'value' => $value,
                'updated_at' => now(), 'created_at' => now(),
            ]);
        }
    }
}

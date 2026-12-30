<?php

namespace Tests\Feature;

use App\Http\GuideCatalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class GuideCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_catalog_assigns_one_topic_to_guides_without_breaking_original_links(): void
    {
        $guides = [
            ['detektiv-bild-gayd', 'Детектив в Silver Palace: билд и отряды', 'characters'],
            ['smert-hudozhnika-silver-palace-vse-uliki', 'Смерть художника: все улики', 'quests'],
            ['vse-kody-ot-seyfov-v-silver-palace', 'Все коды от сейфов', 'exploration'],
            ['zolushka-boss-silver-palace-kak-pobedit', 'Как победить босса Золушку', 'bosses'],
            ['prokachka-personazhey-silver-palace', 'Прокачка персонажей', 'progression'],
            ['otkroveniya-garant-shansy-silver-palace', 'Откровения: гарант и шансы', 'revelations'],
            ['gayd-dlya-novichkov-silver-palace-pervye-dni', 'Гайд для новичков: команда, откровения и развитие', 'mechanics'],
            ['ezhednevnye-zadaniya-zapas-sil-silver-palace', 'Что делать каждый день: задания и награды', 'activities'],
            ['brand-new-guide', 'Новый материал', 'other'],
        ];

        foreach ($guides as [$slug, $title, $category]) {
            $id = DB::table('content_entries')->insertGetId([
                'type' => 'guide', 'slug' => $slug, 'status' => 'published',
                'verification_status' => 'verified', 'updated_at' => now(),
            ]);
            DB::table('content_translations')->insert([
                'content_entry_id' => $id, 'locale' => 'ru', 'title' => $title, 'summary' => 'Описание',
            ]);
            $this->assertSame($category, GuideCatalog::category($slug, $title));
        }
        $hidden = DB::table('content_entries')->insertGetId([
            'type' => 'guide', 'slug' => 'hidden-bild-gayd', 'status' => 'draft',
            'verification_status' => 'unverified',
        ]);
        DB::table('content_translations')->insert([
            'content_entry_id' => $hidden, 'locale' => 'ru', 'title' => 'Неопубликованный гайд',
        ]);

        // Filtering is progressive enhancement: every published URL stays in
        // the server-rendered catalog, including visits to shared filter URLs.
        $page = $this->get('/guides?category=quests&q=улики');
        $page->assertOk()->assertDontSee('Неопубликованный гайд')
            ->assertSee('rel="canonical" href="https://silverpass.site/guides"', false)
            ->assertSee('data-guides-category="all"', false)
            ->assertSee('крутки молитвы гача pity');
        foreach ($guides as [$slug, $title, $category]) {
            $page->assertSee($title)
                ->assertSee(route('library.show', ['type' => 'guide', 'slug' => $slug]))
                ->assertSee('data-guide-category="'.$category.'"', false)
                ->assertSee('data-guides-category="'.$category.'"', false)
                ->assertSee(GuideCatalog::CATEGORIES[$category]);
        }
    }

    public function test_new_guides_can_be_classified_without_editing_the_slug_map(): void
    {
        $this->assertSame('characters', GuideCatalog::category('new-hero-bild-gayd', 'Новый напарник'));
        $this->assertSame('quests', GuideCatalog::category('new-case-prohozhdenie', 'Новое дело: прохождение'));
        $this->assertSame('bosses', GuideCatalog::category('new-boss-guide', 'Где найти нового босса'));
        $this->assertSame('exploration', GuideCatalog::category('new-puzzle', 'Решение головоломки с механизмом'));
        $this->assertSame('progression', GuideCatalog::category('new-equipment', 'Прокачка снаряжения'));
        $this->assertSame('revelations', GuideCatalog::category('new-banner', 'Расписание баннеров'));
        $this->assertSame('other', GuideCatalog::category('unknown', 'Новый материал'));
    }
}

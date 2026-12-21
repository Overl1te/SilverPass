<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class LibraryTest extends TestCase
{
    use RefreshDatabase;

    public function test_catalog_only_shows_published_characters(): void
    {
        $this->seed();
        $published = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'visible', 'status' => 'published', 'verification_status' => 'preliminary']);
        $draft = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => 'hidden', 'status' => 'draft', 'verification_status' => 'preliminary']);
        DB::table('content_translations')->insert([
            ['content_entry_id' => $published, 'locale' => 'ru', 'title' => 'Visible hero'],
            ['content_entry_id' => $draft, 'locale' => 'ru', 'title' => 'Hidden hero'],
        ]);

        $this->get('/database/characters')->assertOk()->assertSee(route('characters.data'))->assertSee('Visible hero')->assertDontSee('Hidden hero');
        $this->get('/characters/data')->assertOk()->assertSee('Visible hero')->assertDontSee('Hidden hero')->assertSee('Предварительно');
    }

    public function test_tracker_redirects_to_home_without_an_account(): void
    {
        $this->seed();

        $this->get('/tracker')->assertRedirect(route('home'));
    }

    public function test_home_shows_tracker_and_links_to_catalog_and_cookie_policy(): void
    {
        $this->seed();

        $this->get('/')
            ->assertOk()
            ->assertSee('https://silverpass.site/')
            ->assertDontSee('noindex, nofollow')
            ->assertSee('История круток')
            ->assertSee(route('characters.index'))
            ->assertSee(route('legal.cookies'))
            ->assertSee('id="tracker"', false);
    }

    public function test_tracker_import_has_a_separate_page_with_a_link_from_the_tracker(): void
    {
        $this->seed();

        $this->get('/')->assertOk()->assertSee(route('tracker.import'));
        $this->get('/tracker/import')->assertOk()
            ->assertSee('Импорт круток')
            ->assertSee('data-page="import"', false)
            ->assertSee(route('tracker.import-page'))
            ->assertSee(route('tracker.import-script'))
            ->assertSee(route('home'))
            ->assertDontSee('noindex, nofollow');
    }

    public function test_legal_documents_are_accessible_without_an_account(): void
    {
        $this->get('/privacy')->assertOk()->assertSee('Политика конфиденциальности');
        $this->get('/cookies')->assertOk()->assertSee('XSRF-TOKEN');
        $this->get('/terms')->assertOk()->assertSee('Пользовательское соглашение');
        $this->get('/credits')->assertNotFound();
    }

    public function test_sidebar_tools_are_accessible_without_an_account(): void
    {
        $this->get('/calculator')->assertOk()->assertSee('Кристаллов за одну крутку');
        $this->get('/tasks')->assertNotFound();
        $this->get('/database')->assertNotFound();
        $this->get('/timeline')->assertOk()->assertSee(route('timeline.data'))->assertDontSee('Первый показ');
        $this->get('/timeline/data')->assertOk()->assertJsonFragment(['name' => 'Первый показ'])->assertJsonFragment(['name' => 'Месть муравья'])->assertJsonFragment(['name' => 'Её сердце, пылающее внутри'])->assertDontSee('Стандартный репертуар');
        $this->get('/settings')->assertOk()->assertSee(route('home').'#tracker-backup');
    }
}

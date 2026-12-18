<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class TierListTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.admin.access_token' => 'test-admin-token']);
        $this->withHeader('X-Admin-Token', 'test-admin-token');
    }

    public function test_admin_can_manage_placements_and_only_published_characters_are_visible(): void
    {
        $published = $this->character('published-character', 'published', 'Герой');
        $draft = $this->character('draft-character', 'draft', 'Секрет');
        $placements = [
            ['content_entry_id' => $published, 'role' => 'dps', 'tier' => 'S'],
            ['content_entry_id' => $draft, 'role' => 'support', 'tier' => 'A'],
        ];
        $this->putJson('/admin/tier-list', ['placements' => $placements])->assertUnauthorized();
        $this->actingAs(User::factory()->create())->putJson('/admin/tier-list', ['placements' => $placements])->assertForbidden();
        $this->actingAs(User::factory()->create(['is_admin' => true]))->putJson('/admin/tier-list', ['placements' => $placements])->assertOk();
        $this->get('/tier-list')->assertOk()->assertSee('Герой')->assertDontSee('Секрет');
        $this->putJson('/admin/tier-list', ['placements' => []])->assertOk();
        $this->get('/tier-list')->assertDontSee('Герой');
    }

    public function test_invalid_or_duplicate_placements_do_not_replace_saved_data(): void
    {
        $id = $this->character('character', 'published', 'Герой');
        $placement = ['content_entry_id' => $id, 'role' => 'dps', 'tier' => 'S'];
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->putJson('/admin/tier-list', ['placements' => [$placement]])->assertOk();
        $this->putJson('/admin/tier-list', ['placements' => [$placement, $placement]])->assertUnprocessable();
        $this->putJson('/admin/tier-list', ['placements' => [['content_entry_id' => $id, 'role' => 'wrong', 'tier' => 'S']]])->assertUnprocessable();
        $this->getJson('/admin/tier-list')->assertJsonCount(1);
    }

    public function test_psychic_level_is_saved_displayed_and_validated(): void
    {
        $id = $this->character('psychic-character', 'published', 'Герой');
        $placement = ['content_entry_id' => $id, 'role' => 'dps', 'tier' => 'S', 'psychic_level' => 6];
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $this->putJson('/admin/tier-list', ['placements' => [$placement]])->assertOk();
        $this->getJson('/admin/tier-list')->assertJsonFragment(['psychic_level' => 6]);
        $this->get('/tier-list')->assertSee('P6');
        foreach ([0, 7] as $invalid) {
            $this->putJson('/admin/tier-list', ['placements' => [array_replace($placement, ['psychic_level' => $invalid])]])->assertUnprocessable();
        }
        $this->getJson('/admin/tier-list')->assertJsonFragment(['psychic_level' => 6]);
    }

    private function character(string $slug, string $status, string $title): int
    {
        $id = DB::table('content_entries')->insertGetId(['type' => 'character', 'slug' => $slug, 'status' => $status, 'verification_status' => 'unverified']);
        DB::table('content_translations')->insert(['content_entry_id' => $id, 'locale' => 'ru', 'title' => $title]);

        return $id;
    }
}

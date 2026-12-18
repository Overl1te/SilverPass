<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_address_returns_not_found_with_browser_gate(): void
    {
        $this->get('/admin')->assertNotFound()->assertSee('admin_access_token');
    }

    public function test_admin_endpoints_reject_missing_or_invalid_tokens(): void
    {
        config(['services.admin.access_token' => 'correct-token']);
        $this->get('/admin/page')->assertNotFound();
        $this->getJson('/admin/entries')->assertNotFound();
        $this->withHeader('X-Admin-Token', 'wrong-token')->get('/admin/page')->assertNotFound();
        $this->postJson('/admin/login')->assertNotFound();
        $this->actingAs(User::factory()->create(['is_admin' => true]))->getJson('/admin/entries')->assertNotFound();
    }

    public function test_unconfigured_token_never_grants_access(): void
    {
        config(['services.admin.access_token' => null]);
        $this->withHeader('X-Admin-Token', '')->get('/admin/page')->assertNotFound();
    }

    public function test_valid_token_preserves_admin_authentication(): void
    {
        config(['services.admin.access_token' => 'correct-token']);
        $this->withHeader('X-Admin-Token', 'correct-token');
        $this->get('/admin/page')->assertOk();
        $this->getJson('/admin/entries')->assertUnauthorized();
        $admin = User::factory()->create(['is_admin' => true, 'password' => bcrypt('example-password')]);
        $this->postJson('/admin/login', ['email' => $admin->email, 'password' => 'example-password'])->assertOk();
        $this->getJson('/admin/entries')->assertOk();
    }
}

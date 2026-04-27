<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminUserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_update_and_delete_user(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/users', [
            'name' => 'User Baru',
            'email' => 'baru@example.com',
            'role' => 'user',
            'password' => 'password123',
        ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.email', 'baru@example.com')
            ->assertJsonPath('data.role', 'user');

        $userId = $createResponse->json('data.id');

        $this->putJson('/api/admin/users/' . $userId, [
            'name' => 'User Update',
            'email' => 'update@example.com',
            'role' => 'admin',
            'password' => '',
        ])
            ->assertOk()
            ->assertJsonPath('data.role', 'admin')
            ->assertJsonPath('data.email', 'update@example.com');

        $this->deleteJson('/api/admin/users/' . $userId)
            ->assertOk()
            ->assertJsonPath('message', 'User berhasil dihapus.');

        $this->assertDatabaseMissing('users', [
            'id' => $userId,
        ]);
    }

    public function test_admin_cannot_demote_own_account(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->putJson('/api/admin/users/' . $admin->id, [
            'name' => $admin->name,
            'email' => $admin->email,
            'role' => 'user',
            'password' => '',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('role');
    }

    public function test_admin_cannot_delete_own_account(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson('/api/admin/users/' . $admin->id)
            ->assertStatus(422)
            ->assertJsonValidationErrors('user');
    }
}

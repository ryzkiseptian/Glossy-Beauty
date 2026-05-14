<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminCatalogMetaManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_update_and_delete_category(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/categories', [
            'name' => 'Tint',
            'description' => 'Produk bibir warna ringan',
        ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.name', 'Tint')
            ->assertJsonPath('data.slug', 'tint');

        $categoryId = $createResponse->json('data.id');

        $this->putJson('/api/admin/categories/' . $categoryId, [
            'name' => 'Lip Tint',
            'slug' => 'lip-tint',
            'description' => 'Kategori lip tint baru',
        ])
            ->assertOk()
            ->assertJsonPath('data.slug', 'lip-tint')
            ->assertJsonPath('data.description', 'Kategori lip tint baru');

        $this->deleteJson('/api/admin/categories/' . $categoryId)
            ->assertOk()
            ->assertJsonPath('message', 'Kategori berhasil dihapus.');

        $this->assertSoftDeleted('categories', [
            'id' => $categoryId,
        ]);
    }

    public function test_admin_cannot_delete_category_that_still_has_products(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $category = Category::query()->create([
            'name' => 'Complexion',
            'slug' => 'complexion',
        ]);
        $brand = Brand::query()->create([
            'name' => 'Glossy Lab',
            'slug' => 'glossy-lab',
        ]);
        Product::query()->create([
            'name' => 'Cover Skin',
            'slug' => 'cover-skin',
            'price' => 129000,
            'stock' => 4,
            'category_id' => $category->id,
            'brand_id' => $brand->id,
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson('/api/admin/categories/' . $category->id)
            ->assertStatus(422)
            ->assertJsonValidationErrors('category');
    }

    public function test_admin_can_create_update_and_delete_brand(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/brands', [
            'name' => 'Roselle',
            'description' => 'Brand lokal baru',
            'logo' => 'https://example.com/logo.png',
        ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.name', 'Roselle')
            ->assertJsonPath('data.slug', 'roselle');

        $brandId = $createResponse->json('data.id');

        $this->putJson('/api/admin/brands/' . $brandId, [
            'name' => 'Roselle Beauty',
            'slug' => 'roselle-beauty',
            'description' => 'Brand lokal premium',
            'logo' => 'https://example.com/logo-new.png',
        ])
            ->assertOk()
            ->assertJsonPath('data.slug', 'roselle-beauty')
            ->assertJsonPath('data.logo', 'https://example.com/logo-new.png');

        $this->deleteJson('/api/admin/brands/' . $brandId)
            ->assertOk()
            ->assertJsonPath('message', 'Brand berhasil dihapus.');

        $this->assertSoftDeleted('brands', [
            'id' => $brandId,
        ]);
    }

    public function test_admin_cannot_delete_brand_that_still_has_products(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $category = Category::query()->create([
            'name' => 'Mascara Premium',
            'slug' => 'mascara-premium',
        ]);
        $brand = Brand::query()->create([
            'name' => 'Glossy Lab',
            'slug' => 'glossy-lab',
        ]);
        Product::query()->create([
            'name' => 'Lash Lift',
            'slug' => 'lash-lift',
            'price' => 99000,
            'stock' => 6,
            'category_id' => $category->id,
            'brand_id' => $brand->id,
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson('/api/admin/brands/' . $brand->id)
            ->assertStatus(422)
            ->assertJsonValidationErrors('brand');
    }
}

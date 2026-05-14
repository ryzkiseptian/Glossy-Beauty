<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminProductSoftDeleteReuseTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_reuse_product_slug_after_soft_delete(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        Sanctum::actingAs($admin);

        $category = Category::query()->firstOrFail();
        $brand = Brand::query()->firstOrFail();

        $product = Product::query()->create([
            'name' => 'Reusable Product',
            'slug' => 'reusable-product',
            'description' => 'Original product',
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'price' => 100000,
            'stock' => 10,
            'is_active' => true,
        ]);

        $product->delete();

        $this->postJson('/api/admin/products', [
            'name' => 'Reusable Product New',
            'slug' => 'reusable-product',
            'description' => 'Replacement product',
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'price' => 110000,
            'stock' => 5,
            'is_active' => false,
        ])
            ->assertCreated()
            ->assertJsonPath('slug', 'reusable-product');
    }

    public function test_admin_can_reuse_variant_slug_and_sku_after_soft_delete(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        Sanctum::actingAs($admin);

        $product = Product::query()->firstOrFail();
        $supplier = Supplier::query()->create([
            'name' => 'Supplier Variant Reuse',
            'code' => 'SUP-VARIANT-REUSE',
            'is_active' => true,
        ]);
        $product->forceFill([
            'primary_supplier_id' => $supplier->id,
        ])->save();
        $product->allVariants()->delete();

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'shade_name' => 'Natural Beige',
            'name' => 'Natural Beige',
            'slug' => 'natural-beige',
            'sku' => 'GB-0001-NATURAL',
            'stock' => 5,
            'price' => 120000,
            'is_active' => true,
        ]);

        $variant->delete();

        $this->postJson("/api/admin/products/{$product->id}/variants", [
            'shade_name' => 'Natural Beige',
            'sku' => 'GB-0001-NATURAL',
            'stock' => 3,
            'price' => 125000,
            'is_active' => true,
        ])
            ->assertCreated()
            ->assertJsonPath('data.slug', 'natural-beige')
            ->assertJsonPath('data.sku', 'GB-0001-NATURAL');
    }
}

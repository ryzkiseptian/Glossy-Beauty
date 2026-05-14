<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CartValidationTest extends TestCase
{
    use RefreshDatabase;

    public function test_cart_validation_clamps_quantity_to_available_stock(): void
    {
        $variant = ProductVariant::query()
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update([
            'stock' => 2,
            'price' => 123000,
        ]);

        $this->postJson('/api/cart/validate', [
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'quantity' => 5,
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.items.0.id_produk', $variant->product_id)
            ->assertJsonPath('data.items.0.id_shade', $variant->id)
            ->assertJsonPath('data.items.0.jumlah', 2)
            ->assertJsonPath('data.items.0.stok_tersedia', 2)
            ->assertJsonPath('data.changed', true)
            ->assertJsonPath('data.can_checkout', false)
            ->assertJsonPath('data.issues.0.type', 'adjusted');
    }

    public function test_cart_validation_removes_inactive_variant_items(): void
    {
        $variant = ProductVariant::query()
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update([
            'is_active' => false,
        ]);

        $this->postJson('/api/cart/validate', [
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'quantity' => 1,
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.items', [])
            ->assertJsonPath('data.changed', true)
            ->assertJsonPath('data.can_checkout', false)
            ->assertJsonPath('data.issues.0.type', 'removed');
    }

    public function test_cart_validation_keeps_available_simple_product_checkoutable(): void
    {
        $product = Product::query()->create([
            'name' => 'Simple Product Test',
            'slug' => 'simple-product-test',
            'description' => 'Produk sederhana tanpa variant.',
            'stock' => 10,
            'price' => 88000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
        ]);

        $this->postJson('/api/cart/validate', [
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 2,
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.items.0.id_produk', $product->id)
            ->assertJsonPath('data.items.0.jumlah', 2)
            ->assertJsonPath('data.items.0.harga', 88000)
            ->assertJsonPath('data.changed', false)
            ->assertJsonPath('data.can_checkout', true)
            ->assertJsonPath('data.issues', []);
    }
}

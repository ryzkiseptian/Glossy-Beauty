<?php

namespace Tests\Feature;

use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrder;
use App\Models\StockOpname;
use App\Models\Supplier;
use App\Models\User;
use Database\Seeders\ImportRealBusinessDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ImportRealBusinessDataSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_real_business_data_import_is_idempotent_and_respects_inventory_flow(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@glossybeauty.com',
        ]);

        $payload = [
            'meta' => [
                'default_actor_email' => $admin->email,
            ],
            'categories' => [
                [
                    'name' => 'Real Cushion',
                    'slug' => 'real-cushion',
                    'description' => 'Kategori import real',
                ],
            ],
            'brands' => [
                [
                    'name' => 'Real Brand',
                    'slug' => 'real-brand',
                    'description' => 'Brand import real',
                ],
            ],
            'suppliers' => [
                [
                    'name' => 'PT Supplier Real',
                    'code' => 'SUP-REAL-001',
                    'contact_person' => 'Rina',
                    'email' => 'supplier@example.com',
                    'phone' => '08123456789',
                    'province' => 'Jawa Barat',
                    'city' => 'Bandung',
                    'address' => 'Jl. Real No. 1',
                    'notes' => 'Supplier import test',
                    'is_active' => true,
                ],
            ],
            'products' => [
                [
                    'name' => 'Real Cushion Product',
                    'slug' => 'real-cushion-product',
                    'description' => 'Produk import real',
                    'category_slug' => 'real-cushion',
                    'brand_slug' => 'real-brand',
                    'primary_supplier_code' => 'SUP-REAL-001',
                    'price' => 149000,
                    'weight_grams' => 55,
                    'length_cm' => 8,
                    'width_cm' => 8,
                    'height_cm' => 4,
                    'image' => 'products/real-cushion.jpg',
                    'is_active' => true,
                ],
            ],
            'variants' => [
                [
                    'product_slug' => 'real-cushion-product',
                    'shade_name' => 'Warm Ivory',
                    'shade_code' => 'WI',
                    'sku' => 'REAL-CUSHION-WI',
                    'price' => 149000,
                    'weight_grams' => 55,
                    'length_cm' => 8,
                    'width_cm' => 8,
                    'height_cm' => 4,
                    'primary_supplier_code' => 'SUP-REAL-001',
                    'sort_order' => 1,
                    'is_active' => true,
                ],
            ],
            'purchase_orders' => [
                [
                    'po_number' => 'PO-REAL-TEST-001',
                    'supplier_code' => 'SUP-REAL-001',
                    'status' => 'received',
                    'ordered_at' => '2026-05-13',
                    'expected_at' => '2026-05-14',
                    'received_at' => '2026-05-13 10:00:00',
                    'notes' => 'PO test import real',
                    'items' => [
                        [
                            'product_slug' => 'real-cushion-product',
                            'variant_sku' => 'REAL-CUSHION-WI',
                            'qty_ordered' => 10,
                            'qty_received' => 10,
                            'unit_cost' => 91000,
                        ],
                    ],
                ],
            ],
            'stock_opnames' => [
                [
                    'opname_number' => 'SO-REAL-TEST-001',
                    'status' => 'applied',
                    'started_at' => '2026-05-13 12:00:00',
                    'applied_at' => '2026-05-13 12:15:00',
                    'notes' => 'Opname sinkron stok real',
                    'items' => [
                        [
                            'target_type' => 'variant',
                            'product_slug' => 'real-cushion-product',
                            'variant_sku' => 'REAL-CUSHION-WI',
                            'counted_stock' => 8,
                            'notes' => 'Dua unit rusak',
                        ],
                    ],
                ],
            ],
        ];

        $path = storage_path('app/testing-real-business-data.json');
        $directory = dirname($path);

        if (! is_dir($directory)) {
            mkdir($directory, 0777, true);
        }

        file_put_contents($path, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        try {
            $seeder = $this->app->make(ImportRealBusinessDataSeeder::class);
            $seeder->importFrom($path);
            $seeder->importFrom($path);
        } finally {
            @unlink($path);
        }

        $supplier = Supplier::query()->where('code', 'SUP-REAL-001')->firstOrFail();
        $product = Product::query()->where('slug', 'real-cushion-product')->firstOrFail();
        $variant = ProductVariant::query()->where('sku', 'REAL-CUSHION-WI')->firstOrFail();
        $purchaseOrder = PurchaseOrder::query()->where('po_number', 'PO-REAL-TEST-001')->firstOrFail();
        $stockOpname = StockOpname::query()->where('opname_number', 'SO-REAL-TEST-001')->firstOrFail();

        $this->assertSame($supplier->id, $product->primary_supplier_id);
        $this->assertSame($supplier->id, $variant->primary_supplier_id);
        $this->assertTrue((bool) $product->is_active);
        $this->assertTrue((bool) $variant->is_active);
        $this->assertSame('received', $purchaseOrder->status);
        $this->assertSame('applied', $stockOpname->status);
        $this->assertSame(8, (int) $variant->stock);
        $this->assertSame(2, InventoryMovement::query()->count());

        $this->assertDatabaseHas('purchase_order_items', [
            'purchase_order_id' => $purchaseOrder->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'qty_ordered' => 10,
            'qty_received' => 10,
            'unit_cost' => 91000,
        ]);

        $this->assertDatabaseHas('inventory_movements', [
            'type' => 'stock_in',
            'reference_type' => 'purchase_order',
            'reference_id' => $purchaseOrder->id,
            'quantity' => 10,
            'stock_before' => 0,
            'stock_after' => 10,
        ]);

        $this->assertDatabaseHas('inventory_movements', [
            'type' => 'adjustment',
            'reference_type' => 'stock_opname',
            'reference_id' => $stockOpname->id,
            'quantity' => 2,
            'stock_before' => 10,
            'stock_after' => 8,
        ]);
    }

    public function test_real_business_data_import_can_read_private_path_from_environment(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@glossybeauty.com',
        ]);

        $payload = [
            'meta' => [
                'default_actor_email' => $admin->email,
            ],
            'categories' => [
                [
                    'name' => 'Private Import Category',
                    'slug' => 'private-import-category',
                ],
            ],
            'brands' => [
                [
                    'name' => 'Private Import Brand',
                    'slug' => 'private-import-brand',
                ],
            ],
            'suppliers' => [],
            'products' => [],
            'variants' => [],
            'purchase_orders' => [],
            'stock_opnames' => [],
        ];

        $relativePath = 'storage/app/private/imports/testing-real-business-data.json';
        $absolutePath = base_path($relativePath);
        $directory = dirname($absolutePath);

        if (! is_dir($directory)) {
            mkdir($directory, 0777, true);
        }

        file_put_contents($absolutePath, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        $this->app['config']->set('app.env', 'testing');
        putenv('REAL_BUSINESS_DATA_PATH=' . $relativePath);
        $_ENV['REAL_BUSINESS_DATA_PATH'] = $relativePath;
        $_SERVER['REAL_BUSINESS_DATA_PATH'] = $relativePath;

        try {
            $this->app->make(ImportRealBusinessDataSeeder::class)->run();
        } finally {
            @unlink($absolutePath);
            putenv('REAL_BUSINESS_DATA_PATH');
            unset($_ENV['REAL_BUSINESS_DATA_PATH'], $_SERVER['REAL_BUSINESS_DATA_PATH']);
        }

        $this->assertDatabaseHas('categories', [
            'slug' => 'private-import-category',
        ]);

        $this->assertDatabaseHas('brands', [
            'slug' => 'private-import-brand',
        ]);
    }
}

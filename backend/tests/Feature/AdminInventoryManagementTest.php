<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Models\User;
use App\Services\OrderStockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminInventoryManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_update_and_delete_supplier(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/suppliers', [
            'name' => 'PT Sinar Cemerlang',
            'contact_person' => 'Rina',
            'email' => 'supplier@example.com',
            'phone' => '08123456789',
            'city' => 'Bekasi',
            'province' => 'Jawa Barat',
            'notes' => 'Supplier utama restock cushion.',
        ]);

        $createResponse
            ->assertCreated()
            ->assertJsonPath('data.name', 'PT Sinar Cemerlang')
            ->assertJsonPath('data.contact_person', 'Rina')
            ->assertJsonPath('data.created_by_name', $admin->name);

        $supplierId = $createResponse->json('data.id');

        $this->putJson('/api/admin/suppliers/' . $supplierId, [
            'name' => 'PT Sinar Cemerlang Abadi',
            'code' => 'SCA-BEKASI',
            'contact_person' => 'Rina Putri',
            'email' => 'restock@example.com',
            'phone' => '081200000001',
            'city' => 'Kabupaten Bekasi',
            'province' => 'Jawa Barat',
            'is_active' => false,
        ])
            ->assertOk()
            ->assertJsonPath('data.code', 'SCA-BEKASI')
            ->assertJsonPath('data.updated_by_name', $admin->name)
            ->assertJsonPath('data.is_active', false);

        $this->deleteJson('/api/admin/suppliers/' . $supplierId)
            ->assertOk()
            ->assertJsonPath('message', 'Supplier berhasil dihapus.');

        $this->assertSoftDeleted('suppliers', [
            'id' => $supplierId,
        ]);
    }

    public function test_admin_can_record_stock_in_out_and_adjustment_movements(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Restock',
            'code' => 'SUP-RESTOCK',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Simple Inventory Product',
            'slug' => 'simple-inventory-product',
            'description' => 'Produk tanpa variant.',
            'stock' => 5,
            'price' => 99000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
        ]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/inventory/stock-in', [
            'target_type' => 'product',
            'target_id' => $product->id,
            'quantity' => 7,
            'supplier_id' => $supplier->id,
            'notes' => 'Restock awal minggu',
        ])
            ->assertCreated()
            ->assertJsonPath('data.type', 'stock_in')
            ->assertJsonPath('data.direction', 'in')
            ->assertJsonPath('data.stock_before', 5)
            ->assertJsonPath('data.stock_after', 12)
            ->assertJsonPath('data.supplier_name', 'Supplier Restock')
            ->assertJsonPath('data.created_by_name', $admin->name);

        $this->postJson('/api/admin/inventory/stock-out', [
            'target_type' => 'product',
            'target_id' => $product->id,
            'quantity' => 2,
            'notes' => 'Sample tester toko',
        ])
            ->assertCreated()
            ->assertJsonPath('data.type', 'stock_out')
            ->assertJsonPath('data.direction', 'out')
            ->assertJsonPath('data.stock_before', 12)
            ->assertJsonPath('data.stock_after', 10);

        $this->postJson('/api/admin/inventory/adjustments', [
            'target_type' => 'product',
            'target_id' => $product->id,
            'target_stock' => 9,
            'notes' => 'Penyesuaian stok opname',
        ])
            ->assertCreated()
            ->assertJsonPath('data.type', 'adjustment')
            ->assertJsonPath('data.direction', 'out')
            ->assertJsonPath('data.stock_before', 10)
            ->assertJsonPath('data.stock_after', 9);

        $this->assertSame(9, (int) $product->fresh()->stock);
        $this->assertSame(3, InventoryMovement::query()->count());
    }

    public function test_order_stock_service_records_variant_inventory_movements(): void
    {
        $user = User::factory()->create();

        $product = Product::query()->create([
            'name' => 'Variant Movement Product',
            'slug' => 'variant-movement-product',
            'description' => 'Produk dengan shade untuk test movement.',
            'stock' => 0,
            'price' => 119000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'shade_name' => 'Natural Beige',
            'shade_code' => 'NB',
            'sku' => 'NB-001',
            'name' => 'Natural Beige',
            'slug' => 'natural-beige',
            'price' => 119000,
            'stock' => 6,
            'sort_order' => 1,
            'is_active' => true,
        ]);

        $order = Order::query()->create([
            'user_id' => $user->id,
            'created_by_user_id' => $user->id,
            'updated_by_user_id' => $user->id,
            'order_number' => 'GLS-INV-001',
            'customer_name' => 'Glossy Buyer',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 238000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 238000,
            'status' => 'pending',
            'payment_status' => 'pending',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);

        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'variant_id' => $variant->id,
                'quantity' => 2,
            ],
        ]));

        $order->refresh();
        $stockService->commitReservation($order->load('items'));
        $stockService->releaseReservation($order->fresh('items'));

        $this->assertDatabaseHas('inventory_movements', [
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'type' => 'reserved',
            'direction' => 'out',
            'quantity' => 2,
            'stock_before' => 6,
            'stock_after' => 4,
            'reference_type' => 'order',
            'reference_id' => $order->id,
        ]);

        $this->assertDatabaseHas('inventory_movements', [
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'type' => 'committed',
            'direction' => 'neutral',
            'quantity' => 2,
            'stock_before' => 4,
            'stock_after' => 4,
            'reference_type' => 'order',
            'reference_id' => $order->id,
        ]);

        $this->assertDatabaseMissing('inventory_movements', [
            'type' => 'released',
            'reference_id' => $order->id,
        ]);
    }

    public function test_order_stock_service_records_release_inventory_movement_for_cancelled_reservation(): void
    {
        $user = User::factory()->create();

        $product = Product::query()->create([
            'name' => 'Release Movement Product',
            'slug' => 'release-movement-product',
            'description' => 'Produk simple untuk test release.',
            'stock' => 4,
            'price' => 87000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
        ]);

        $order = Order::query()->create([
            'user_id' => $user->id,
            'created_by_user_id' => $user->id,
            'updated_by_user_id' => $user->id,
            'order_number' => 'GLS-INV-REL-001',
            'customer_name' => 'Glossy Buyer',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Melati No. 2',
            'subtotal' => 174000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 174000,
            'status' => 'pending',
            'payment_status' => 'pending',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);

        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'quantity' => 2,
            ],
        ]));

        $stockService->releaseReservation($order->fresh('items'));

        $this->assertDatabaseHas('inventory_movements', [
            'product_id' => $product->id,
            'product_variant_id' => null,
            'type' => 'released',
            'direction' => 'in',
            'quantity' => 2,
            'stock_before' => 2,
            'stock_after' => 4,
            'reference_type' => 'order',
            'reference_id' => $order->id,
        ]);
    }

    public function test_admin_can_assign_primary_supplier_to_product_and_variant(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Mapping',
            'code' => 'SUP-MAP',
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);

        $productResponse = $this->postJson('/api/admin/products', [
            'name' => 'Produk Supplier Mapping',
            'description' => 'Produk untuk test supplier linkage.',
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
            'stock' => 5,
            'price' => 99000,
            'is_active' => false,
        ])->assertCreated();

        $productId = $productResponse->json('id');

        $this->assertDatabaseHas('products', [
            'id' => $productId,
            'primary_supplier_id' => $supplier->id,
        ]);

        $variantResponse = $this->postJson('/api/admin/products/' . $productId . '/variants', [
            'shade_name' => 'Supplier Shade',
            'stock' => 3,
            'price' => 109000,
            'primary_supplier_id' => $supplier->id,
            'is_active' => true,
        ])->assertCreated();

        $variantId = $variantResponse->json('data.id');

        $this->assertDatabaseHas('product_variants', [
            'id' => $variantId,
            'primary_supplier_id' => $supplier->id,
        ]);

        $this->getJson('/api/admin/suppliers')
            ->assertOk()
            ->assertJsonPath('data.0.linked_brands_count', 1)
            ->assertJsonPath('data.0.linked_products_count', 1)
            ->assertJsonPath('data.0.linked_variants_count', 1)
            ->assertJsonPath('data.0.direct_products_count', 1)
            ->assertJsonPath('data.0.direct_variants_count', 1)
            ->assertJsonPath('data.0.linked_brand_names.0', Category::query()->first() ? Brand::query()->first()->name : null);
    }

    public function test_admin_cannot_activate_product_without_received_purchase_history(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Guard Product',
            'code' => 'SUP-GUARD-PROD',
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/products', [
            'name' => 'Produk Belum PO',
            'description' => 'Produk guard aktivasi.',
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
            'stock' => 5,
            'price' => 99000,
            'is_active' => true,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['is_active']);
    }

    public function test_admin_cannot_activate_variant_without_effective_supplier(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Guard Variant',
            'slug' => 'produk-guard-variant',
            'description' => 'Produk untuk guard variant aktif.',
            'stock' => 0,
            'price' => 99000,
            'image' => null,
            'is_active' => false,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => null,
        ]);

        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/products/' . $product->id . '/variants', [
            'shade_name' => 'Tanpa Supplier',
            'stock' => 3,
            'price' => 109000,
            'is_active' => true,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['primary_supplier_id']);
    }

    public function test_admin_can_activate_product_after_variant_level_purchase_history_exists(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Guard Variant History',
            'code' => 'SUP-GUARD-VAR-HIST',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Aktivasi Variant History',
            'slug' => 'produk-aktivasi-variant-history',
            'description' => 'Produk untuk test aktivasi dari histori PO variant.',
            'stock' => 0,
            'price' => 125000,
            'image' => null,
            'is_active' => false,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'primary_supplier_id' => $supplier->id,
            'shade_name' => 'Warm Beige',
            'name' => 'Warm Beige',
            'slug' => 'warm-beige',
            'sku' => 'GB-9999-WARMBEIG',
            'stock' => 0,
            'price' => 125000,
            'sort_order' => 1,
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'variant',
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 78000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 4,
                ],
            ],
        ])->assertOk();

        $this->putJson('/api/admin/products/' . $product->id, [
            'is_active' => true,
        ])
            ->assertOk()
            ->assertJsonPath('is_active', true);
    }

    public function test_dashboard_and_catalog_audit_treat_variant_level_supplier_and_purchase_history_as_ready(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Variant Ready',
            'code' => 'SUP-VARIANT-READY',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Variant Ready',
            'slug' => 'produk-variant-ready',
            'description' => 'Produk aktif yang readiness-nya datang dari variant.',
            'stock' => 0,
            'price' => 129000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => null,
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'primary_supplier_id' => $supplier->id,
            'shade_name' => 'Honey Beige',
            'name' => 'Honey Beige',
            'slug' => 'honey-beige',
            'sku' => 'HB-001',
            'stock' => 0,
            'price' => 129000,
            'sort_order' => 1,
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'variant',
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'qty_ordered' => 3,
                    'unit_cost' => 82000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 3,
                ],
            ],
        ])->assertOk();

        $this->getJson('/api/admin/products/options')
            ->assertOk()
            ->assertJsonPath('catalog_audit.total_suppliers', 1)
            ->assertJsonPath('catalog_audit.products_missing_supplier', 25)
            ->assertJsonPath('catalog_audit.variants_missing_supplier', 54)
            ->assertJsonPath('catalog_audit.products_with_purchase_history', 1)
            ->assertJsonPath('catalog_audit.products_ready_for_operations', 1);

        $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('catalog_health.suppliers', 1)
            ->assertJsonPath('catalog_health.received_purchase_orders', 1)
            ->assertJsonPath('catalog_health.products_ready', 1)
            ->assertJsonPath('catalog_health.products_needing_supplier', 25)
            ->assertJsonPath('catalog_health.products_needing_purchase_history', 0)
            ->assertJsonPath('catalog_health.variants_missing_supplier', 54);
    }

    public function test_dashboard_supplier_summary_and_stock_alert_use_effective_supplier_linkage(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Effective Linkage',
            'code' => 'SUP-EFFECTIVE',
            'is_active' => true,
            'city' => 'Bekasi',
            'province' => 'Jawa Barat',
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Stock Alert Supplier',
            'slug' => 'produk-stock-alert-supplier',
            'description' => 'Produk untuk test supplier summary dashboard.',
            'stock' => 0,
            'price' => 119000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'primary_supplier_id' => null,
            'shade_name' => 'Soft Beige',
            'name' => 'Soft Beige',
            'slug' => 'soft-beige',
            'sku' => 'SB-001',
            'stock' => 4,
            'price' => 119000,
            'sort_order' => 1,
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 6,
                    'unit_cost' => 76000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 6,
                ],
            ],
        ])->assertOk();

        $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('supplier_summary.0.code', 'SUP-EFFECTIVE')
            ->assertJsonPath('supplier_summary.0.brands_count', 1)
            ->assertJsonPath('supplier_summary.0.products_count', 1)
            ->assertJsonPath('supplier_summary.0.variants_count', 1)
            ->assertJsonPath('supplier_summary.0.inherited_variants_count', 1)
            ->assertJsonPath('supplier_summary.0.received_purchase_orders_count', 1)
            ->assertJsonPath('supplier_summary.0.received_units', 6)
            ->assertJsonPath('stock_alerts.0.product_id', $product->id)
            ->assertJsonPath('stock_alerts.0.variant_id', $variant->id)
            ->assertJsonPath('stock_alerts.0.supplier_name', 'Supplier Effective Linkage')
            ->assertJsonPath('stock_alerts.0.supplier_code', 'SUP-EFFECTIVE');
    }

    public function test_dashboard_revenue_and_top_selling_use_paid_total_and_discount_adjusted_merchandise_revenue(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Dashboard Revenue',
            'code' => 'SUP-DASH-REV',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Dashboard Revenue',
            'slug' => 'produk-dashboard-revenue',
            'description' => 'Produk untuk test revenue dashboard.',
            'stock' => 0,
            'price' => 120000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 70000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 4,
                ],
            ],
        ])->assertOk();

        $buyer = User::factory()->create();
        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-DASH-REV-001',
            'customer_name' => 'Buyer Dashboard Revenue',
            'customer_email' => 'dashrev@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Revenue No. 1',
            'subtotal' => 240000,
            'shipping_cost' => 20000,
            'discount_amount' => 40000,
            'total' => 220000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);
        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'quantity' => 2,
            ],
        ]));
        $stockService->commitReservation($order->fresh('items'));

        $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('overview.paid_orders', 1)
            ->assertJsonPath('overview.paid_revenue', 220000)
            ->assertJsonPath('overview.customer_paid_total', 220000)
            ->assertJsonPath('overview.gross_merchandise_revenue', 240000)
            ->assertJsonPath('overview.allocated_discount', 40000)
            ->assertJsonPath('overview.net_merchandise_revenue', 200000)
            ->assertJsonPath('overview.shipping_revenue_collected', 20000)
            ->assertJsonPath('top_selling_products.0.label', 'Produk Dashboard Revenue')
            ->assertJsonPath('top_selling_products.0.sold_units', 2)
            ->assertJsonPath('top_selling_products.0.gross_merchandise_revenue', 240000)
            ->assertJsonPath('top_selling_products.0.allocated_discount', 40000)
            ->assertJsonPath('top_selling_products.0.net_merchandise_revenue', 200000)
            ->assertJsonPath('top_selling_products.0.paid_revenue', 200000);
    }

    public function test_admin_product_options_include_catalog_audit_and_product_flags(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Catalog Link',
            'code' => 'SUP-CAT',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Siap Operasional',
            'slug' => 'produk-siap-operasional',
            'description' => 'Produk untuk audit readiness katalog.',
            'stock' => 6,
            'price' => 119000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 70000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 4,
                ],
            ],
        ])->assertOk();

        $buyer = User::factory()->create();
        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-CATALOG-001',
            'customer_name' => 'Buyer Catalog',
            'customer_email' => 'catalog@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Catalog No. 1',
            'subtotal' => 238000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 238000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);
        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'quantity' => 2,
            ],
        ]));
        $stockService->commitReservation($order->fresh('items'));

        $this->getJson('/api/admin/products/options')
            ->assertOk()
            ->assertJsonPath('catalog_audit.total_suppliers', 1)
            ->assertJsonPath('catalog_audit.products_with_purchase_history', 1)
            ->assertJsonPath('catalog_audit.products_with_cost_basis', 1)
            ->assertJsonPath('catalog_audit.products_ready_for_operations', 1);

        $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('overview.total_orders', 1)
            ->assertJsonPath('overview.pending_payment_orders', 0)
            ->assertJsonPath('overview.paid_orders', 1)
            ->assertJsonPath('overview.paid_revenue', 238000)
            ->assertJsonPath('overview.low_stock_variants', 0)
            ->assertJsonPath('catalog_health.suppliers', 1)
            ->assertJsonPath('catalog_health.received_purchase_orders', 1)
            ->assertJsonPath('catalog_health.products_ready', 1)
            ->assertJsonPath('catalog_health.products_needing_supplier', 25)
            ->assertJsonPath('catalog_health.products_needing_purchase_history', 0)
            ->assertJsonPath('top_selling_products.0.label', 'Produk Siap Operasional')
            ->assertJsonPath('top_selling_products.0.sold_units', 2)
            ->assertJsonPath('top_selling_products.0.paid_revenue', 238000)
            ->assertJsonPath('supplier_summary.0.code', 'SUP-CAT')
            ->assertJsonPath('supplier_summary.0.received_purchase_orders_count', 1)
            ->assertJsonPath('supplier_summary.0.received_units', 4)
            ->assertJsonCount(2, 'recent_activity');

        $this->getJson('/api/admin/products?search=Produk Siap Operasional')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Produk Siap Operasional')
            ->assertJsonPath('data.0.has_direct_supplier', true)
            ->assertJsonPath('data.0.has_effective_supplier_assignment', true)
            ->assertJsonPath('data.0.has_purchase_history', true)
            ->assertJsonPath('data.0.has_cost_basis_history', true)
            ->assertJsonPath('data.0.operational_status', 'ready');
    }

    public function test_low_stock_endpoint_returns_supplier_enriched_rows(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Low Stock',
            'code' => 'SUP-LOW',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Low Stock',
            'slug' => 'produk-low-stock',
            'description' => 'Produk hampir habis.',
            'stock' => 2,
            'price' => 87000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/inventory/low-stock?threshold=5')
            ->assertOk()
            ->assertJsonPath('data.0.product_id', $product->id)
            ->assertJsonPath('data.0.stock', 2)
            ->assertJsonPath('data.0.supplier_name', 'Supplier Low Stock');
    }

    public function test_admin_can_create_and_receive_purchase_order(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier PO',
            'code' => 'SUP-PO',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk PO',
            'slug' => 'produk-po',
            'description' => 'Produk untuk test purchase order.',
            'stock' => 1,
            'price' => 115000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 75000,
                ],
            ],
        ])->assertCreated();

        $purchaseOrderId = $createResponse->json('data.id');
        $itemId = $createResponse->json('data.items.0.id');

        $this->postJson('/api/admin/purchase-orders/' . $purchaseOrderId . '/receive', [
            'items' => [
                [
                    'id' => $itemId,
                    'qty_received' => 4,
                ],
            ],
            'notes' => 'Barang datang lengkap',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'received')
            ->assertJsonPath('data.total_received', 4);

        $this->assertSame(5, (int) $product->fresh()->stock);
        $this->assertDatabaseHas('inventory_movements', [
            'product_id' => $product->id,
            'type' => 'stock_in',
            'reference_type' => 'purchase_order',
            'reference_id' => $purchaseOrderId,
            'stock_before' => 1,
            'stock_after' => 5,
        ]);
    }

    public function test_purchase_order_cannot_change_supplier_or_reduce_received_item_after_partial_receive(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplierA = Supplier::query()->create([
            'name' => 'Supplier A',
            'code' => 'SUP-A',
            'is_active' => true,
        ]);
        $supplierB = Supplier::query()->create([
            'name' => 'Supplier B',
            'code' => 'SUP-B',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Partial PO',
            'slug' => 'produk-partial-po',
            'description' => 'Produk untuk test hardening PO.',
            'stock' => 2,
            'price' => 99000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplierA->id,
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplierA->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 5,
                    'unit_cost' => 70000,
                ],
            ],
        ])->assertCreated();

        $purchaseOrderId = $createResponse->json('data.id');
        $itemId = $createResponse->json('data.items.0.id');

        $this->postJson('/api/admin/purchase-orders/' . $purchaseOrderId . '/receive', [
            'items' => [
                ['id' => $itemId, 'qty_received' => 2],
            ],
        ])->assertOk();

        $this->putJson('/api/admin/purchase-orders/' . $purchaseOrderId, [
            'supplier_id' => $supplierB->id,
            'status' => 'partially_received',
            'items' => [
                [
                    'id' => $itemId,
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 5,
                    'unit_cost' => 70000,
                ],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('supplier_id');

        $this->putJson('/api/admin/purchase-orders/' . $purchaseOrderId, [
            'supplier_id' => $supplierA->id,
            'status' => 'partially_received',
            'items' => [
                [
                    'id' => $itemId,
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 1,
                    'unit_cost' => 70000,
                ],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('items');
    }

    public function test_purchase_order_analytics_returns_received_spend_summary(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Analytics',
            'code' => 'SUP-ANL',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Analytics',
            'slug' => 'produk-analytics',
            'description' => 'Produk analytics purchasing.',
            'stock' => 0,
            'price' => 125000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 3,
                    'unit_cost' => 80000,
                ],
            ],
        ])->assertCreated();

        $purchaseOrderId = $createResponse->json('data.id');
        $itemId = $createResponse->json('data.items.0.id');

        $this->postJson('/api/admin/purchase-orders/' . $purchaseOrderId . '/receive', [
            'items' => [
                ['id' => $itemId, 'qty_received' => 3],
            ],
        ])->assertOk();

        $this->getJson('/api/admin/purchase-orders/analytics')
            ->assertOk()
            ->assertJsonPath('data.total_purchase_orders', 1)
            ->assertJsonPath('data.total_received_units', 3)
            ->assertJsonPath('data.total_spend', 240000)
            ->assertJsonPath('data.active_suppliers', 1)
            ->assertJsonPath('data.top_items.0.label', 'Produk Analytics')
            ->assertJsonPath('data.supplier_breakdown.0.supplier_name', 'Supplier Analytics');
    }

    public function test_admin_can_create_and_apply_stock_opname_session(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Opname',
            'code' => 'SUP-OPN',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Opname',
            'slug' => 'produk-opname',
            'description' => 'Produk untuk stock opname.',
            'stock' => 7,
            'price' => 105000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/stock-opnames', [
            'notes' => 'Opname mingguan gudang utama',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'counted_stock' => 5,
                    'notes' => 'Ada 2 pcs rusak',
                ],
            ],
        ])->assertCreated();

        $stockOpnameId = $createResponse->json('data.id');

        $createResponse
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.items.0.system_stock', 7)
            ->assertJsonPath('data.items.0.counted_stock', 5)
            ->assertJsonPath('data.items.0.difference', -2);

        $this->postJson('/api/admin/stock-opnames/' . $stockOpnameId . '/apply')
            ->assertOk()
            ->assertJsonPath('data.status', 'applied')
            ->assertJsonPath('data.applied_by_name', $admin->name);

        $this->assertSame(5, (int) $product->fresh()->stock);
        $this->assertDatabaseHas('inventory_movements', [
            'product_id' => $product->id,
            'type' => 'adjustment',
            'reference_type' => 'stock_opname',
            'reference_id' => $stockOpnameId,
            'stock_before' => 7,
            'stock_after' => 5,
        ]);
    }

    public function test_stock_opname_apply_is_blocked_when_system_stock_changes_after_draft(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Drift Opname',
            'slug' => 'produk-drift-opname',
            'description' => 'Produk untuk test drift stock opname.',
            'stock' => 10,
            'price' => 92000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/stock-opnames', [
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'counted_stock' => 9,
                ],
            ],
        ])->assertCreated();

        $stockOpnameId = $createResponse->json('data.id');

        $product->forceFill([
            'stock' => 8,
        ])->save();

        $this->postJson('/api/admin/stock-opnames/' . $stockOpnameId . '/apply')
            ->assertStatus(422)
            ->assertJsonValidationErrors('stock_opname');
    }

    public function test_profit_report_returns_purchase_cost_selling_price_and_estimated_profit(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Profit',
            'code' => 'SUP-PROFIT',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Profit',
            'slug' => 'produk-profit',
            'description' => 'Produk untuk report profit.',
            'stock' => 2,
            'price' => 120000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        $buyer = User::factory()->create();

        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-PROFIT-001',
            'customer_name' => 'Buyer Profit',
            'customer_email' => 'profit@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Profit No. 1',
            'subtotal' => 240000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 240000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        $order->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'price' => 120000,
            'quantity' => 2,
            'reserved_quantity' => 2,
            'stock_status' => 'committed',
            'committed_at' => now(),
            'subtotal' => 240000,
        ]);

        Sanctum::actingAs($admin);

        $createResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 70000,
                ],
            ],
        ])->assertCreated();

        $purchaseOrderId = $createResponse->json('data.id');
        $itemId = $createResponse->json('data.items.0.id');

        $this->postJson('/api/admin/purchase-orders/' . $purchaseOrderId . '/receive', [
            'items' => [
                [
                    'id' => $itemId,
                    'qty_received' => 4,
                ],
            ],
        ])->assertOk();

        $this->getJson('/api/admin/reports/profit')
            ->assertOk()
            ->assertJsonPath('data.0.label', 'Produk Profit')
            ->assertJsonPath('data.0.avg_purchase_cost', 70000)
            ->assertJsonPath('data.0.selling_price', 120000)
            ->assertJsonPath('data.0.margin_per_unit', 50000)
            ->assertJsonPath('data.0.sold_units_paid', 2)
            ->assertJsonPath('data.0.paid_revenue', 240000)
            ->assertJsonPath('data.0.estimated_cogs_paid', 140000)
            ->assertJsonPath('data.0.estimated_gross_profit_paid', 100000)
            ->assertJsonPath('meta.estimated_gross_profit_paid', 100000);
    }

    public function test_commit_reservation_snapshots_cost_basis_for_paid_order_items(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Snapshot',
            'code' => 'SUP-SNAP',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Snapshot',
            'slug' => 'produk-snapshot',
            'description' => 'Produk untuk snapshot HPP.',
            'stock' => 0,
            'price' => 125000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 5,
                    'unit_cost' => 80000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 5,
                ],
            ],
        ])->assertOk();

        $buyer = User::factory()->create();
        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-SNAP-001',
            'customer_name' => 'Buyer Snapshot',
            'customer_email' => 'snapshot@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Snapshot No. 1',
            'subtotal' => 250000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 250000,
            'status' => 'pending',
            'payment_status' => 'pending',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);

        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'quantity' => 2,
            ],
        ]));

        $stockService->commitReservation($order->fresh('items'));

        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'product_id' => $product->id,
            'cost_basis_unit' => 80000,
            'cost_basis_total' => 160000,
            'cost_basis_source' => 'weighted_average_po',
            'stock_status' => 'committed',
        ]);
    }

    public function test_profit_report_keeps_paid_order_profit_stable_after_later_purchase_cost_changes(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Stable Profit',
            'code' => 'SUP-STABLE',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Stable Profit',
            'slug' => 'produk-stable-profit',
            'description' => 'Produk untuk test stabilitas profit.',
            'stock' => 0,
            'price' => 120000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $firstPo = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 70000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $firstPo->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $firstPo->json('data.items.0.id'),
                    'qty_received' => 4,
                ],
            ],
        ])->assertOk();

        $buyer = User::factory()->create();
        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-STABLE-001',
            'customer_name' => 'Buyer Stable',
            'customer_email' => 'stable@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Stable No. 1',
            'subtotal' => 240000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 240000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);
        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'quantity' => 2,
            ],
        ]));
        $stockService->commitReservation($order->fresh('items'));

        $secondPo = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 2,
                    'unit_cost' => 90000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $secondPo->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $secondPo->json('data.items.0.id'),
                    'qty_received' => 2,
                ],
            ],
        ])->assertOk();

        $this->getJson('/api/admin/reports/profit')
            ->assertOk()
            ->assertJsonPath('data.0.label', 'Produk Stable Profit')
            ->assertJsonPath('data.0.avg_purchase_cost', 76666.67)
            ->assertJsonPath('data.0.sold_units_snapshotted', 2)
            ->assertJsonPath('data.0.sold_units_fallback_estimated', 0)
            ->assertJsonPath('data.0.estimated_cogs_paid', 140000)
            ->assertJsonPath('data.0.estimated_gross_profit_paid', 100000)
            ->assertJsonPath('meta.sold_units_snapshotted', 2)
            ->assertJsonPath('meta.sold_units_fallback_estimated', 0);
    }

    public function test_profit_report_allocates_order_discount_into_net_merchandise_profit(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Discount Profit',
            'code' => 'SUP-DISC',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Discount Profit',
            'slug' => 'produk-discount-profit',
            'description' => 'Produk untuk test alokasi diskon profit.',
            'stock' => 0,
            'price' => 120000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 70000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 4,
                ],
            ],
        ])->assertOk();

        $buyer = User::factory()->create();
        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-DISC-001',
            'customer_name' => 'Buyer Discount',
            'customer_email' => 'discount@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Discount No. 1',
            'subtotal' => 240000,
            'shipping_cost' => 20000,
            'discount_amount' => 40000,
            'total' => 220000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);
        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'quantity' => 2,
            ],
        ]));
        $stockService->commitReservation($order->fresh('items'));

        $this->getJson('/api/admin/reports/profit')
            ->assertOk()
            ->assertJsonPath('data.0.label', 'Produk Discount Profit')
            ->assertJsonPath('data.0.gross_merchandise_revenue', 240000)
            ->assertJsonPath('data.0.allocated_discount', 40000)
            ->assertJsonPath('data.0.net_merchandise_revenue', 200000)
            ->assertJsonPath('data.0.estimated_cogs_paid', 140000)
            ->assertJsonPath('data.0.estimated_gross_profit_paid', 60000)
            ->assertJsonPath('meta.gross_merchandise_revenue', 240000)
            ->assertJsonPath('meta.allocated_discount', 40000)
            ->assertJsonPath('meta.net_merchandise_revenue', 200000)
            ->assertJsonPath('meta.shipping_revenue_collected', 20000)
            ->assertJsonPath('meta.customer_paid_total', 220000);
    }

    public function test_admin_can_store_operational_costs_on_order_status_update(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $buyer = User::factory()->create();

        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-OPS-001',
            'customer_name' => 'Buyer Ops',
            'customer_email' => 'ops@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Operasional No. 1',
            'subtotal' => 150000,
            'shipping_cost' => 15000,
            'discount_amount' => 5000,
            'total' => 160000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $order->id . '/status', [
            'payment_gateway_fee' => 4500,
            'shipping_subsidy_cost' => 3000,
            'packaging_cost' => 2000,
            'other_operational_cost' => 1500,
        ])
            ->assertOk()
            ->assertJsonPath('data.payment_gateway_fee', '4500.00')
            ->assertJsonPath('data.shipping_subsidy_cost', '3000.00')
            ->assertJsonPath('data.packaging_cost', '2000.00')
            ->assertJsonPath('data.other_operational_cost', '1500.00')
            ->assertJsonPath('data.updater.name', $admin->name);

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_gateway_fee' => 4500,
            'shipping_subsidy_cost' => 3000,
            'packaging_cost' => 2000,
            'other_operational_cost' => 1500,
            'updated_by_user_id' => $admin->id,
        ]);
    }

    public function test_admin_cannot_manually_override_midtrans_payment_status(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $buyer = User::factory()->create();

        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-MID-LOCK-001',
            'midtrans_order_id' => 'MID-LOCK-001',
            'customer_name' => 'Buyer Midtrans',
            'customer_email' => 'midtrans@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Midtrans No. 1',
            'payment_method' => 'midtrans',
            'subtotal' => 150000,
            'shipping_cost' => 15000,
            'discount_amount' => 0,
            'total' => 165000,
            'status' => 'pending',
            'payment_status' => 'pending',
        ]);

        $order->payments()->create([
            'provider' => 'midtrans',
            'payment_method' => 'qris',
            'status' => 'pending',
            'gateway_reference' => 'MID-LOCK-001',
            'gross_amount' => 165000,
            'payload' => ['order_id' => 'MID-LOCK-001'],
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $order->id . '/status', [
            'payment_status' => 'paid',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['payment_status']);

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => 'pending',
            'status' => 'pending',
        ]);
    }

    public function test_admin_orders_endpoint_returns_filtered_summary_counts(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        Order::query()->create([
            'order_number' => 'GLS-ADMIN-ORD-001',
            'customer_name' => 'Pending Buyer',
            'customer_email' => 'pending@example.com',
            'shipping_address' => 'Jl. Pending',
            'subtotal' => 100000,
            'shipping_cost' => 10000,
            'discount_amount' => 0,
            'total' => 110000,
            'status' => 'pending',
            'payment_status' => 'pending',
        ]);

        Order::query()->create([
            'order_number' => 'GLS-ADMIN-ORD-002',
            'customer_name' => 'Paid Buyer',
            'customer_email' => 'paid@example.com',
            'shipping_address' => 'Jl. Paid',
            'subtotal' => 150000,
            'shipping_cost' => 10000,
            'discount_amount' => 0,
            'total' => 160000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/orders')
            ->assertOk()
            ->assertJsonPath('summary.total_orders', 2)
            ->assertJsonPath('summary.pending_payment_orders', 1)
            ->assertJsonPath('summary.paid_orders', 1);

        $this->getJson('/api/admin/orders?payment_status=paid')
            ->assertOk()
            ->assertJsonPath('summary.total_orders', 1)
            ->assertJsonPath('summary.pending_payment_orders', 0)
            ->assertJsonPath('summary.paid_orders', 1);
    }

    public function test_profit_report_subtracts_operational_costs_into_net_profit(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        $supplier = Supplier::query()->create([
            'name' => 'Supplier Net Profit',
            'code' => 'SUP-NET',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'name' => 'Produk Net Profit',
            'slug' => 'produk-net-profit',
            'description' => 'Produk untuk test biaya operasional report profit.',
            'stock' => 0,
            'price' => 120000,
            'image' => null,
            'is_active' => true,
            'category_id' => Category::query()->value('id'),
            'brand_id' => Brand::query()->value('id'),
            'primary_supplier_id' => $supplier->id,
        ]);

        Sanctum::actingAs($admin);

        $poResponse = $this->postJson('/api/admin/purchase-orders', [
            'supplier_id' => $supplier->id,
            'status' => 'submitted',
            'items' => [
                [
                    'target_type' => 'product',
                    'product_id' => $product->id,
                    'qty_ordered' => 4,
                    'unit_cost' => 70000,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/admin/purchase-orders/' . $poResponse->json('data.id') . '/receive', [
            'items' => [
                [
                    'id' => $poResponse->json('data.items.0.id'),
                    'qty_received' => 4,
                ],
            ],
        ])->assertOk();

        $buyer = User::factory()->create();
        $order = Order::query()->create([
            'user_id' => $buyer->id,
            'created_by_user_id' => $buyer->id,
            'updated_by_user_id' => $buyer->id,
            'order_number' => 'GLS-NET-001',
            'customer_name' => 'Buyer Net Profit',
            'customer_email' => 'netprofit@example.com',
            'customer_phone' => '08123456789',
            'shipping_address' => 'Jl. Net Profit No. 1',
            'subtotal' => 240000,
            'shipping_cost' => 20000,
            'discount_amount' => 40000,
            'payment_gateway_fee' => 3500,
            'shipping_subsidy_cost' => 5000,
            'packaging_cost' => 2500,
            'other_operational_cost' => 1000,
            'total' => 220000,
            'status' => 'paid',
            'payment_status' => 'paid',
        ]);

        /** @var OrderStockService $stockService */
        $stockService = $this->app->make(OrderStockService::class);
        $stockService->reserveForOrder($order, new Collection([
            [
                'product_id' => $product->id,
                'quantity' => 2,
            ],
        ]));
        $stockService->commitReservation($order->fresh('items'));

        $this->getJson('/api/admin/reports/profit')
            ->assertOk()
            ->assertJsonPath('data.0.label', 'Produk Net Profit')
            ->assertJsonPath('data.0.gross_merchandise_revenue', 240000)
            ->assertJsonPath('data.0.allocated_discount', 40000)
            ->assertJsonPath('data.0.net_merchandise_revenue', 200000)
            ->assertJsonPath('data.0.estimated_cogs_paid', 140000)
            ->assertJsonPath('data.0.estimated_gross_profit_paid', 60000)
            ->assertJsonPath('data.0.allocated_payment_gateway_fee', 3500)
            ->assertJsonPath('data.0.allocated_shipping_subsidy_cost', 5000)
            ->assertJsonPath('data.0.allocated_packaging_cost', 2500)
            ->assertJsonPath('data.0.allocated_other_operational_cost', 1000)
            ->assertJsonPath('data.0.allocated_operational_cost_total', 12000)
            ->assertJsonPath('data.0.estimated_net_profit_paid', 48000)
            ->assertJsonPath('meta.payment_gateway_fee_total', 3500)
            ->assertJsonPath('meta.shipping_subsidy_cost_total', 5000)
            ->assertJsonPath('meta.packaging_cost_total', 2500)
            ->assertJsonPath('meta.other_operational_cost_total', 1000)
            ->assertJsonPath('meta.operational_cost_total', 12000)
            ->assertJsonPath('meta.estimated_gross_profit_paid', 60000)
            ->assertJsonPath('meta.estimated_net_profit_paid', 48000);
    }
}

<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ShippingRate;
use App\Models\User;
use App\Services\CheckoutVoucherService;
use App\Services\MidtransService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CheckoutOrderFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_order_creation_uses_registered_buyer_email_and_forces_pending_states(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $product = Product::query()->firstOrFail();
        $variant = ProductVariant::query()
            ->where('product_id', $product->id)
            ->where('is_active', true)
            ->first();

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->whereHas('method', fn ($query) => $query->where('service_code', 'REG'))
            ->firstOrFail();

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => 'spoofed@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_district' => 'Kebayoran Baru',
            'shipping_subdistrict' => 'Melawai',
            'shipping_postal_code' => '12345',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'shipping_method' => 'MANIPULATED',
            'shipping_service' => 'FREE',
            'shipping_cost' => 0,
            'status' => 'paid',
            'payment_status' => 'paid',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant?->id,
                    'shade_name' => $variant?->shade_name,
                    'quantity' => 1,
                ],
            ],
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.customer_email', 'buyer@example.com')
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.payment_status', 'unpaid');

        $this->assertDatabaseHas('orders', [
            'customer_email' => 'buyer@example.com',
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'payment_method' => 'midtrans',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_district' => 'Kebayoran Baru',
            'shipping_subdistrict' => 'Melawai',
            'shipping_postal_code' => '12345',
        ]);

        $this->assertDatabaseHas('payments', [
            'provider' => 'midtrans',
            'status' => 'pending',
        ]);
    }

    public function test_order_creation_rejects_shipping_rate_that_does_not_match_destination_city(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $product = Product::query()->firstOrFail();

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->firstOrFail();

        $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Melati No. 2',
            'shipping_city' => 'Surabaya',
            'shipping_district' => 'Wonokromo',
            'shipping_subdistrict' => 'Darmo',
            'shipping_postal_code' => '60111',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 1,
                ],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Opsi pengiriman tidak cocok dengan kota tujuan yang dipilih.');
    }

    public function test_order_creation_rejects_shipping_option_that_is_not_valid_for_package_metrics(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update([
            'weight_grams' => 5000,
            'length_cm' => 32,
            'width_cm' => 22,
            'height_cm' => 18,
        ]);

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->whereHas('method', fn ($query) => $query->where('code', 'GOSEND')->where('service_code', 'INST'))
            ->firstOrFail();

        $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_city' => 'Bekasi',
            'shipping_district' => 'Bekasi Selatan',
            'shipping_subdistrict' => 'Kayuringin Jaya',
            'shipping_postal_code' => '17144',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 2,
                ],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('shipping_rate_id');
    }

    public function test_apply_voucher_returns_discount_preview_and_order_uses_same_discount(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $product = Product::query()->firstOrFail();
        $product->update(['price' => 100000]);
        $variant = ProductVariant::query()
            ->where('product_id', $product->id)
            ->where('is_active', true)
            ->first();

        if ($variant) {
            $variant->update(['price' => 100000]);
        }

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->whereHas('method', fn ($query) => $query->where('service_code', 'REG'))
            ->firstOrFail();

        $this->postJson('/api/orders/apply-voucher', [
            'promo_code' => 'GLOSSY10',
            'subtotal' => 100000,
        ])
            ->assertOk()
            ->assertJsonPath('data.code', 'GLOSSY10')
            ->assertJsonPath('data.persentase', 10)
            ->assertJsonPath('data.minimum_subtotal', 100000)
            ->assertJsonPath('data.diskon', 10000);

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_city' => 'Jakarta Selatan',
            'shipping_district' => 'Kebayoran Baru',
            'shipping_subdistrict' => 'Melawai',
            'shipping_postal_code' => '12345',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'promo_code' => 'GLOSSY10',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant?->id,
                    'shade_name' => $variant?->shade_name,
                    'quantity' => 1,
                ],
            ],
        ]);

        $expectedDiscount = app(CheckoutVoucherService::class)->discountFor('GLOSSY10', 100000);

        $response
            ->assertCreated()
            ->assertJsonPath('data.discount_amount', number_format($expectedDiscount, 2, '.', ''))
            ->assertJsonPath('data.total', number_format(100000 - $expectedDiscount, 2, '.', ''));
    }

    public function test_glossy10_voucher_rejects_subtotal_below_its_minimum_threshold(): void
    {
        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/orders/apply-voucher', [
            'promo_code' => 'GLOSSY10',
            'subtotal' => 90000,
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Voucher ini berlaku untuk minimum belanja Rp 100.000.');
    }

    public function test_order_with_variant_reserves_variant_stock_and_uses_variant_price(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->whereNotNull('price')
            ->where('stock', '>=', 3)
            ->firstOrFail();

        $variant->update([
            'price' => 123000,
            'stock' => 5,
        ]);

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->whereHas('method', fn ($query) => $query->where('service_code', 'REG'))
            ->firstOrFail();

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_city' => 'Bekasi',
            'shipping_district' => 'Bekasi Selatan',
            'shipping_subdistrict' => 'Kayuringin Jaya',
            'shipping_postal_code' => '17144',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 2,
                ],
            ],
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('data.subtotal', '246000.00');

        $this->assertDatabaseHas('order_items', [
            'product_id' => $variant->product_id,
            'product_variant_id' => $variant->id,
            'shade_name' => $variant->shade_name,
            'price' => 123000,
            'quantity' => 2,
            'reserved_quantity' => 2,
            'stock_status' => 'reserved',
        ]);

        $this->assertSame(3, $variant->fresh()->stock);
    }

    public function test_order_for_product_with_variants_requires_variant_selection(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->firstOrFail();

        $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_city' => 'Bekasi',
            'shipping_district' => 'Bekasi Selatan',
            'shipping_subdistrict' => 'Kayuringin Jaya',
            'shipping_postal_code' => '17144',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'quantity' => 1,
                ],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('items');
    }

    public function test_failed_midtrans_notification_releases_reserved_variant_stock(): void
    {
        Mail::fake();
        config(['midtrans.server_key' => 'test-server-key']);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->where('stock', '>=', 2)
            ->firstOrFail();

        $variant->update(['stock' => 4]);

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->firstOrFail();

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_city' => 'Bekasi',
            'shipping_district' => 'Bekasi Selatan',
            'shipping_subdistrict' => 'Kayuringin Jaya',
            'shipping_postal_code' => '17144',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 2,
                ],
            ],
        ])->assertCreated();

        $orderId = $response->json('data.id');
        $order = \App\Models\Order::query()->findOrFail($orderId);
        $order->forceFill(['midtrans_order_id' => 'MID-FAIL-ORDER-001'])->save();

        $grossAmount = number_format((float) $order->total, 2, '.', '');
        $statusCode = '200';

        app(MidtransService::class)->handleNotification([
            'order_id' => 'MID-FAIL-ORDER-001',
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash('sha512', 'MID-FAIL-ORDER-001' . $statusCode . $grossAmount . 'test-server-key'),
            'transaction_status' => 'expire',
            'transaction_id' => 'TRX-FAILED-001',
            'payment_type' => 'bank_transfer',
        ]);

        $this->assertSame(4, $variant->fresh()->stock);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'product_variant_id' => $variant->id,
            'stock_status' => 'released',
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => 'failed',
            'status' => 'failed',
        ]);
    }

    public function test_paid_midtrans_notification_commits_reserved_variant_stock(): void
    {
        Mail::fake();
        config(['midtrans.server_key' => 'test-server-key']);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->where('stock', '>=', 2)
            ->firstOrFail();

        $variant->update(['stock' => 4]);

        $shippingRate = ShippingRate::query()
            ->whereHas('zone', fn ($query) => $query->where('code', 'JABODETABEK'))
            ->firstOrFail();

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_city' => 'Bekasi',
            'shipping_district' => 'Bekasi Selatan',
            'shipping_subdistrict' => 'Kayuringin Jaya',
            'shipping_postal_code' => '17144',
            'payment_method' => 'midtrans',
            'shipping_rate_id' => $shippingRate->id,
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 2,
                ],
            ],
        ])->assertCreated();

        $orderId = $response->json('data.id');
        $order = \App\Models\Order::query()->findOrFail($orderId);
        $order->forceFill(['midtrans_order_id' => 'MID-PAID-ORDER-001'])->save();

        $grossAmount = number_format((float) $order->total, 2, '.', '');
        $statusCode = '200';

        app(MidtransService::class)->handleNotification([
            'order_id' => 'MID-PAID-ORDER-001',
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash('sha512', 'MID-PAID-ORDER-001' . $statusCode . $grossAmount . 'test-server-key'),
            'transaction_status' => 'settlement',
            'transaction_id' => 'TRX-PAID-001',
            'payment_type' => 'bank_transfer',
            'settlement_time' => now()->toDateTimeString(),
        ]);

        $this->assertSame(2, $variant->fresh()->stock);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'product_variant_id' => $variant->id,
            'stock_status' => 'committed',
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => 'paid',
            'status' => 'paid',
        ]);
    }
}

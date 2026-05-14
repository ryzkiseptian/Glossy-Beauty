<?php

namespace Tests\Feature;

use App\Mail\OrderPaidMail;
use App\Mail\OrderPlacedMail;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use App\Services\CheckoutVoucherService;
use App\Services\MidtransService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CheckoutOrderFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'rajaongkir.api_key' => 'test-rajaongkir-key',
            'rajaongkir.origin_subdistrict_id' => 501,
            'rajaongkir.origin_label' => 'Gudang Glossy Bekasi',
            'rajaongkir.couriers' => ['jne'],
        ]);
    }

    private function shippingPayload(array $overrides = []): array
    {
        return array_merge([
            'shipping_address' => 'Jl. Mawar No. 1',
            'shipping_province' => 'DKI Jakarta',
            'shipping_province_id' => 31,
            'shipping_city' => 'Jakarta Selatan',
            'shipping_city_id' => 3174,
            'shipping_district' => 'Kebayoran Baru',
            'shipping_district_id' => 3174010,
            'shipping_subdistrict' => 'Melawai',
            'shipping_subdistrict_id' => 3174010001,
            'shipping_postal_code' => '12160',
            'shipping_rate_id' => 'jne:reg',
        ], $overrides);
    }

    private function fakeRajaOngkirQuote(array $options = []): void
    {
        $services = $options !== [] ? $options : [[
            'name' => 'JNE',
            'code' => 'jne',
            'service' => 'REG',
            'description' => 'Layanan Reguler',
            'cost' => 15000,
            'etd' => '2-3',
        ]];

        Http::fake([
            'https://rajaongkir.komerce.id/api/v1/calculate/domestic-cost' => Http::response([
                'data' => $services,
            ], 200),
        ]);
    }

    public function test_order_creation_uses_registered_buyer_email_and_forces_pending_states(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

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

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => 'spoofed@example.com',
            'customer_phone' => '081234567890',
            ...$this->shippingPayload(),
            'payment_method' => 'midtrans',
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
            'shipping_postal_code' => '12160',
        ]);

        $this->assertDatabaseHas('payments', [
            'provider' => 'midtrans',
            'status' => 'pending',
        ]);

        Mail::assertQueued(OrderPlacedMail::class, function (OrderPlacedMail $mail) use ($user) {
            return $mail->hasTo($user->email)
                && $mail->order->customer_email === $user->email;
        });
    }

    public function test_order_creation_rejects_shipping_option_that_is_no_longer_returned_by_rajaongkir(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote([
            [
                'name' => 'JNE',
                'code' => 'jne',
                'service' => 'YES',
                'description' => 'Yakin Esok Sampai',
                'cost' => 25000,
                'etd' => '1-2',
            ],
        ]);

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

        $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_address' => 'Jl. Melati No. 2',
                'shipping_rate_id' => 'jne:reg',
            ]),
            'payment_method' => 'bank_transfer',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant?->id,
                    'shade_name' => $variant?->shade_name,
                    'quantity' => 1,
                ],
            ],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('shipping_rate_id');
    }

    public function test_order_creation_rejects_shipping_option_that_is_not_valid_for_package_metrics(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote([
            [
                'name' => 'JNE',
                'code' => 'jne',
                'service' => 'REG',
                'description' => 'Layanan Reguler',
                'cost' => 18000,
                'etd' => '2-3',
            ],
        ]);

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

        $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
                'shipping_rate_id' => 'jne:inst',
            ]),
            'payment_method' => 'bank_transfer',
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
        $this->fakeRajaOngkirQuote();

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
            ...$this->shippingPayload(),
            'payment_method' => 'bank_transfer',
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
            ->assertJsonPath('data.total', number_format(100000 + 15000 - $expectedDiscount, 2, '.', ''));
    }

    public function test_voucher_discount_is_rounded_to_whole_rupiah_so_midtrans_payment_can_be_created(): void
    {
        Mail::fake();
        Http::fake([
            'https://rajaongkir.komerce.id/api/v1/calculate/domestic-cost' => Http::response([
                'data' => [[
                    'name' => 'JNE',
                    'code' => 'jne',
                    'service' => 'REG',
                    'description' => 'Layanan Reguler',
                    'cost' => 15000,
                    'etd' => '2-3',
                ]],
            ], 200),
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-voucher-rounded',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/test-token',
            ], 201),
        ]);
        config(['midtrans.server_key' => 'test-server-key']);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $product = Product::query()->firstOrFail();
        $product->update(['price' => 100001]);
        $variant = ProductVariant::query()
            ->where('product_id', $product->id)
            ->where('is_active', true)
            ->first();

        if ($variant) {
            $variant->update(['price' => 100001]);
        }

        $orderResponse = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload(),
            'payment_method' => 'bank_transfer',
            'promo_code' => 'GLOSSY5',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant?->id,
                    'shade_name' => $variant?->shade_name,
                    'quantity' => 1,
                ],
            ],
        ]);

        $orderResponse
            ->assertCreated()
            ->assertJsonPath('data.discount_amount', '5000.00')
            ->assertJsonPath('data.total', '110001.00');

        $orderNumber = (string) $orderResponse->json('data.order_number');

        $this->postJson('/api/payment/create', [
            'order_id' => $orderNumber,
        ])
            ->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-voucher-rounded')
            ->assertJsonPath('data.local_order.total', '110001.00');
    }

    public function test_midtrans_payment_create_overrides_notification_url_when_configured(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-notification-override',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/notification-override',
            ], 201),
        ]);

        config([
            'midtrans.server_key' => 'test-server-key',
            'midtrans.notification_url' => 'https://glossy.test/api/payment/notification',
        ]);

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

        $orderResponse = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload(),
            'payment_method' => 'bank_transfer',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant?->id,
                    'shade_name' => $variant?->shade_name,
                    'quantity' => 1,
                ],
            ],
        ])->assertCreated();

        $this->postJson('/api/payment/create', [
            'order_id' => (string) $orderResponse->json('data.order_number'),
        ])
            ->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-notification-override');

        Http::assertSent(function (Request $request) {
            return $request->url() === 'https://app.sandbox.midtrans.com/snap/v1/transactions'
                && (($request->header('X-Override-Notification')[0] ?? null) === 'https://glossy.test/api/payment/notification');
        });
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
            ->assertJsonPath('message', 'Voucher GLOSSY10 berlaku mulai subtotal produk Rp 100.000. Tambah Rp 10.000 lagi untuk menggunakannya.');
    }

    public function test_glossy5_voucher_rejects_subtotal_below_its_minimum_threshold(): void
    {
        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/orders/apply-voucher', [
            'promo_code' => 'GLOSSY5',
            'subtotal' => 40000,
        ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Voucher GLOSSY5 berlaku mulai subtotal produk Rp 50.000. Tambah Rp 10.000 lagi untuk menggunakannya.');
    }

    public function test_order_with_variant_reserves_variant_stock_and_uses_variant_price(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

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

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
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
        $this->fakeRajaOngkirQuote();

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($user);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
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
        $this->fakeRajaOngkirQuote();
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

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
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

    public function test_retrying_failed_midtrans_payment_creates_a_fresh_midtrans_session_and_re_reserves_stock(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();
        config(['midtrans.server_key' => 'test-server-key']);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-retry-001',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/retry-token',
            ], 201),
        ]);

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

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 2,
                ],
            ],
        ])->assertCreated();

        $order = Order::query()->findOrFail($response->json('data.id'));
        $order->forceFill(['midtrans_order_id' => 'MID-FAIL-RETRY-001'])->save();

        $grossAmount = number_format((float) $order->total, 2, '.', '');
        $statusCode = '200';

        app(MidtransService::class)->handleNotification([
            'order_id' => 'MID-FAIL-RETRY-001',
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash('sha512', 'MID-FAIL-RETRY-001' . $statusCode . $grossAmount . 'test-server-key'),
            'transaction_status' => 'expire',
            'transaction_id' => 'TRX-FAILED-RETRY-001',
            'payment_type' => 'bank_transfer',
        ]);

        $this->assertSame(4, $variant->fresh()->stock);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'product_variant_id' => $variant->id,
            'stock_status' => 'released',
        ]);

        $retryResponse = $this->postJson('/api/payment/create', [
            'order_id' => $order->order_number,
        ]);

        $retryResponse
            ->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-retry-001')
            ->assertJsonPath('data.local_order.payment_status', 'pending')
            ->assertJsonPath('data.local_order.status', 'pending');

        $order->refresh();

        $this->assertNotSame('MID-FAIL-RETRY-001', $order->midtrans_order_id);
        $this->assertSame(2, $variant->fresh()->stock);
        $this->assertSame(2, $order->payments()->where('provider', 'midtrans')->count());
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'status' => 'failed',
            'gateway_reference' => 'MID-FAIL-RETRY-001',
        ]);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'status' => 'pending',
            'gateway_reference' => $order->midtrans_order_id,
            'snap_token' => 'snap-token-retry-001',
        ]);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'product_variant_id' => $variant->id,
            'stock_status' => 'reserved',
        ]);

        app(MidtransService::class)->handleNotification([
            'order_id' => $order->midtrans_order_id,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash('sha512', $order->midtrans_order_id . $statusCode . $grossAmount . 'test-server-key'),
            'transaction_status' => 'settlement',
            'transaction_id' => 'TRX-PAID-RETRY-001',
            'payment_type' => 'bank_transfer',
            'settlement_time' => now()->toDateTimeString(),
        ]);

        $this->assertSame(2, $variant->fresh()->stock);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => 'paid',
            'status' => 'paid',
        ]);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'product_variant_id' => $variant->id,
            'stock_status' => 'committed',
        ]);
    }

    public function test_retrying_failed_midtrans_payment_is_blocked_when_stock_is_no_longer_available(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();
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

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 2,
                ],
            ],
        ])->assertCreated();

        $order = Order::query()->findOrFail($response->json('data.id'));
        $order->forceFill(['midtrans_order_id' => 'MID-FAIL-STOCK-001'])->save();

        $grossAmount = number_format((float) $order->total, 2, '.', '');
        $statusCode = '200';

        app(MidtransService::class)->handleNotification([
            'order_id' => 'MID-FAIL-STOCK-001',
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash('sha512', 'MID-FAIL-STOCK-001' . $statusCode . $grossAmount . 'test-server-key'),
            'transaction_status' => 'expire',
            'transaction_id' => 'TRX-FAILED-STOCK-001',
            'payment_type' => 'bank_transfer',
        ]);

        $variant->refresh();
        $variant->update(['stock' => 1]);

        $this->postJson('/api/payment/create', [
            'order_id' => $order->order_number,
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('order_id');

        $this->assertSame('failed', $order->fresh()->payment_status);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'product_variant_id' => $variant->id,
            'stock_status' => 'released',
        ]);
    }

    public function test_pending_midtrans_session_that_has_already_expired_is_not_reused(): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        Http::fake([
            'https://app.sandbox.midtrans.com/v2/*/status' => Http::response([
                'order_id' => 'MID-PENDING-EXPIRED-001',
                'status_code' => '200',
                'gross_amount' => '100000.00',
                'transaction_status' => 'expire',
                'transaction_id' => 'TRX-PENDING-EXPIRED-001',
                'payment_type' => 'bank_transfer',
                'transaction_time' => now()->subHour()->toDateTimeString(),
            ], 200),
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-fresh-after-expired',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/fresh-after-expired',
            ], 201),
        ]);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        $order = Order::query()->create([
            'user_id' => $user->id,
            'order_number' => 'ORD-PENDING-EXPIRED-001',
            'midtrans_order_id' => 'MID-PENDING-EXPIRED-001',
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'bank_transfer',
            'status' => 'pending',
            'gateway_reference' => 'MID-PENDING-EXPIRED-001',
            'snap_token' => 'snap-token-old-expired',
            'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/old-expired',
            'gross_amount' => 100000,
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/payment/create', [
            'order_id' => $order->order_number,
        ])
            ->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-fresh-after-expired')
            ->assertJsonPath('data.local_order.payment_status', 'pending')
            ->assertJsonPath('data.local_order.status', 'pending');

        $order->refresh();

        $this->assertNotSame('MID-PENDING-EXPIRED-001', $order->midtrans_order_id);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'status' => 'failed',
            'gateway_reference' => 'MID-PENDING-EXPIRED-001',
        ]);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'status' => 'pending',
            'gateway_reference' => $order->midtrans_order_id,
            'snap_token' => 'snap-token-fresh-after-expired',
        ]);
    }

    public function test_pending_midtrans_session_that_returns_not_found_is_not_reused(): void
    {
        Mail::fake();
        config(['midtrans.server_key' => 'test-server-key']);

        Http::fake([
            'https://app.sandbox.midtrans.com/v2/*/status' => Http::response([
                'status_code' => '404',
                'status_message' => 'Transaction doesn\'t exist.',
            ], 404),
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-fresh-after-not-found',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/fresh-after-not-found',
            ], 201),
        ]);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        $order = Order::query()->create([
            'user_id' => $user->id,
            'order_number' => 'ORD-PENDING-NOTFOUND-001',
            'midtrans_order_id' => 'MID-PENDING-NOTFOUND-001',
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'bank_transfer',
            'status' => 'pending',
            'gateway_reference' => 'MID-PENDING-NOTFOUND-001',
            'snap_token' => 'snap-token-old-not-found',
            'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/old-not-found',
            'gross_amount' => 100000,
        ]);

        Sanctum::actingAs($user);

        $this->postJson('/api/payment/create', [
            'order_id' => $order->order_number,
        ])
            ->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-fresh-after-not-found')
            ->assertJsonPath('data.local_order.payment_status', 'pending')
            ->assertJsonPath('data.local_order.status', 'pending');

        $order->refresh();

        $this->assertNotSame('MID-PENDING-NOTFOUND-001', $order->midtrans_order_id);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'status' => 'pending',
            'gateway_reference' => $order->midtrans_order_id,
            'snap_token' => 'snap-token-fresh-after-not-found',
        ]);
    }

    public function test_cancelled_order_cannot_restart_midtrans_payment(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

        $buyer = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($buyer);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $buyer->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 1,
                ],
            ],
        ])->assertCreated();

        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $response->json('data.id') . '/status', [
            'status' => 'cancelled',
        ])->assertOk();

        Sanctum::actingAs($buyer);

        $this->postJson('/api/payment/create', [
            'order_id' => $response->json('data.order_number'),
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('order_id');
    }

    public function test_paid_midtrans_notification_commits_reserved_variant_stock(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();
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

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'midtrans',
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

        $this->postJson('/api/payment/notification', [
            'order_id' => 'MID-PAID-ORDER-001',
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash('sha512', 'MID-PAID-ORDER-001' . $statusCode . $grossAmount . 'test-server-key'),
            'transaction_status' => 'settlement',
            'transaction_id' => 'TRX-PAID-001',
            'payment_type' => 'bank_transfer',
            'settlement_time' => now()->toDateTimeString(),
        ])->assertOk();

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

        Mail::assertQueued(OrderPaidMail::class, function (OrderPaidMail $mail) use ($order) {
            return $mail->hasTo($order->customer_email)
                && (int) $mail->order->id === (int) $order->id;
        });
    }

    public function test_admin_cannot_move_unpaid_order_into_processing_flow(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

        $buyer = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($buyer);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update(['stock' => 4]);

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $buyer->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'midtrans',
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 2,
                ],
            ],
        ])->assertCreated();

        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $response->json('data.id') . '/status', [
            'status' => 'processing',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('status');
    }

    public function test_admin_marking_payment_paid_auto_moves_order_to_paid_and_commits_stock(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

        $buyer = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($buyer);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update(['stock' => 4]);

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $buyer->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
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
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $orderId . '/status', [
            'payment_status' => 'paid',
        ])
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.status', 'paid');

        $this->assertDatabaseHas('order_items', [
            'order_id' => $orderId,
            'stock_status' => 'committed',
        ]);
    }

    public function test_admin_can_cancel_unpaid_order_and_release_reserved_stock(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

        $buyer = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($buyer);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update(['stock' => 4]);

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $buyer->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'midtrans',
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
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $orderId . '/status', [
            'status' => 'cancelled',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled')
            ->assertJsonPath('data.payment_status', 'unpaid');

        $this->assertSame(4, $variant->fresh()->stock);
        $this->assertDatabaseHas('order_items', [
            'order_id' => $orderId,
            'stock_status' => 'released',
        ]);
    }

    public function test_admin_can_mark_order_shipped_with_receipt_number_and_tracking_url(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

        $buyer = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($buyer);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $buyer->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 1,
                ],
            ],
        ])->assertCreated();

        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $response->json('data.id') . '/status', [
            'status' => 'shipped',
            'payment_status' => 'paid',
            'shipping_receipt_number' => 'JNE1234567890',
            'shipping_tracking_url' => 'https://example.com/tracking/JNE1234567890',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'shipped')
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.shipping_receipt_number', 'JNE1234567890')
            ->assertJsonPath('data.shipping_tracking_url', 'https://example.com/tracking/JNE1234567890');

        $this->assertDatabaseHas('orders', [
            'id' => $response->json('data.id'),
            'status' => 'shipped',
            'payment_status' => 'paid',
            'shipping_receipt_number' => 'JNE1234567890',
            'shipping_tracking_url' => 'https://example.com/tracking/JNE1234567890',
        ]);

        $this->assertNotNull(Order::query()->findOrFail($response->json('data.id'))->shipped_at);
    }

    public function test_admin_cannot_mark_order_shipped_without_receipt_number(): void
    {
        Mail::fake();
        $this->fakeRajaOngkirQuote();

        $buyer = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        Sanctum::actingAs($buyer);

        $variant = ProductVariant::query()
            ->with('product')
            ->where('is_active', true)
            ->firstOrFail();

        $response = $this->postJson('/api/orders', [
            'customer_name' => 'Buyer Test',
            'customer_email' => $buyer->email,
            'customer_phone' => '081234567890',
            ...$this->shippingPayload([
                'shipping_province' => 'Jawa Barat',
                'shipping_province_id' => 32,
                'shipping_city' => 'Kota Bekasi',
                'shipping_city_id' => 3275,
                'shipping_district' => 'Bekasi Selatan',
                'shipping_district_id' => 3275030,
                'shipping_subdistrict' => 'Kayuringin Jaya',
                'shipping_subdistrict_id' => 3275030001,
                'shipping_postal_code' => '17144',
            ]),
            'payment_method' => 'bank_transfer',
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'shade_name' => $variant->shade_name,
                    'quantity' => 1,
                ],
            ],
        ])->assertCreated();

        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson('/api/orders/' . $response->json('data.id') . '/status', [
            'status' => 'shipped',
            'payment_status' => 'paid',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('shipping_receipt_number');
    }

    public function test_midtrans_status_sync_uses_cached_snapshot_until_forced_refresh(): void
    {
        Mail::fake();
        config(['midtrans.server_key' => 'test-server-key']);

        Http::fake([
            'https://app.sandbox.midtrans.com/v2/*/status' => Http::sequence()
                ->push([
                    'order_id' => 'MID-SYNC-ORDER-001',
                    'status_code' => '200',
                    'gross_amount' => '100000.00',
                    'transaction_status' => 'pending',
                    'transaction_id' => 'TRX-PENDING-001',
                    'payment_type' => 'bank_transfer',
                ], 200)
                ->push([
                    'order_id' => 'MID-SYNC-ORDER-001',
                    'status_code' => '200',
                    'gross_amount' => '100000.00',
                    'transaction_status' => 'settlement',
                    'transaction_id' => 'TRX-PAID-001',
                    'payment_type' => 'bank_transfer',
                    'settlement_time' => now()->toDateTimeString(),
                ], 200),
        ]);

        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin@example.com',
        ]);

        $order = Order::query()->create([
            'order_number' => 'ORD-SYNC-001',
            'midtrans_order_id' => 'MID-SYNC-ORDER-001',
            'customer_name' => 'Buyer Test',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'bank_transfer',
            'status' => 'pending',
            'gateway_reference' => 'MID-SYNC-ORDER-001',
            'gross_amount' => 100000,
        ]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/payment/status/MID-SYNC-ORDER-001')
            ->assertOk()
            ->assertJsonPath('data.order.payment_status', 'pending');

        $this->getJson('/api/payment/status/MID-SYNC-ORDER-001')
            ->assertOk()
            ->assertJsonPath('data.order.payment_status', 'pending');

        $this->getJson('/api/payment/status/MID-SYNC-ORDER-001?force=1')
            ->assertOk()
            ->assertJsonPath('data.order.payment_status', 'paid')
            ->assertJsonPath('data.order.status', 'paid');

        Http::assertSentCount(2);

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => 'paid',
            'status' => 'paid',
        ]);

        Mail::assertQueued(OrderPaidMail::class, function (OrderPaidMail $mail) use ($order) {
            return $mail->hasTo($order->customer_email)
                && (int) $mail->order->id === (int) $order->id;
        });
    }

    public function test_midtrans_status_returns_clear_message_when_remote_session_is_missing(): void
    {
        Mail::fake();
        config(['midtrans.server_key' => 'test-server-key']);

        Http::fake([
            'https://app.sandbox.midtrans.com/v2/*/status' => Http::response([
                'status_code' => '404',
                'status_message' => 'Transaction doesn\'t exist.',
            ], 404),
        ]);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        $order = Order::query()->create([
            'user_id' => $user->id,
            'order_number' => 'ORD-STATUS-404-001',
            'midtrans_order_id' => 'MID-STATUS-404-001',
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'midtrans',
            'status' => 'pending',
            'gateway_reference' => 'MID-STATUS-404-001',
            'gross_amount' => 100000,
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/payment/status/MID-STATUS-404-001?force=1')
            ->assertOk()
            ->assertJsonPath('message', 'Sesi pembayaran sebelumnya sudah tidak tersedia. Buka ulang halaman pembayaran untuk membuat sesi Midtrans yang baru.')
            ->assertJsonPath('data.can_reopen_payment', true)
            ->assertJsonPath('data.order.order_number', 'ORD-STATUS-404-001');
    }

    public function test_midtrans_status_can_settle_order_from_older_payment_attempt_reference(): void
    {
        Mail::fake();
        config(['midtrans.server_key' => 'test-server-key']);

        Http::fake([
            'https://app.sandbox.midtrans.com/v2/*/status' => Http::response([
                'order_id' => 'MID-OLD-ATTEMPT-001',
                'status_code' => '200',
                'gross_amount' => '100000.00',
                'transaction_status' => 'settlement',
                'transaction_id' => 'TRX-OLD-PAID-001',
                'payment_type' => 'gopay',
                'settlement_time' => now()->toDateTimeString(),
            ], 200),
        ]);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        $order = Order::query()->create([
            'user_id' => $user->id,
            'order_number' => 'ORD-OLD-ATTEMPT-001',
            'midtrans_order_id' => 'MID-CURRENT-PENDING-001',
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'midtrans',
            'status' => 'pending',
            'gateway_reference' => 'MID-OLD-ATTEMPT-001',
            'gross_amount' => 100000,
            'snap_token' => 'snap-old-attempt',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'midtrans',
            'status' => 'pending',
            'gateway_reference' => 'MID-CURRENT-PENDING-001',
            'gross_amount' => 100000,
            'snap_token' => 'snap-current-attempt',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/payment/status/MID-OLD-ATTEMPT-001?force=1')
            ->assertOk()
            ->assertJsonPath('data.order.payment_status', 'paid')
            ->assertJsonPath('data.order.status', 'paid');

        $order->refresh();

        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('paid', $order->status);
        $this->assertSame('MID-OLD-ATTEMPT-001', $order->midtrans_order_id);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'gateway_reference' => 'MID-OLD-ATTEMPT-001',
            'status' => 'paid',
        ]);

        Mail::assertQueued(OrderPaidMail::class, function (OrderPaidMail $mail) use ($order) {
            return $mail->hasTo($order->customer_email)
                && (int) $mail->order->id === (int) $order->id;
        });
    }

    public function test_midtrans_status_on_current_attempt_can_find_paid_older_attempt_for_same_order(): void
    {
        Mail::fake();
        config(['midtrans.server_key' => 'test-server-key']);

        Http::fake([
            'https://app.sandbox.midtrans.com/v2/*/status' => function (\Illuminate\Http\Client\Request $request) {
                if (str_contains($request->url(), '/MID-CURRENT-PENDING-404/status')) {
                    return Http::response(['status_message' => 'Payment not found'], 404);
                }

                if (str_contains($request->url(), '/MID-OLDER-PAID-002/status')) {
                    return Http::response([
                        'order_id' => 'MID-OLDER-PAID-002',
                        'status_code' => '200',
                        'gross_amount' => '100000.00',
                        'transaction_status' => 'settlement',
                        'transaction_id' => 'TRX-OLDER-PAID-002',
                        'payment_type' => 'qris',
                        'settlement_time' => now()->toDateTimeString(),
                    ], 200);
                }

                return Http::response(['status_message' => 'Payment not found'], 404);
            },
        ]);

        $user = User::factory()->create([
            'email' => 'buyer@example.com',
            'role' => 'user',
        ]);

        $order = Order::query()->create([
            'user_id' => $user->id,
            'order_number' => 'ORD-CURRENT-CHECK-001',
            'midtrans_order_id' => 'MID-CURRENT-PENDING-404',
            'customer_name' => 'Buyer Test',
            'customer_email' => $user->email,
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'midtrans',
            'status' => 'pending',
            'gateway_reference' => 'MID-OLDER-PAID-002',
            'gross_amount' => 100000,
            'snap_token' => 'snap-old-paid',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'midtrans',
            'status' => 'pending',
            'gateway_reference' => 'MID-CURRENT-PENDING-404',
            'gross_amount' => 100000,
            'snap_token' => 'snap-current-pending',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/payment/status/MID-CURRENT-PENDING-404?force=1')
            ->assertOk()
            ->assertJsonPath('data.order.payment_status', 'paid')
            ->assertJsonPath('data.order.status', 'paid')
            ->assertJsonPath('data.order.midtrans_order_id', 'MID-OLDER-PAID-002');

        $order->refresh();

        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('paid', $order->status);
        $this->assertSame('MID-OLDER-PAID-002', $order->midtrans_order_id);

        Mail::assertQueued(OrderPaidMail::class, function (OrderPaidMail $mail) use ($order) {
            return $mail->hasTo($order->customer_email)
                && (int) $mail->order->id === (int) $order->id;
        });
    }

    public function test_late_pending_midtrans_notification_does_not_regress_paid_order_state(): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        $order = Order::query()->create([
            'order_number' => 'ORD-LATE-001',
            'midtrans_order_id' => 'MID-LATE-ORDER-001',
            'customer_name' => 'Buyer Test',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'processing',
            'payment_status' => 'paid',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'bank_transfer',
            'status' => 'paid',
            'gateway_reference' => 'TRX-PAID-001',
            'gross_amount' => 100000,
            'paid_at' => now(),
        ]);

        app(MidtransService::class)->handleNotification([
            'order_id' => 'MID-LATE-ORDER-001',
            'status_code' => '200',
            'gross_amount' => '100000.00',
            'signature_key' => hash('sha512', 'MID-LATE-ORDER-001' . '200' . '100000.00' . 'test-server-key'),
            'transaction_status' => 'pending',
            'transaction_id' => 'TRX-LATE-PENDING-001',
            'payment_type' => 'bank_transfer',
        ]);

        $order->refresh();

        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('processing', $order->status);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'status' => 'paid',
        ]);
    }

    public function test_refund_midtrans_notification_marks_order_as_refunded_without_falling_back_to_pending(): void
    {
        config(['midtrans.server_key' => 'test-server-key']);

        $order = Order::query()->create([
            'order_number' => 'ORD-REFUND-001',
            'midtrans_order_id' => 'MID-REFUND-ORDER-001',
            'customer_name' => 'Buyer Test',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '081234567890',
            'shipping_address' => 'Jl. Mawar No. 1',
            'subtotal' => 100000,
            'shipping_cost' => 0,
            'discount_amount' => 0,
            'total' => 100000,
            'status' => 'delivered',
            'payment_status' => 'paid',
            'payment_method' => 'midtrans',
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'midtrans',
            'payment_method' => 'bank_transfer',
            'status' => 'paid',
            'gateway_reference' => 'TRX-PAID-REFUND-001',
            'gross_amount' => 100000,
            'paid_at' => now(),
        ]);

        app(MidtransService::class)->handleNotification([
            'order_id' => 'MID-REFUND-ORDER-001',
            'status_code' => '200',
            'gross_amount' => '100000.00',
            'signature_key' => hash('sha512', 'MID-REFUND-ORDER-001' . '200' . '100000.00' . 'test-server-key'),
            'transaction_status' => 'refund',
            'transaction_id' => 'TRX-REFUND-001',
            'payment_type' => 'bank_transfer',
        ]);

        $order->refresh();

        $this->assertSame('refunded', $order->payment_status);
        $this->assertSame('delivered', $order->status);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'status' => 'refunded',
        ]);
    }
}

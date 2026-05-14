<?php

namespace Tests\Feature;

use App\Models\ProductVariant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ShippingQuoteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'rajaongkir.api_key' => 'test-rajaongkir-key',
            'rajaongkir.origin_subdistrict_id' => 501,
            'rajaongkir.origin_label' => 'Gudang Glossy Bekasi',
            'rajaongkir.couriers' => ['jne', 'jnt'],
        ]);
    }

    public function test_shipping_locations_proxy_rajaongkir_hierarchy_endpoints(): void
    {
        Http::fake([
            'https://rajaongkir.komerce.id/api/v1/destination/province' => Http::response([
                'data' => [
                    ['id' => 12, 'name' => 'Jawa Barat'],
                ],
            ], 200),
            'https://rajaongkir.komerce.id/api/v1/destination/city/12' => Http::response([
                'data' => [
                    ['id' => 1201, 'name' => 'Kota Bekasi'],
                ],
            ], 200),
            'https://rajaongkir.komerce.id/api/v1/destination/district/1201' => Http::response([
                'data' => [
                    ['id' => 120101, 'name' => 'Bekasi Selatan'],
                ],
            ], 200),
            'https://rajaongkir.komerce.id/api/v1/destination/sub-district/120101' => Http::response([
                'data' => [
                    ['id' => 12010101, 'name' => 'Kayuringin Jaya', 'zip_code' => '17144'],
                ],
            ], 200),
        ]);

        $this->getJson('/api/shipping/locations/provinces')
            ->assertOk()
            ->assertJsonPath('data.0.id', 12)
            ->assertJsonPath('data.0.name', 'Jawa Barat');

        $this->getJson('/api/shipping/locations/cities/12')
            ->assertOk()
            ->assertJsonPath('data.0.id', 1201)
            ->assertJsonPath('data.0.name', 'Kota Bekasi');

        $this->getJson('/api/shipping/locations/districts/1201')
            ->assertOk()
            ->assertJsonPath('data.0.id', 120101)
            ->assertJsonPath('data.0.name', 'Bekasi Selatan');

        $this->getJson('/api/shipping/locations/subdistricts/120101')
            ->assertOk()
            ->assertJsonPath('data.0.id', 12010101)
            ->assertJsonPath('data.0.name', 'Kayuringin Jaya')
            ->assertJsonPath('data.0.postal_code', '17144');
    }

    public function test_shipping_quote_aggregates_rajaongkir_couriers_and_sends_origin_destination_weight(): void
    {
        $variant = ProductVariant::query()
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update([
            'weight_grams' => 1500,
            'length_cm' => 20,
            'width_cm' => 15,
            'height_cm' => 10,
        ]);

        Http::fake([
            'https://rajaongkir.komerce.id/api/v1/calculate/domestic-cost' => Http::sequence()
                ->push([
                    'data' => [
                        [
                            'name' => 'JNE',
                            'code' => 'jne',
                            'service' => 'REG',
                            'description' => 'Layanan Reguler',
                            'cost' => 18000,
                            'etd' => '2-3',
                        ],
                    ],
                ], 200)
                ->push([
                    'data' => [
                        [
                            'name' => 'J&T Express',
                            'code' => 'jnt',
                            'service' => 'EZ',
                            'description' => 'Layanan EZ',
                            'cost' => 16000,
                            'etd' => '2-3',
                        ],
                    ],
                ], 200),
        ]);

        $response = $this->postJson('/api/shipping/quote', [
            'province_id' => 12,
            'province' => 'Jawa Barat',
            'city_id' => 1201,
            'city' => 'Kota Bekasi',
            'district_id' => 120101,
            'district' => 'Bekasi Selatan',
            'subdistrict_id' => 12010101,
            'subdistrict' => 'Kayuringin Jaya',
            'postal_code' => '17144',
            'subtotal' => 75000,
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'quantity' => 2,
                ],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('destination.city', 'Kota Bekasi')
            ->assertJsonPath('origin.subdistrict_id', 501)
            ->assertJsonPath('package.item_count', 2)
            ->assertJsonPath('options.0.id', 'jnt:ez')
            ->assertJsonPath('options.0.price', 16000)
            ->assertJsonPath('options.1.id', 'jne:reg')
            ->assertJsonPath('options.1.price', 18000);

        Http::assertSentCount(2);
        Http::assertSent(function ($request) {
            if (! str_contains($request->url(), '/calculate/domestic-cost')) {
                return false;
            }

            return $request->hasHeader('key', 'test-rajaongkir-key')
                && (int) $request['origin'] === 501
                && (int) $request['destination'] === 12010101
                && (int) $request['weight'] >= 3000;
        });
    }

    public function test_shipping_quote_requires_origin_configuration(): void
    {
        config(['rajaongkir.origin_subdistrict_id' => null]);

        $this->postJson('/api/shipping/quote', [
            'province_id' => 12,
            'province' => 'Jawa Barat',
            'city_id' => 1201,
            'city' => 'Kota Bekasi',
            'district_id' => 120101,
            'district' => 'Bekasi Selatan',
            'subdistrict_id' => 12010101,
            'subdistrict' => 'Kayuringin Jaya',
            'postal_code' => '17144',
        ])
            ->assertStatus(503);
    }

    public function test_shipping_quote_keeps_light_package_weight_below_one_kilogram_when_applicable(): void
    {
        $variant = ProductVariant::query()
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update([
            'weight_grams' => 250,
            'length_cm' => 12,
            'width_cm' => 10,
            'height_cm' => 8,
        ]);

        Http::fake([
            'https://rajaongkir.komerce.id/api/v1/calculate/domestic-cost' => Http::sequence()
                ->push([
                    'data' => [
                        [
                            'name' => 'JNE',
                            'code' => 'jne',
                            'service' => 'REG',
                            'description' => 'Layanan Reguler',
                            'cost' => 9000,
                            'etd' => '2-3',
                        ],
                    ],
                ], 200)
                ->push([
                    'data' => [
                        [
                            'name' => 'J&T Express',
                            'code' => 'jnt',
                            'service' => 'EZ',
                            'description' => 'Layanan EZ',
                            'cost' => 8500,
                            'etd' => '2-3',
                        ],
                    ],
                ], 200),
        ]);

        $response = $this->postJson('/api/shipping/quote', [
            'province_id' => 12,
            'province' => 'Jawa Barat',
            'city_id' => 1201,
            'city' => 'Kota Bekasi',
            'district_id' => 120101,
            'district' => 'Bekasi Selatan',
            'subdistrict_id' => 12010101,
            'subdistrict' => 'Kayuringin Jaya',
            'postal_code' => '17144',
            'subtotal' => 50000,
            'items' => [
                [
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('package.actual_weight_grams', 250)
            ->assertJsonPath('package.chargeable_weight_grams', 250);

        Http::assertSent(function ($request) {
            if (! str_contains($request->url(), '/calculate/domestic-cost')) {
                return false;
            }

            return (int) $request['weight'] === 250;
        });
    }
}

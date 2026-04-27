<?php

namespace Tests\Feature;

use App\Models\ProductVariant;
use App\Models\ShippingMethod;
use App\Models\ShippingRateRule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShippingQuoteTest extends TestCase
{
    use RefreshDatabase;

    public function test_bekasi_quote_uses_district_and_subdistrict_to_return_detailed_shipping_options(): void
    {
        $response = $this->postJson('/api/shipping/quote', [
            'city' => 'Bekasi',
            'district' => 'Bekasi Selatan',
            'subdistrict' => 'Kayuringin Jaya',
            'postal_code' => '17144',
            'subtotal' => 75000,
        ]);

        $response->assertOk()
            ->assertJsonPath('zone.code', 'JABODETABEK')
            ->assertJsonPath('locality.code', 'BEKASI_CITY');

        $options = collect($response->json('options'));

        $this->assertTrue(
            $options->contains(fn (array $option) => $option['courier_code'] === 'GOSEND' && $option['service_code'] === 'SAME' && $option['etd_label'] === 'Hari ini'),
            'GoSend same day seharusnya muncul untuk Bekasi dan area Jabodetabek.'
        );

        $this->assertTrue(
            $options->contains(fn (array $option) => $option['courier_code'] === 'GRAB' && $option['service_code'] === 'INST' && $option['etd_label'] === 'Hari ini'),
            'Grab instant seharusnya muncul untuk Bekasi dan area Jabodetabek.'
        );

        $this->assertTrue(
            $options->contains(fn (array $option) => $option['courier_code'] === 'JNE' && $option['service_code'] === 'CARGO'),
            'Layanan cargo seharusnya tersedia di daftar pengiriman.'
        );

        $this->assertTrue(
            $options->contains(fn (array $option) => $option['courier_code'] === 'JNE' && $option['service_code'] === 'YES'),
            'Paket next day JNE seharusnya ikut tersedia.'
        );
    }

    public function test_bekasi_regency_quote_applies_higher_local_express_pricing_than_bekasi_city(): void
    {
        $cityQuote = $this->postJson('/api/shipping/quote', [
            'city' => 'Bekasi',
            'district' => 'Bekasi Selatan',
            'subdistrict' => 'Kayuringin Jaya',
            'postal_code' => '17144',
            'subtotal' => 75000,
        ])->assertOk();

        $regencyQuote = $this->postJson('/api/shipping/quote', [
            'city' => 'Bekasi',
            'district' => 'Cikarang Barat',
            'subdistrict' => 'Telajung',
            'postal_code' => '17530',
            'subtotal' => 75000,
        ])->assertOk()
            ->assertJsonPath('locality.code', 'BEKASI_REGENCY');

        $citySameDay = collect($cityQuote->json('options'))
            ->first(fn (array $option) => $option['courier_code'] === 'GOSEND' && $option['service_code'] === 'SAME');
        $regencySameDay = collect($regencyQuote->json('options'))
            ->first(fn (array $option) => $option['courier_code'] === 'GOSEND' && $option['service_code'] === 'SAME');

        $this->assertNotNull($citySameDay);
        $this->assertNotNull($regencySameDay);
        $this->assertGreaterThan($citySameDay['price'], $regencySameDay['price']);
    }

    public function test_non_jabodetabek_quote_keeps_local_instant_couriers_hidden(): void
    {
        $response = $this->postJson('/api/shipping/quote', [
            'city' => 'Bandung',
            'district' => 'Coblong',
            'subdistrict' => 'Dago',
            'postal_code' => '40135',
            'subtotal' => 75000,
        ]);

        $response->assertOk()
            ->assertJsonPath('zone.code', 'JAWA');

        $options = collect($response->json('options'));

        $this->assertFalse(
            $options->contains(fn (array $option) => in_array($option['courier_code'], ['GOSEND', 'GRAB'], true)),
            'Kurir instant lokal tidak seharusnya tampil di luar zona Jabodetabek.'
        );

        $this->assertTrue(
            $options->contains(fn (array $option) => $option['courier_code'] === 'JNE' && $option['service_code'] === 'CARGO'),
            'Opsi cargo nasional tetap perlu tersedia untuk kota luar Jabodetabek.'
        );
    }

    public function test_shipping_quote_can_apply_operational_rule_from_internal_data(): void
    {
        $method = ShippingMethod::query()
            ->where('code', 'GOSEND')
            ->where('service_code', 'SAME')
            ->firstOrFail();

        ShippingRateRule::query()->create([
            'shipping_zone_id' => null,
            'shipping_method_id' => $method->id,
            'locality_code' => 'BEKASI_CITY',
            'service_family' => 'same_day',
            'postal_code_prefix' => '1714',
            'price_adjustment' => 2500,
            'description' => 'Surcharge internal untuk area operasional tertentu di Bekasi.',
            'is_active' => true,
            'sort_order' => 200,
        ]);

        $response = $this->postJson('/api/shipping/quote', [
            'city' => 'Bekasi',
            'district' => 'Bekasi Selatan',
            'subdistrict' => 'Kayuringin Jaya',
            'postal_code' => '17144',
            'subtotal' => 75000,
        ]);

        $response->assertOk();

        $option = collect($response->json('options'))
            ->first(fn (array $item) => $item['courier_code'] === 'GOSEND' && $item['service_code'] === 'SAME');

        $this->assertNotNull($option);
        $this->assertSame(20500.0, (float) $option['price']);
        $this->assertSame(1, (int) $option['operational_rule_count']);
    }

    public function test_heavy_package_filters_out_local_instant_services_and_returns_package_summary(): void
    {
        $variant = ProductVariant::query()
            ->where('is_active', true)
            ->firstOrFail();

        $variant->update([
            'weight_grams' => 4500,
            'length_cm' => 28,
            'width_cm' => 22,
            'height_cm' => 18,
        ]);

        $response = $this->postJson('/api/shipping/quote', [
            'city' => 'Bekasi',
            'district' => 'Bekasi Selatan',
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
            ->assertJsonPath('package.item_count', 2);

        $options = collect($response->json('options'));

        $this->assertFalse(
            $options->contains(fn (array $option) => $option['service_code'] === 'INST'),
            'Layanan instant tidak seharusnya tersedia untuk paket berat atau oversize.'
        );

        $this->assertTrue(
            $options->contains(fn (array $option) => $option['service_code'] === 'CARGO'),
            'Layanan cargo harus tetap tersedia untuk paket berat.'
        );
    }

    public function test_sulawesi_destination_resolves_to_regional_zone_and_still_returns_shipping_options(): void
    {
        $response = $this->postJson('/api/shipping/quote', [
            'city' => 'Makassar',
            'district' => 'Panakkukang',
            'subdistrict' => 'Masale',
            'postal_code' => '90231',
            'subtotal' => 125000,
        ]);

        $response->assertOk()
            ->assertJsonPath('zone.code', 'SULAWESI');

        $options = collect($response->json('options'));

        $this->assertTrue($options->isNotEmpty(), 'Alamat Sulawesi harus tetap mendapatkan opsi pengiriman.');
        $this->assertTrue(
            $options->contains(fn (array $option) => in_array($option['service_code'], ['REG', 'CARGO', 'ECO', 'YES', 'BEST', 'NEXT', 'KILAT'], true)),
            'Minimal harus ada layanan reguler, next day, economy, atau cargo untuk area Sulawesi.'
        );
    }

    public function test_papua_destination_resolves_to_regional_zone_and_still_returns_shipping_options(): void
    {
        $response = $this->postJson('/api/shipping/quote', [
            'city' => 'Jayapura',
            'district' => 'Abepura',
            'subdistrict' => 'Kota Baru',
            'postal_code' => '99351',
            'subtotal' => 125000,
        ]);

        $response->assertOk()
            ->assertJsonPath('zone.code', 'PAPUA_MALUKU');

        $options = collect($response->json('options'));

        $this->assertTrue($options->isNotEmpty(), 'Alamat Papua harus tetap mendapatkan opsi pengiriman.');
        $this->assertTrue(
            $options->contains(fn (array $option) => $option['service_code'] === 'CARGO'),
            'Area Papua/Maluku minimal harus menyediakan cargo sebagai opsi nasional.'
        );
    }
}

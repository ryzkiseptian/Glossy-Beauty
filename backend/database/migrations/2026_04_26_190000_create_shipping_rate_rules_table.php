<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipping_rate_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shipping_zone_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('shipping_method_id')->nullable()->constrained()->nullOnDelete();
            $table->string('locality_code', 60)->nullable();
            $table->string('service_family', 40)->nullable();
            $table->string('district_keyword', 120)->nullable();
            $table->string('subdistrict_keyword', 120)->nullable();
            $table->string('postal_code_prefix', 20)->nullable();
            $table->decimal('price_adjustment', 10, 2)->default(0);
            $table->decimal('free_shipping_min_subtotal', 12, 2)->nullable();
            $table->decimal('minimum_order_subtotal', 12, 2)->nullable();
            $table->decimal('maximum_order_subtotal', 12, 2)->nullable();
            $table->string('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['shipping_zone_id', 'shipping_method_id', 'locality_code'], 'shipping_rate_rules_scope_idx');
            $table->index(['service_family', 'district_keyword', 'subdistrict_keyword'], 'shipping_rate_rules_match_idx');
        });

        $timestamp = now()->toDateTimeString();

        $zoneIds = DB::table('shipping_zones')
            ->select('id', 'code')
            ->get()
            ->keyBy('code');

        $rules = [];

        foreach ([
            'BEKASI_REGENCY' => ['instant' => 4000, 'same_day' => 3000, 'next_day' => 2000, 'regular' => 1000, 'economy' => 1000, 'cargo' => 2500],
            'JAKARTA_CORE' => ['instant' => -2000, 'same_day' => -1000, 'next_day' => 0, 'regular' => 0, 'economy' => 0, 'cargo' => 0],
            'OUTER_JABODETABEK' => ['instant' => 3000, 'same_day' => 2000, 'next_day' => 1500, 'regular' => 1000, 'economy' => 500, 'cargo' => 2000],
            'JABODETABEK_GENERAL' => ['instant' => 2500, 'same_day' => 1500, 'next_day' => 1000, 'regular' => 500, 'economy' => 0, 'cargo' => 1500],
        ] as $localityCode => $families) {
            foreach ($families as $serviceFamily => $adjustment) {
                if ((float) $adjustment === 0.0) {
                    continue;
                }

                $rules[] = [
                    'shipping_zone_id' => $zoneIds['JABODETABEK']->id ?? null,
                    'shipping_method_id' => null,
                    'locality_code' => $localityCode,
                    'service_family' => $serviceFamily,
                    'district_keyword' => null,
                    'subdistrict_keyword' => null,
                    'postal_code_prefix' => null,
                    'price_adjustment' => $adjustment,
                    'free_shipping_min_subtotal' => null,
                    'minimum_order_subtotal' => null,
                    'maximum_order_subtotal' => null,
                    'description' => 'Penyesuaian ongkir operasional untuk area ' . $localityCode,
                    'is_active' => true,
                    'sort_order' => 10,
                    'created_at' => $timestamp,
                    'updated_at' => $timestamp,
                ];
            }
        }

        $rules[] = [
            'shipping_zone_id' => null,
            'shipping_method_id' => null,
            'locality_code' => null,
            'service_family' => 'regular',
            'district_keyword' => null,
            'subdistrict_keyword' => null,
            'postal_code_prefix' => null,
            'price_adjustment' => 0,
            'free_shipping_min_subtotal' => 99000,
            'minimum_order_subtotal' => null,
            'maximum_order_subtotal' => null,
            'description' => 'Gratis ongkir reguler untuk minimum subtotal Rp 99.000',
            'is_active' => true,
            'sort_order' => 100,
            'created_at' => $timestamp,
            'updated_at' => $timestamp,
        ];

        DB::table('shipping_rate_rules')->insert($rules);
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_rate_rules');
    }
};

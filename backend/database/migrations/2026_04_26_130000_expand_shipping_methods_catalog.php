<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $timestamp = now()->toDateTimeString();

        $methods = [
            [
                'code' => 'JNE',
                'name' => 'JNE',
                'service_code' => 'CARGO',
                'service_name' => 'Cargo',
                'description' => 'Pilihan cargo untuk paket lebih berat dengan estimasi lebih panjang.',
                'sort_order' => 5,
            ],
            [
                'code' => 'JT',
                'name' => 'J&T',
                'service_code' => 'CARGO',
                'service_name' => 'Cargo',
                'description' => 'Layanan cargo J&T untuk pengiriman volume besar.',
                'sort_order' => 6,
            ],
            [
                'code' => 'SICEPAT',
                'name' => 'SiCepat',
                'service_code' => 'SDS',
                'service_name' => 'Same Day',
                'description' => 'Same day delivery untuk area yang terjangkau di hari yang sama.',
                'sort_order' => 7,
            ],
            [
                'code' => 'GOSEND',
                'name' => 'GoSend',
                'service_code' => 'SAME',
                'service_name' => 'Same Day',
                'description' => 'Kurir same day cepat untuk area kota besar yang dekat.',
                'sort_order' => 8,
            ],
            [
                'code' => 'GOSEND',
                'name' => 'GoSend',
                'service_code' => 'INST',
                'service_name' => 'Instant',
                'description' => 'Pilihan instant delivery untuk kebutuhan yang sangat cepat.',
                'sort_order' => 9,
            ],
            [
                'code' => 'GRAB',
                'name' => 'GrabExpress',
                'service_code' => 'SAME',
                'service_name' => 'Same Day',
                'description' => 'Pengiriman same day lewat jaringan GrabExpress.',
                'sort_order' => 10,
            ],
            [
                'code' => 'GRAB',
                'name' => 'GrabExpress',
                'service_code' => 'INST',
                'service_name' => 'Instant',
                'description' => 'Layanan instant GrabExpress untuk pengiriman tercepat.',
                'sort_order' => 11,
            ],
        ];

        foreach ($methods as $method) {
            DB::table('shipping_methods')->updateOrInsert(
                [
                    'code' => $method['code'],
                    'service_code' => $method['service_code'],
                ],
                [
                    'name' => $method['name'],
                    'service_name' => $method['service_name'],
                    'description' => $method['description'],
                    'is_active' => true,
                    'sort_order' => $method['sort_order'],
                    'updated_at' => $timestamp,
                    'created_at' => $timestamp,
                ]
            );
        }

        $methodIds = DB::table('shipping_methods')
            ->select('id', 'code', 'service_code')
            ->get()
            ->keyBy(fn (object $method) => sprintf('%s:%s', $method->code, $method->service_code));

        $zoneIds = DB::table('shipping_zones')
            ->select('id', 'code')
            ->get()
            ->keyBy('code');

        $rates = [
            ['method_code' => 'JNE', 'service_code' => 'CARGO', 'zone_code' => 'JABODETABEK', 'price' => 22000, 'etd_min_days' => 3, 'etd_max_days' => 4],
            ['method_code' => 'JNE', 'service_code' => 'CARGO', 'zone_code' => 'JAWA', 'price' => 26000, 'etd_min_days' => 4, 'etd_max_days' => 6],
            ['method_code' => 'JNE', 'service_code' => 'CARGO', 'zone_code' => 'NATIONAL', 'price' => 34000, 'etd_min_days' => 6, 'etd_max_days' => 9],
            ['method_code' => 'JT', 'service_code' => 'CARGO', 'zone_code' => 'JABODETABEK', 'price' => 23000, 'etd_min_days' => 3, 'etd_max_days' => 4],
            ['method_code' => 'JT', 'service_code' => 'CARGO', 'zone_code' => 'JAWA', 'price' => 27000, 'etd_min_days' => 4, 'etd_max_days' => 6],
            ['method_code' => 'JT', 'service_code' => 'CARGO', 'zone_code' => 'NATIONAL', 'price' => 36000, 'etd_min_days' => 6, 'etd_max_days' => 10],
            ['method_code' => 'SICEPAT', 'service_code' => 'SDS', 'zone_code' => 'JABODETABEK', 'price' => 26000, 'etd_min_days' => 0, 'etd_max_days' => 0],
            ['method_code' => 'GOSEND', 'service_code' => 'SAME', 'zone_code' => 'JABODETABEK', 'price' => 18000, 'etd_min_days' => 0, 'etd_max_days' => 0],
            ['method_code' => 'GOSEND', 'service_code' => 'INST', 'zone_code' => 'JABODETABEK', 'price' => 28000, 'etd_min_days' => 0, 'etd_max_days' => 0],
            ['method_code' => 'GRAB', 'service_code' => 'SAME', 'zone_code' => 'JABODETABEK', 'price' => 19000, 'etd_min_days' => 0, 'etd_max_days' => 0],
            ['method_code' => 'GRAB', 'service_code' => 'INST', 'zone_code' => 'JABODETABEK', 'price' => 29000, 'etd_min_days' => 0, 'etd_max_days' => 0],
        ];

        foreach ($rates as $rate) {
            $methodKey = sprintf('%s:%s', $rate['method_code'], $rate['service_code']);
            $methodId = $methodIds[$methodKey]->id ?? null;
            $zoneId = $zoneIds[$rate['zone_code']]->id ?? null;

            if (! $methodId || ! $zoneId) {
                continue;
            }

            DB::table('shipping_rates')->updateOrInsert(
                [
                    'shipping_method_id' => $methodId,
                    'shipping_zone_id' => $zoneId,
                ],
                [
                    'price' => $rate['price'],
                    'etd_min_days' => $rate['etd_min_days'],
                    'etd_max_days' => $rate['etd_max_days'],
                    'is_active' => true,
                    'updated_at' => $timestamp,
                    'created_at' => $timestamp,
                ]
            );
        }
    }

    public function down(): void
    {
        $methodPairs = [
            ['code' => 'JNE', 'service_code' => 'CARGO'],
            ['code' => 'JT', 'service_code' => 'CARGO'],
            ['code' => 'SICEPAT', 'service_code' => 'SDS'],
            ['code' => 'GOSEND', 'service_code' => 'SAME'],
            ['code' => 'GOSEND', 'service_code' => 'INST'],
            ['code' => 'GRAB', 'service_code' => 'SAME'],
            ['code' => 'GRAB', 'service_code' => 'INST'],
        ];

        foreach ($methodPairs as $pair) {
            $methodId = DB::table('shipping_methods')
                ->where('code', $pair['code'])
                ->where('service_code', $pair['service_code'])
                ->value('id');

            if ($methodId) {
                DB::table('shipping_rates')->where('shipping_method_id', $methodId)->delete();
                DB::table('shipping_methods')->where('id', $methodId)->delete();
            }
        }
    }
};

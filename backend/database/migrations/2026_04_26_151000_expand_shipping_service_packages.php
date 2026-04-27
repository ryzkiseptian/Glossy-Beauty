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
                'service_code' => 'YES',
                'service_name' => 'Yakin Esok Sampai',
                'description' => 'Paket next day JNE untuk pengiriman yang lebih cepat dari reguler.',
                'sort_order' => 3,
            ],
            [
                'code' => 'JT',
                'name' => 'J&T',
                'service_code' => 'ECO',
                'service_name' => 'Economy',
                'description' => 'Pilihan hemat J&T untuk ongkir yang lebih ringan.',
                'sort_order' => 5,
            ],
            [
                'code' => 'SICEPAT',
                'name' => 'SiCepat',
                'service_code' => 'BEST',
                'service_name' => 'Best',
                'description' => 'Layanan next day SiCepat untuk area yang tercover cepat.',
                'sort_order' => 4,
            ],
            [
                'code' => 'ANTERAJA',
                'name' => 'AnterAja',
                'service_code' => 'REG',
                'service_name' => 'Reguler',
                'description' => 'Pilihan reguler AnterAja untuk pengiriman harian.',
                'sort_order' => 6,
            ],
            [
                'code' => 'ANTERAJA',
                'name' => 'AnterAja',
                'service_code' => 'NEXT',
                'service_name' => 'Next Day',
                'description' => 'Pilihan next day AnterAja untuk pengiriman lebih cepat.',
                'sort_order' => 5,
            ],
            [
                'code' => 'POS',
                'name' => 'POS Indonesia',
                'service_code' => 'KILAT',
                'service_name' => 'Kilat Khusus',
                'description' => 'Paket prioritas POS untuk pengiriman lebih cepat dan stabil.',
                'sort_order' => 6,
            ],
            [
                'code' => 'TIKI',
                'name' => 'TIKI',
                'service_code' => 'REG',
                'service_name' => 'Reguler',
                'description' => 'Reguler TIKI untuk opsi tambahan yang familiar.',
                'sort_order' => 7,
            ],
            [
                'code' => 'TIKI',
                'name' => 'TIKI',
                'service_code' => 'ECO',
                'service_name' => 'Economy',
                'description' => 'Pilihan ekonomis TIKI untuk pengiriman non-prioritas.',
                'sort_order' => 8,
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
            ['method_code' => 'JNE', 'service_code' => 'YES', 'zone_code' => 'JABODETABEK', 'price' => 22000, 'etd_min_days' => 1, 'etd_max_days' => 1],
            ['method_code' => 'JNE', 'service_code' => 'YES', 'zone_code' => 'JAWA', 'price' => 25000, 'etd_min_days' => 1, 'etd_max_days' => 2],
            ['method_code' => 'JNE', 'service_code' => 'YES', 'zone_code' => 'NATIONAL', 'price' => 32000, 'etd_min_days' => 2, 'etd_max_days' => 3],
            ['method_code' => 'JT', 'service_code' => 'ECO', 'zone_code' => 'JABODETABEK', 'price' => 14000, 'etd_min_days' => 3, 'etd_max_days' => 4],
            ['method_code' => 'JT', 'service_code' => 'ECO', 'zone_code' => 'JAWA', 'price' => 16000, 'etd_min_days' => 4, 'etd_max_days' => 5],
            ['method_code' => 'JT', 'service_code' => 'ECO', 'zone_code' => 'NATIONAL', 'price' => 23000, 'etd_min_days' => 5, 'etd_max_days' => 7],
            ['method_code' => 'SICEPAT', 'service_code' => 'BEST', 'zone_code' => 'JABODETABEK', 'price' => 21000, 'etd_min_days' => 1, 'etd_max_days' => 1],
            ['method_code' => 'SICEPAT', 'service_code' => 'BEST', 'zone_code' => 'JAWA', 'price' => 24000, 'etd_min_days' => 1, 'etd_max_days' => 2],
            ['method_code' => 'SICEPAT', 'service_code' => 'BEST', 'zone_code' => 'NATIONAL', 'price' => 31000, 'etd_min_days' => 2, 'etd_max_days' => 3],
            ['method_code' => 'ANTERAJA', 'service_code' => 'REG', 'zone_code' => 'JABODETABEK', 'price' => 15000, 'etd_min_days' => 2, 'etd_max_days' => 3],
            ['method_code' => 'ANTERAJA', 'service_code' => 'REG', 'zone_code' => 'JAWA', 'price' => 17000, 'etd_min_days' => 3, 'etd_max_days' => 4],
            ['method_code' => 'ANTERAJA', 'service_code' => 'REG', 'zone_code' => 'NATIONAL', 'price' => 24000, 'etd_min_days' => 4, 'etd_max_days' => 6],
            ['method_code' => 'ANTERAJA', 'service_code' => 'NEXT', 'zone_code' => 'JABODETABEK', 'price' => 20500, 'etd_min_days' => 1, 'etd_max_days' => 1],
            ['method_code' => 'ANTERAJA', 'service_code' => 'NEXT', 'zone_code' => 'JAWA', 'price' => 23500, 'etd_min_days' => 1, 'etd_max_days' => 2],
            ['method_code' => 'ANTERAJA', 'service_code' => 'NEXT', 'zone_code' => 'NATIONAL', 'price' => 30500, 'etd_min_days' => 2, 'etd_max_days' => 3],
            ['method_code' => 'POS', 'service_code' => 'KILAT', 'zone_code' => 'JABODETABEK', 'price' => 18500, 'etd_min_days' => 1, 'etd_max_days' => 2],
            ['method_code' => 'POS', 'service_code' => 'KILAT', 'zone_code' => 'JAWA', 'price' => 20500, 'etd_min_days' => 2, 'etd_max_days' => 3],
            ['method_code' => 'POS', 'service_code' => 'KILAT', 'zone_code' => 'NATIONAL', 'price' => 28500, 'etd_min_days' => 3, 'etd_max_days' => 5],
            ['method_code' => 'TIKI', 'service_code' => 'REG', 'zone_code' => 'JABODETABEK', 'price' => 15500, 'etd_min_days' => 2, 'etd_max_days' => 3],
            ['method_code' => 'TIKI', 'service_code' => 'REG', 'zone_code' => 'JAWA', 'price' => 17500, 'etd_min_days' => 3, 'etd_max_days' => 4],
            ['method_code' => 'TIKI', 'service_code' => 'REG', 'zone_code' => 'NATIONAL', 'price' => 24500, 'etd_min_days' => 4, 'etd_max_days' => 6],
            ['method_code' => 'TIKI', 'service_code' => 'ECO', 'zone_code' => 'JABODETABEK', 'price' => 13500, 'etd_min_days' => 3, 'etd_max_days' => 4],
            ['method_code' => 'TIKI', 'service_code' => 'ECO', 'zone_code' => 'JAWA', 'price' => 15500, 'etd_min_days' => 4, 'etd_max_days' => 5],
            ['method_code' => 'TIKI', 'service_code' => 'ECO', 'zone_code' => 'NATIONAL', 'price' => 22500, 'etd_min_days' => 5, 'etd_max_days' => 7],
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
            ['code' => 'JNE', 'service_code' => 'YES'],
            ['code' => 'JT', 'service_code' => 'ECO'],
            ['code' => 'SICEPAT', 'service_code' => 'BEST'],
            ['code' => 'ANTERAJA', 'service_code' => 'REG'],
            ['code' => 'ANTERAJA', 'service_code' => 'NEXT'],
            ['code' => 'POS', 'service_code' => 'KILAT'],
            ['code' => 'TIKI', 'service_code' => 'REG'],
            ['code' => 'TIKI', 'service_code' => 'ECO'],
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

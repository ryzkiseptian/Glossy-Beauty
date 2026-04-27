<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $timestamp = now()->toDateTimeString();

        $zones = [
            [
                'code' => 'JABODETABEK',
                'name' => 'Jabodetabek',
                'sort_order' => 1,
                'match_keywords' => ['jakarta', 'bogor', 'depok', 'tangerang', 'bekasi', 'kepulauan seribu'],
            ],
            [
                'code' => 'JAWA',
                'name' => 'Pulau Jawa',
                'sort_order' => 2,
                'match_keywords' => [
                    'banten', 'serang', 'cilegon', 'lebak', 'pandeglang',
                    'jawa barat', 'bandung', 'cimahi', 'cirebon', 'tasikmalaya', 'garut', 'sukabumi', 'purwakarta', 'karawang', 'subang', 'sumedang', 'indramayu', 'majalengka', 'kuningan', 'bogor kabupaten',
                    'jawa tengah', 'semarang', 'solo', 'surakarta', 'magelang', 'salatiga', 'tegal', 'pekalongan', 'purwokerto', 'cilacap', 'kudus', 'jepara', 'pati', 'demak', 'karanganyar', 'sragen',
                    'di yogyakarta', 'yogyakarta', 'jogja', 'sleman', 'bantul', 'kulon progo', 'gunungkidul',
                    'jawa timur', 'surabaya', 'malang', 'kediri', 'madiun', 'blitar', 'mojokerto', 'sidoarjo', 'gresik', 'jember', 'banyuwangi', 'probolinggo', 'pasuruan', 'lamongan', 'bojonegoro', 'tuban',
                ],
            ],
            [
                'code' => 'SUMATERA',
                'name' => 'Sumatera',
                'sort_order' => 3,
                'match_keywords' => [
                    'sumatera', 'aceh', 'banda aceh', 'lhokseumawe', 'langsa',
                    'sumatera utara', 'medan', 'binjai', 'tebing tinggi', 'pematangsiantar', 'sibolga', 'padangsidimpuan',
                    'sumatera barat', 'padang', 'bukittinggi', 'payakumbuh', 'solok', 'pariaman',
                    'riau', 'pekanbaru', 'dumai', 'siak', 'bengkalis',
                    'kepulauan riau', 'batam', 'tanjung pinang', 'bintan', 'karimun',
                    'jambi', 'muaro jambi',
                    'sumatera selatan', 'palembang', 'lubuklinggau', 'prabumulih',
                    'bengkulu',
                    'lampung', 'bandar lampung', 'metro',
                    'bangka belitung', 'pangkal pinang', 'belitung',
                ],
            ],
            [
                'code' => 'BALI_NUSA',
                'name' => 'Bali & Nusa Tenggara',
                'sort_order' => 4,
                'match_keywords' => [
                    'bali', 'denpasar', 'badung', 'gianyar', 'tabanan', 'buleleng', 'karangasem',
                    'nusa tenggara barat', 'ntb', 'mataram', 'lombok', 'sumbawa', 'bima', 'dompu',
                    'nusa tenggara timur', 'ntt', 'kupang', 'flores', 'maumere', 'ende', 'labuan bajo', 'alor', 'sumba', 'timor',
                ],
            ],
            [
                'code' => 'KALIMANTAN',
                'name' => 'Kalimantan',
                'sort_order' => 5,
                'match_keywords' => [
                    'kalimantan', 'pontianak', 'singkawang', 'ketapang',
                    'banjarmasin', 'banjarbaru', 'martapura',
                    'samarinda', 'balikpapan', 'bontang', 'berau', 'kutai',
                    'palangkaraya', 'sampit', 'kapuas',
                    'tarakan', 'nunukan', 'bulungan',
                ],
            ],
            [
                'code' => 'SULAWESI',
                'name' => 'Sulawesi',
                'sort_order' => 6,
                'match_keywords' => [
                    'sulawesi', 'makassar', 'parepare', 'palopo', 'gowa',
                    'manado', 'bitung', 'tomohon',
                    'palu',
                    'kendari', 'bau bau', 'baubau',
                    'gorontalo',
                    'mamuju',
                ],
            ],
            [
                'code' => 'PAPUA_MALUKU',
                'name' => 'Maluku & Papua',
                'sort_order' => 7,
                'match_keywords' => [
                    'maluku', 'ambon', 'ternate', 'sofifi', 'tidore', 'tual',
                    'papua', 'papua barat', 'papua tengah', 'papua selatan', 'papua pegunungan',
                    'jayapura', 'merauke', 'timika', 'sorong', 'manokwari', 'nabire', 'biak', 'fakfak',
                ],
            ],
            [
                'code' => 'NATIONAL',
                'name' => 'Fallback Nasional',
                'sort_order' => 99,
                'match_keywords' => ['indonesia'],
            ],
        ];

        foreach ($zones as $zone) {
            DB::table('shipping_zones')->updateOrInsert(
                ['code' => $zone['code']],
                [
                    'name' => $zone['name'],
                    'match_keywords' => json_encode($zone['match_keywords']),
                    'is_active' => true,
                    'sort_order' => $zone['sort_order'],
                    'updated_at' => $timestamp,
                    'created_at' => $timestamp,
                ]
            );
        }

        $zoneIds = DB::table('shipping_zones')
            ->pluck('id', 'code');

        $methods = DB::table('shipping_methods')
            ->select('id', 'service_code')
            ->get();

        $existingRates = DB::table('shipping_rates')
            ->select('shipping_method_id', 'shipping_zone_id', 'price')
            ->get()
            ->groupBy('shipping_method_id');

        $zoneSurcharges = [
            'SUMATERA' => ['regular' => 4000, 'economy' => 3500, 'next_day' => 7000, 'cargo' => 6000],
            'BALI_NUSA' => ['regular' => 5000, 'economy' => 4500, 'next_day' => 8000, 'cargo' => 7000],
            'KALIMANTAN' => ['regular' => 8000, 'economy' => 6500, 'next_day' => 10000, 'cargo' => 9000],
            'SULAWESI' => ['regular' => 10000, 'economy' => 8500, 'next_day' => 12000, 'cargo' => 11000],
            'PAPUA_MALUKU' => ['regular' => 15000, 'economy' => 12000, 'next_day' => 17000, 'cargo' => 15000],
            'NATIONAL' => ['regular' => 18000, 'economy' => 14500, 'next_day' => 20000, 'cargo' => 18000],
        ];

        $etdMap = [
            'SUMATERA' => ['regular' => [4, 6], 'economy' => [5, 7], 'next_day' => [2, 3], 'cargo' => [6, 9]],
            'BALI_NUSA' => ['regular' => [4, 6], 'economy' => [5, 7], 'next_day' => [2, 3], 'cargo' => [6, 9]],
            'KALIMANTAN' => ['regular' => [5, 7], 'economy' => [6, 8], 'next_day' => [3, 4], 'cargo' => [7, 10]],
            'SULAWESI' => ['regular' => [5, 8], 'economy' => [6, 9], 'next_day' => [3, 5], 'cargo' => [8, 11]],
            'PAPUA_MALUKU' => ['regular' => [7, 10], 'economy' => [8, 12], 'next_day' => [4, 6], 'cargo' => [10, 14]],
            'NATIONAL' => ['regular' => [7, 10], 'economy' => [8, 12], 'next_day' => [4, 6], 'cargo' => [10, 14]],
        ];

        foreach ($methods as $method) {
            $family = $this->serviceFamily((string) $method->service_code);

            if (in_array($family, ['instant', 'same_day'], true)) {
                continue;
            }

            $methodRates = collect($existingRates[$method->id] ?? []);
            $referenceJawa = $methodRates->firstWhere('shipping_zone_id', $zoneIds['JAWA'] ?? 0);
            $referenceNational = $methodRates->firstWhere('shipping_zone_id', $zoneIds['NATIONAL'] ?? 0);
            $referenceJabodetabek = $methodRates->firstWhere('shipping_zone_id', $zoneIds['JABODETABEK'] ?? 0);
            $basePrice = (float) (
                $referenceJawa->price
                ?? $referenceNational->price
                ?? $referenceJabodetabek->price
                ?? 20000
            );

            foreach ($zoneSurcharges as $zoneCode => $surcharges) {
                $zoneId = $zoneIds[$zoneCode] ?? null;

                if (! $zoneId) {
                    continue;
                }

                $surcharge = (float) ($surcharges[$family] ?? $surcharges['regular']);
                [$etdMin, $etdMax] = $etdMap[$zoneCode][$family] ?? $etdMap[$zoneCode]['regular'];

                DB::table('shipping_rates')->updateOrInsert(
                    [
                        'shipping_method_id' => $method->id,
                        'shipping_zone_id' => $zoneId,
                    ],
                    [
                        'price' => $this->roundPrice($basePrice + $surcharge),
                        'etd_min_days' => $etdMin,
                        'etd_max_days' => $etdMax,
                        'is_active' => true,
                        'updated_at' => $timestamp,
                        'created_at' => $timestamp,
                    ]
                );
            }
        }
    }

    public function down(): void
    {
        $newZones = ['SUMATERA', 'BALI_NUSA', 'KALIMANTAN', 'SULAWESI', 'PAPUA_MALUKU'];

        $zoneIds = DB::table('shipping_zones')
            ->whereIn('code', $newZones)
            ->pluck('id');

        if ($zoneIds->isNotEmpty()) {
            DB::table('shipping_rates')->whereIn('shipping_zone_id', $zoneIds)->delete();
            DB::table('shipping_zones')->whereIn('id', $zoneIds)->delete();
        }

        DB::table('shipping_zones')
            ->where('code', 'JAWA')
            ->update([
                'name' => 'Pulau Jawa',
                'match_keywords' => json_encode(['bandung', 'cimahi', 'cirebon', 'semarang', 'solo', 'surabaya', 'malang', 'yogyakarta', 'jogja', 'kediri', 'sidoarjo']),
                'sort_order' => 2,
                'updated_at' => now(),
            ]);

        DB::table('shipping_zones')
            ->where('code', 'NATIONAL')
            ->update([
                'name' => 'Luar Jawa / Nasional',
                'match_keywords' => json_encode([]),
                'sort_order' => 99,
                'updated_at' => now(),
            ]);
    }

    private function serviceFamily(string $serviceCode): string
    {
        return match (strtoupper($serviceCode)) {
            'INST' => 'instant',
            'SAME', 'SDS' => 'same_day',
            'YES', 'BEST', 'NEXT', 'KILAT' => 'next_day',
            'OKE', 'ECO' => 'economy',
            'CARGO' => 'cargo',
            default => 'regular',
        };
    }

    private function roundPrice(float $price): float
    {
        return ceil($price / 500) * 500;
    }
};

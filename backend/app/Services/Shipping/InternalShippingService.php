<?php

namespace App\Services\Shipping;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ShippingRate;
use App\Models\ShippingRateRule;
use App\Models\ShippingZone;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class InternalShippingService
{
    private const EXPRESS_SERVICE_CODES = ['SDS', 'SAME', 'INST'];

    private const DEFAULT_PACKAGE_METRICS = [
        'weight_grams' => 250,
        'length_cm' => 12.0,
        'width_cm' => 12.0,
        'height_cm' => 8.0,
    ];

    private const PACKAGE_RULES = [
        'instant' => [
            'base_weight_grams' => 1000,
            'extra_unit_price' => 9000,
            'volumetric_divisor' => 4000,
            'max_weight_grams' => 7000,
            'max_longest_side_cm' => 40,
            'oversize_surcharge' => 4000,
        ],
        'same_day' => [
            'base_weight_grams' => 1000,
            'extra_unit_price' => 7000,
            'volumetric_divisor' => 5000,
            'max_weight_grams' => 10000,
            'max_longest_side_cm' => 45,
            'oversize_surcharge' => 3000,
        ],
        'next_day' => [
            'base_weight_grams' => 1000,
            'extra_unit_price' => 5500,
            'volumetric_divisor' => 6000,
            'max_weight_grams' => 20000,
            'max_longest_side_cm' => 60,
            'oversize_surcharge' => 2500,
        ],
        'economy' => [
            'base_weight_grams' => 1000,
            'extra_unit_price' => 3000,
            'volumetric_divisor' => 7000,
            'max_weight_grams' => 30000,
            'max_longest_side_cm' => 80,
            'oversize_surcharge' => 1500,
        ],
        'cargo' => [
            'base_weight_grams' => 1000,
            'extra_unit_price' => 1800,
            'volumetric_divisor' => 4000,
            'max_weight_grams' => null,
            'max_longest_side_cm' => null,
            'oversize_surcharge' => 0,
        ],
        'regular' => [
            'base_weight_grams' => 1000,
            'extra_unit_price' => 4000,
            'volumetric_divisor' => 6000,
            'max_weight_grams' => 30000,
            'max_longest_side_cm' => 80,
            'oversize_surcharge' => 2000,
        ],
    ];

    private const LOCALITY_KEYWORDS = [
        'BEKASI_CITY' => [
            'label' => 'Kota Bekasi',
            'keywords' => [
                'bekasi kota',
                'bekasi barat',
                'bekasi timur',
                'bekasi selatan',
                'bekasi utara',
                'rawalumbu',
                'medan satria',
                'jatiasih',
                'jatiasih',
                'jatisampurna',
                'pondok gede',
                'pondok melati',
                'mustika jaya',
                'bantar gebang',
            ],
        ],
        'BEKASI_REGENCY' => [
            'label' => 'Kabupaten Bekasi',
            'keywords' => [
                'kabupaten bekasi',
                'cikarang',
                'cibitung',
                'tambun',
                'setu bekasi',
                'babelan',
                'cibarusah',
                'serang baru',
                'karangbahagia',
                'kedungwaringin',
                'muara gembong',
                'tambelang',
                'tarumajaya',
                'bojongmangu',
                'sukatani',
                'sukawangi',
                'sukatani',
            ],
        ],
        'JAKARTA_CORE' => [
            'label' => 'DKI Jakarta',
            'keywords' => [
                'jakarta pusat',
                'jakarta selatan',
                'jakarta barat',
                'jakarta timur',
                'jakarta utara',
                'kepulauan seribu',
            ],
        ],
        'OUTER_JABODETABEK' => [
            'label' => 'Bogor / Depok / Tangerang dan sekitarnya',
            'keywords' => [
                'bogor',
                'depok',
                'tangerang',
                'tangerang selatan',
                'tangsel',
            ],
        ],
    ];

    public function quote(array|string $destination, float $subtotal = 0, array $items = []): array
    {
        $normalizedDestination = $this->normalizeDestination($destination);
        $zone = $this->resolveZone($normalizedDestination);
        $locality = $this->resolveLocalityProfile($normalizedDestination, $zone->code);
        $packageMetrics = $this->resolvePackageMetrics($items);

        $rates = ShippingRate::query()
            ->with(['method', 'zone'])
            ->where('shipping_zone_id', $zone->id)
            ->where('is_active', true)
            ->whereHas('method', fn ($query) => $query->where('is_active', true))
            ->get()
            ->filter(fn (ShippingRate $rate) => ! $this->isRestrictedLocalExpress($rate, $zone->code))
            ->filter(fn (ShippingRate $rate) => $this->canServePackage($rate, $packageMetrics))
            ->sortBy([
                fn (ShippingRate $rate) => $rate->method->sort_order,
                fn (ShippingRate $rate) => $this->calculateRatePrice($rate, $subtotal, $normalizedDestination, $packageMetrics),
            ])
            ->values();

        return [
            'zone' => [
                'code' => $zone->code,
                'name' => $zone->name,
            ],
            'locality' => [
                'code' => $locality['code'],
                'name' => $locality['label'],
                'pricing_note' => $this->buildLocalityPricingNote($locality, $zone->code),
            ],
            'package' => $this->mapPackageMetrics($packageMetrics),
            'options' => $rates->map(
                fn (ShippingRate $rate) => $this->mapRate($rate, $subtotal, $normalizedDestination, $locality, $packageMetrics)
            )->all(),
        ];
    }

    public function resolveZone(array|string $destination): ShippingZone
    {
        $normalizedText = $this->buildNormalizedLocationText($destination);
        $zones = ShippingZone::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        $matchedZone = $zones->first(function (ShippingZone $zone) use ($normalizedText) {
            return collect($zone->match_keywords)
                ->filter()
                ->contains(fn (string $keyword) => str_contains($normalizedText, Str::lower($keyword)));
        });

        return $matchedZone ?: $zones->firstWhere('code', 'NATIONAL') ?: $zones->firstOrFail();
    }

    public function calculateRatePrice(
        ShippingRate $rate,
        float $subtotal = 0,
        array|string $destination = [],
        array $packageMetrics = []
    ): float {
        $normalizedDestination = $this->normalizeDestination($destination);
        $zoneCode = $rate->zone?->code ?? $this->resolveZone($normalizedDestination)->code;
        $locality = $this->resolveLocalityProfile($normalizedDestination, $zoneCode);
        $price = (float) $rate->price;
        $matchedRules = $this->resolveMatchedRules($rate, $subtotal, $normalizedDestination, $locality);

        if ($this->isFreeShippingApplied($matchedRules, $subtotal)) {
            return 0;
        }

        $modifier = (float) $matchedRules->sum(
            fn (ShippingRateRule $rule) => (float) $rule->price_adjustment
        );

        return max(0, $price + $modifier + $this->calculatePackageAdjustment($rate, $packageMetrics));
    }

    private function mapRate(
        ShippingRate $rate,
        float $subtotal,
        array $destination,
        array $locality,
        array $packageMetrics
    ): array {
        $matchedRules = $this->resolveMatchedRules($rate, $subtotal, $destination, $locality);
        $price = $this->calculateRatePrice($rate, $subtotal, $destination, $packageMetrics);
        $freeShippingApplied = $this->isFreeShippingApplied($matchedRules, $subtotal);
        $packageAdjustment = $freeShippingApplied ? 0 : $this->calculatePackageAdjustment($rate, $packageMetrics);

        return [
            'id' => $rate->id,
            'courier_code' => $rate->method->code,
            'courier_name' => $rate->method->name,
            'service_code' => $rate->method->service_code,
            'service_name' => $rate->method->service_name,
            'description' => $rate->method->description,
            'price' => $price,
            'base_price' => (float) $rate->price,
            'package_adjustment' => $packageAdjustment,
            'chargeable_weight_grams' => (int) ($packageMetrics['chargeable_weight_grams'] ?? 0),
            'etd_min_days' => $rate->etd_min_days,
            'etd_max_days' => $rate->etd_max_days,
            'etd_label' => $this->formatEtd($rate->etd_min_days, $rate->etd_max_days),
            'free_shipping_applied' => $freeShippingApplied,
            'price_context' => $locality['label'],
            'operational_rule_count' => $matchedRules->count(),
        ];
    }

    private function isRestrictedLocalExpress(ShippingRate $rate, string $zoneCode): bool
    {
        if ($zoneCode === 'JABODETABEK') {
            return false;
        }

        return in_array($rate->method->service_code, self::EXPRESS_SERVICE_CODES, true);
    }

    private function normalizeDestination(array|string $destination): array
    {
        if (is_string($destination)) {
            return [
                'city' => $destination,
                'district' => null,
                'subdistrict' => null,
                'postal_code' => null,
            ];
        }

        return [
            'city' => trim((string) ($destination['city'] ?? '')),
            'district' => trim((string) ($destination['district'] ?? '')),
            'subdistrict' => trim((string) ($destination['subdistrict'] ?? '')),
            'postal_code' => trim((string) ($destination['postal_code'] ?? '')),
        ];
    }

    private function buildNormalizedLocationText(array|string $destination): string
    {
        $normalized = $this->normalizeDestination($destination);

        return Str::lower(trim(implode(' ', array_filter([
            $normalized['city'],
            $normalized['district'],
            $normalized['subdistrict'],
            $normalized['postal_code'],
        ]))));
    }

    private function resolveLocalityProfile(array $destination, string $zoneCode): array
    {
        if ($zoneCode !== 'JABODETABEK') {
            return [
                'code' => 'NON_JABODETABEK',
                'label' => 'Luar Bekasi / Jakarta / Jabodetabek',
            ];
        }

        $normalizedText = $this->buildNormalizedLocationText($destination);

        foreach (self::LOCALITY_KEYWORDS as $code => $profile) {
            $matched = collect($profile['keywords'])
                ->contains(fn (string $keyword) => str_contains($normalizedText, Str::lower($keyword)));

            if ($matched) {
                return [
                    'code' => $code,
                    'label' => $profile['label'],
                ];
            }
        }

        return [
            'code' => 'JABODETABEK_GENERAL',
            'label' => 'Jabodetabek',
        ];
    }

    private function buildLocalityPricingNote(array $locality, string $zoneCode): string
    {
        if ($zoneCode !== 'JABODETABEK') {
            return 'Harga pengiriman mengikuti coverage reguler dan cargo untuk area luar Jabodetabek.';
        }

        return sprintf(
            'Harga pengiriman sudah disesuaikan untuk area %s berdasarkan kota, kecamatan, kelurahan, kode pos, dan karakter paket pesananmu.',
            $locality['label']
        );
    }

    private function resolveMatchedRules(ShippingRate $rate, float $subtotal, array $destination, array $locality): Collection
    {
        $serviceFamily = $this->serviceFamily($rate->method?->service_code);
        $district = Str::lower($destination['district'] ?? '');
        $subdistrict = Str::lower($destination['subdistrict'] ?? '');
        $postalCode = (string) ($destination['postal_code'] ?? '');

        return ShippingRateRule::query()
            ->where('is_active', true)
            ->where(function ($query) use ($rate) {
                $query->whereNull('shipping_zone_id')
                    ->orWhere('shipping_zone_id', $rate->shipping_zone_id);
            })
            ->where(function ($query) use ($rate) {
                $query->whereNull('shipping_method_id')
                    ->orWhere('shipping_method_id', $rate->shipping_method_id);
            })
            ->where(function ($query) use ($locality) {
                $query->whereNull('locality_code')
                    ->orWhere('locality_code', $locality['code']);
            })
            ->where(function ($query) use ($serviceFamily) {
                $query->whereNull('service_family')
                    ->orWhere('service_family', $serviceFamily);
            })
            ->where(function ($query) use ($subtotal) {
                $query->whereNull('minimum_order_subtotal')
                    ->orWhere('minimum_order_subtotal', '<=', $subtotal);
            })
            ->where(function ($query) use ($subtotal) {
                $query->whereNull('maximum_order_subtotal')
                    ->orWhere('maximum_order_subtotal', '>=', $subtotal);
            })
            ->orderByDesc('sort_order')
            ->get()
            ->filter(function (ShippingRateRule $rule) use ($district, $subdistrict, $postalCode) {
                if ($rule->district_keyword && ! str_contains($district, Str::lower($rule->district_keyword))) {
                    return false;
                }

                if ($rule->subdistrict_keyword && ! str_contains($subdistrict, Str::lower($rule->subdistrict_keyword))) {
                    return false;
                }

                if ($rule->postal_code_prefix && ! str_starts_with($postalCode, (string) $rule->postal_code_prefix)) {
                    return false;
                }

                return true;
            })
            ->values();
    }

    private function serviceFamily(?string $serviceCode): string
    {
        return match (Str::upper((string) $serviceCode)) {
            'INST' => 'instant',
            'SAME', 'SDS' => 'same_day',
            'YES', 'BEST', 'NEXT', 'KILAT' => 'next_day',
            'OKE', 'ECO' => 'economy',
            'CARGO' => 'cargo',
            default => 'regular',
        };
    }

    private function isFreeShippingApplied(Collection $matchedRules, float $subtotal): bool
    {
        $rule = $matchedRules
            ->filter(fn (ShippingRateRule $item) => $item->free_shipping_min_subtotal !== null)
            ->sortByDesc(fn (ShippingRateRule $item) => $item->sort_order)
            ->first();

        return $rule && $subtotal >= (float) $rule->free_shipping_min_subtotal;
    }

    private function resolvePackageMetrics(array $items): array
    {
        $normalizedItems = collect($items)
            ->filter(fn ($item) => is_array($item))
            ->map(function (array $item) {
                return [
                    'product_id' => isset($item['product_id']) ? (int) $item['product_id'] : null,
                    'variant_id' => isset($item['variant_id']) ? (int) $item['variant_id'] : null,
                    'quantity' => max(1, (int) ($item['quantity'] ?? 1)),
                ];
            })
            ->filter(fn (array $item) => $item['product_id'])
            ->values();

        if ($normalizedItems->isEmpty()) {
            return $this->fallbackPackageMetrics();
        }

        $products = Product::query()
            ->whereIn('id', $normalizedItems->pluck('product_id')->unique()->all())
            ->get(['id', 'weight_grams', 'length_cm', 'width_cm', 'height_cm'])
            ->keyBy('id');

        $variantIds = $normalizedItems->pluck('variant_id')->filter()->unique()->all();

        $variants = ProductVariant::query()
            ->whereIn('id', $variantIds)
            ->get(['id', 'product_id', 'weight_grams', 'length_cm', 'width_cm', 'height_cm'])
            ->keyBy('id');

        $actualWeight = 0;
        $totalVolume = 0.0;
        $maxLength = 0.0;
        $maxWidth = 0.0;
        $itemCount = 0;

        foreach ($normalizedItems as $item) {
            $product = $products->get($item['product_id']);
            $variant = $item['variant_id'] ? $variants->get($item['variant_id']) : null;

            $weight = $this->resolveMetricValue($variant?->weight_grams, $product?->weight_grams, self::DEFAULT_PACKAGE_METRICS['weight_grams']);
            $length = $this->resolveMetricValue($variant?->length_cm, $product?->length_cm, self::DEFAULT_PACKAGE_METRICS['length_cm']);
            $width = $this->resolveMetricValue($variant?->width_cm, $product?->width_cm, self::DEFAULT_PACKAGE_METRICS['width_cm']);
            $height = $this->resolveMetricValue($variant?->height_cm, $product?->height_cm, self::DEFAULT_PACKAGE_METRICS['height_cm']);
            $quantity = $item['quantity'];

            $actualWeight += (int) round($weight * $quantity);
            $totalVolume += ($length * $width * $height) * $quantity;
            $maxLength = max($maxLength, $length);
            $maxWidth = max($maxWidth, $width);
            $itemCount += $quantity;
        }

        $packageLength = $maxLength > 0 ? $maxLength : self::DEFAULT_PACKAGE_METRICS['length_cm'];
        $packageWidth = $maxWidth > 0 ? $maxWidth : self::DEFAULT_PACKAGE_METRICS['width_cm'];
        $packageHeight = max(
            1.0,
            ceil($totalVolume / max(1.0, $packageLength * $packageWidth))
        );
        $volumetricWeight = (int) ceil(($totalVolume / self::PACKAGE_RULES['regular']['volumetric_divisor']) * 1000);
        $chargeableWeight = max($actualWeight, $volumetricWeight, 1000);

        return [
            'item_count' => $itemCount,
            'actual_weight_grams' => $actualWeight,
            'total_volume_cm3' => $totalVolume,
            'package_length_cm' => $packageLength,
            'package_width_cm' => $packageWidth,
            'package_height_cm' => $packageHeight,
            'volumetric_weight_grams' => $volumetricWeight,
            'chargeable_weight_grams' => $chargeableWeight,
        ];
    }

    private function fallbackPackageMetrics(): array
    {
        $volume = self::DEFAULT_PACKAGE_METRICS['length_cm']
            * self::DEFAULT_PACKAGE_METRICS['width_cm']
            * self::DEFAULT_PACKAGE_METRICS['height_cm'];

        return [
            'item_count' => 1,
            'actual_weight_grams' => self::DEFAULT_PACKAGE_METRICS['weight_grams'],
            'total_volume_cm3' => $volume,
            'package_length_cm' => self::DEFAULT_PACKAGE_METRICS['length_cm'],
            'package_width_cm' => self::DEFAULT_PACKAGE_METRICS['width_cm'],
            'package_height_cm' => self::DEFAULT_PACKAGE_METRICS['height_cm'],
            'volumetric_weight_grams' => (int) ceil(($volume / self::PACKAGE_RULES['regular']['volumetric_divisor']) * 1000),
            'chargeable_weight_grams' => 1000,
        ];
    }

    private function resolveMetricValue(mixed $variantValue, mixed $productValue, float|int $default): float
    {
        $variantMetric = is_numeric($variantValue) ? (float) $variantValue : null;

        if ($variantMetric !== null && $variantMetric > 0) {
            return $variantMetric;
        }

        $productMetric = is_numeric($productValue) ? (float) $productValue : null;

        if ($productMetric !== null && $productMetric > 0) {
            return $productMetric;
        }

        return (float) $default;
    }

    private function canServePackage(ShippingRate $rate, array $packageMetrics): bool
    {
        $rules = $this->packageRulesForRate($rate);
        $chargeableWeight = (int) ($packageMetrics['chargeable_weight_grams'] ?? 0);
        $longestSide = max(
            (float) ($packageMetrics['package_length_cm'] ?? 0),
            (float) ($packageMetrics['package_width_cm'] ?? 0),
            (float) ($packageMetrics['package_height_cm'] ?? 0),
        );

        if (($rules['max_weight_grams'] ?? null) !== null && $chargeableWeight > (int) $rules['max_weight_grams']) {
            return false;
        }

        if (($rules['max_longest_side_cm'] ?? null) !== null && $longestSide > (float) $rules['max_longest_side_cm']) {
            return false;
        }

        return true;
    }

    private function calculatePackageAdjustment(ShippingRate $rate, array $packageMetrics): float
    {
        if ($packageMetrics === []) {
            return 0;
        }

        $rules = $this->packageRulesForRate($rate);
        $chargeableWeight = (int) ($packageMetrics['chargeable_weight_grams'] ?? 0);
        $weightUnit = max(1, (int) ($rules['base_weight_grams'] ?? 1000));
        $chargeableUnits = max(1, (int) ceil($chargeableWeight / $weightUnit));
        $extraUnits = max(0, $chargeableUnits - 1);
        $adjustment = $extraUnits * (float) ($rules['extra_unit_price'] ?? 0);
        $longestSide = max(
            (float) ($packageMetrics['package_length_cm'] ?? 0),
            (float) ($packageMetrics['package_width_cm'] ?? 0),
            (float) ($packageMetrics['package_height_cm'] ?? 0),
        );

        if (
            ($rules['oversize_surcharge'] ?? 0) > 0
            && ($rules['max_longest_side_cm'] ?? null) !== null
            && $longestSide > ((float) $rules['max_longest_side_cm'] * 0.75)
        ) {
            $adjustment += (float) $rules['oversize_surcharge'];
        }

        return $adjustment;
    }

    private function packageRulesForRate(ShippingRate $rate): array
    {
        $family = $this->serviceFamily($rate->method?->service_code);

        return self::PACKAGE_RULES[$family] ?? self::PACKAGE_RULES['regular'];
    }

    private function mapPackageMetrics(array $packageMetrics): array
    {
        return [
            'item_count' => (int) ($packageMetrics['item_count'] ?? 0),
            'actual_weight_grams' => (int) ($packageMetrics['actual_weight_grams'] ?? 0),
            'volumetric_weight_grams' => (int) ($packageMetrics['volumetric_weight_grams'] ?? 0),
            'chargeable_weight_grams' => (int) ($packageMetrics['chargeable_weight_grams'] ?? 0),
            'chargeable_weight_kg' => round(((int) ($packageMetrics['chargeable_weight_grams'] ?? 0)) / 1000, 2),
            'dimensions_cm' => [
                'length' => (float) ($packageMetrics['package_length_cm'] ?? 0),
                'width' => (float) ($packageMetrics['package_width_cm'] ?? 0),
                'height' => (float) ($packageMetrics['package_height_cm'] ?? 0),
            ],
        ];
    }

    private function formatEtd(?int $minDays, ?int $maxDays): string
    {
        if ($minDays === null && $maxDays === null) {
            return 'Estimasi menyusul';
        }

        if ($minDays === 0 && ($maxDays === 0 || $maxDays === null)) {
            return 'Hari ini';
        }

        if ($minDays === 0 && $maxDays !== null) {
            return sprintf('Hari ini - %d hari', $maxDays);
        }

        if ($minDays === $maxDays || $maxDays === null) {
            return sprintf('%d hari', $minDays);
        }

        return sprintf('%d-%d hari', $minDays, $maxDays);
    }
}

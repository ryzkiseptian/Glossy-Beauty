<?php

namespace App\Services\Shipping;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Collection;

class PackageMetricsService
{
    private const DEFAULT_PACKAGE_METRICS = [
        'weight_grams' => 250,
        'length_cm' => 12.0,
        'width_cm' => 12.0,
        'height_cm' => 8.0,
    ];

    private const VOLUMETRIC_DIVISOR = 6000;

    public function resolve(array $items): array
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
        $volumetricWeight = (int) ceil(($totalVolume / self::VOLUMETRIC_DIVISOR) * 1000);
        $chargeableWeight = max($actualWeight, $volumetricWeight, 1);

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

    public function mapForResponse(array $packageMetrics): array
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
            'volumetric_weight_grams' => (int) ceil(($volume / self::VOLUMETRIC_DIVISOR) * 1000),
            'chargeable_weight_grams' => max(
                self::DEFAULT_PACKAGE_METRICS['weight_grams'],
                (int) ceil(($volume / self::VOLUMETRIC_DIVISOR) * 1000),
                1
            ),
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
}

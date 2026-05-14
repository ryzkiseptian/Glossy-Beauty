<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $categorySlugs = DB::table('categories')->pluck('slug', 'id');

        DB::table('products')
            ->select('id', 'name', 'category_id', 'weight_grams', 'length_cm', 'width_cm', 'height_cm')
            ->orderBy('id')
            ->get()
            ->each(function (object $product) use ($categorySlugs) {
                $categorySlug = (string) ($categorySlugs[$product->category_id] ?? '');
                $metrics = $this->fillMissingMetrics(
                    [
                        'weight_grams' => $product->weight_grams,
                        'length_cm' => $product->length_cm,
                        'width_cm' => $product->width_cm,
                        'height_cm' => $product->height_cm,
                    ],
                    $this->productMetricsFor($categorySlug, (string) $product->name)
                );

                if ($metrics === []) {
                    return;
                }

                DB::table('products')
                    ->where('id', $product->id)
                    ->update($metrics);
            });

        $products = DB::table('products')
            ->select('id', 'name', 'category_id', 'weight_grams', 'length_cm', 'width_cm', 'height_cm')
            ->get()
            ->keyBy('id');

        DB::table('product_variants')
            ->select('id', 'product_id', 'name', 'shade_name')
            ->orderBy('id')
            ->get()
            ->each(function (object $variant) use ($products, $categorySlugs) {
                $product = $products->get($variant->product_id);

                if (! $product) {
                    return;
                }

                $categorySlug = (string) ($categorySlugs[$product->category_id] ?? '');
                $variantName = (string) ($variant->shade_name ?: $variant->name ?: $product->name);
                $metrics = $this->fillMissingMetrics(
                    [
                        'weight_grams' => $variant->weight_grams ?? null,
                        'length_cm' => $variant->length_cm ?? null,
                        'width_cm' => $variant->width_cm ?? null,
                        'height_cm' => $variant->height_cm ?? null,
                    ],
                    $this->variantMetricsFor($categorySlug, $variantName, [
                        'weight_grams' => (int) ($product->weight_grams ?? 0),
                        'length_cm' => (float) ($product->length_cm ?? 0),
                        'width_cm' => (float) ($product->width_cm ?? 0),
                        'height_cm' => (float) ($product->height_cm ?? 0),
                    ])
                );

                if ($metrics === []) {
                    return;
                }

                DB::table('product_variants')
                    ->where('id', $variant->id)
                    ->update($metrics);
            });
    }

    public function down(): void
    {
        // Intentionally left blank because this migration only refines seeded defaults.
    }

    private function productMetricsFor(string $categorySlug, string $productName): array
    {
        return match ($categorySlug) {
            'cushion' => [
                'weight_grams' => $this->pickInt($productName, 0, 295, 385),
                'length_cm' => $this->pickDecimal($productName, 1, 8.6, 10.2),
                'width_cm' => $this->pickDecimal($productName, 2, 8.4, 10.1),
                'height_cm' => $this->pickDecimal($productName, 3, 3.2, 4.8),
            ],
            'foundation' => [
                'weight_grams' => $this->pickInt($productName, 0, 170, 285),
                'length_cm' => $this->pickDecimal($productName, 1, 4.6, 6.2),
                'width_cm' => $this->pickDecimal($productName, 2, 4.2, 5.8),
                'height_cm' => $this->pickDecimal($productName, 3, 11.8, 15.9),
            ],
            'mascara' => [
                'weight_grams' => $this->pickInt($productName, 0, 38, 72),
                'length_cm' => $this->pickDecimal($productName, 1, 1.9, 2.7),
                'width_cm' => $this->pickDecimal($productName, 2, 1.9, 2.7),
                'height_cm' => $this->pickDecimal($productName, 3, 12.1, 14.8),
            ],
            'lip' => [
                'weight_grams' => $this->pickInt($productName, 0, 26, 58),
                'length_cm' => $this->pickDecimal($productName, 1, 1.9, 2.9),
                'width_cm' => $this->pickDecimal($productName, 2, 1.9, 2.9),
                'height_cm' => $this->pickDecimal($productName, 3, 8.5, 12.1),
            ],
            'setting-spray' => [
                'weight_grams' => $this->pickInt($productName, 0, 135, 240),
                'length_cm' => $this->pickDecimal($productName, 1, 4.4, 5.9),
                'width_cm' => $this->pickDecimal($productName, 2, 4.4, 5.9),
                'height_cm' => $this->pickDecimal($productName, 3, 14.2, 18.6),
            ],
            default => [
                'weight_grams' => $this->pickInt($productName, 0, 120, 260),
                'length_cm' => $this->pickDecimal($productName, 1, 4.0, 10.0),
                'width_cm' => $this->pickDecimal($productName, 2, 4.0, 10.0),
                'height_cm' => $this->pickDecimal($productName, 3, 6.0, 16.0),
            ],
        };
    }

    private function variantMetricsFor(string $categorySlug, string $variantName, array $productMetrics): array
    {
        $weight = max(1, $productMetrics['weight_grams'] + $this->pickSignedInt($variantName, 4, match ($categorySlug) {
            'cushion' => 18,
            'foundation' => 14,
            'mascara' => 6,
            'lip' => 5,
            'setting-spray' => 12,
            default => 10,
        }));

        $length = $this->clampDecimal(
            $productMetrics['length_cm'] + $this->pickSignedDecimal($variantName, 5, 0.2, 0.45),
            1.5
        );
        $width = $this->clampDecimal(
            $productMetrics['width_cm'] + $this->pickSignedDecimal($variantName, 6, 0.2, 0.45),
            1.5
        );
        $height = $this->clampDecimal(
            $productMetrics['height_cm'] + $this->pickSignedDecimal($variantName, 7, 0.2, 0.6),
            1.5
        );

        return [
            'weight_grams' => $weight,
            'length_cm' => $length,
            'width_cm' => $width,
            'height_cm' => $height,
        ];
    }

    private function pickInt(string $seed, int $salt, int $min, int $max): int
    {
        return $min + ($this->hashValue($seed, $salt) % (($max - $min) + 1));
    }

    private function pickSignedInt(string $seed, int $salt, int $range): int
    {
        return ($this->hashValue($seed, $salt) % (($range * 2) + 1)) - $range;
    }

    private function pickDecimal(string $seed, int $salt, float $min, float $max): float
    {
        $steps = (int) round(($max - $min) * 10);

        return round($min + (($this->hashValue($seed, $salt) % ($steps + 1)) / 10), 2);
    }

    private function pickSignedDecimal(string $seed, int $salt, float $minRange, float $maxRange): float
    {
        $magnitude = $this->pickDecimal($seed, $salt + 20, $minRange, $maxRange);
        $direction = ($this->hashValue($seed, $salt + 40) % 2) === 0 ? -1 : 1;

        return round($magnitude * $direction, 2);
    }

    private function clampDecimal(float $value, float $minimum): float
    {
        return round(max($minimum, $value), 2);
    }

    private function fillMissingMetrics(array $currentMetrics, array $suggestedMetrics): array
    {
        $updates = [];

        foreach ($suggestedMetrics as $field => $suggestedValue) {
            $currentValue = $currentMetrics[$field] ?? null;

            if ($this->isMissingMetric($currentValue)) {
                $updates[$field] = $suggestedValue;
            }
        }

        return $updates;
    }

    private function isMissingMetric(mixed $value): bool
    {
        if ($value === null) {
            return true;
        }

        if (is_numeric($value)) {
            return (float) $value <= 0;
        }

        return false;
    }

    private function hashValue(string $seed, int $salt): int
    {
        return abs((int) crc32($seed . '|' . $salt));
    }
};

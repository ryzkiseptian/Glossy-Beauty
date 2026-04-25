<?php

namespace App\Services\Shipping;

use App\Models\ShippingRate;
use App\Models\ShippingZone;
use Illuminate\Support\Str;

class InternalShippingService
{
    public function quote(string $city, float $subtotal = 0): array
    {
        $zone = $this->resolveZone($city);
        $rates = ShippingRate::query()
            ->with(['method', 'zone'])
            ->where('shipping_zone_id', $zone->id)
            ->where('is_active', true)
            ->whereHas('method', fn ($query) => $query->where('is_active', true))
            ->get()
            ->sortBy([
                fn (ShippingRate $rate) => $rate->method->sort_order,
                fn (ShippingRate $rate) => $rate->price,
            ])
            ->values();

        return [
            'zone' => [
                'code' => $zone->code,
                'name' => $zone->name,
            ],
            'options' => $rates->map(fn (ShippingRate $rate) => $this->mapRate($rate, $subtotal))->all(),
        ];
    }

    public function resolveZone(string $city): ShippingZone
    {
        $normalizedCity = Str::lower(trim($city));
        $zones = ShippingZone::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        $matchedZone = $zones->first(function (ShippingZone $zone) use ($normalizedCity) {
            return collect($zone->match_keywords)
                ->filter()
                ->contains(fn (string $keyword) => str_contains($normalizedCity, Str::lower($keyword)));
        });

        return $matchedZone ?: $zones->firstWhere('code', 'NATIONAL') ?: $zones->firstOrFail();
    }

    private function mapRate(ShippingRate $rate, float $subtotal): array
    {
        $price = (float) $rate->price;
        $freeShippingApplied = $subtotal >= 99000 && $rate->method->service_code === 'REG';

        if ($freeShippingApplied) {
            $price = 0;
        }

        return [
            'id' => $rate->id,
            'courier_code' => $rate->method->code,
            'courier_name' => $rate->method->name,
            'service_code' => $rate->method->service_code,
            'service_name' => $rate->method->service_name,
            'description' => $rate->method->description,
            'price' => $price,
            'base_price' => (float) $rate->price,
            'etd_min_days' => $rate->etd_min_days,
            'etd_max_days' => $rate->etd_max_days,
            'etd_label' => $this->formatEtd($rate->etd_min_days, $rate->etd_max_days),
            'free_shipping_applied' => $freeShippingApplied,
        ];
    }

    private function formatEtd(?int $minDays, ?int $maxDays): string
    {
        if (! $minDays && ! $maxDays) {
            return 'Estimasi menyusul';
        }

        if ($minDays === $maxDays || ! $maxDays) {
            return sprintf('%d hari', $minDays);
        }

        return sprintf('%d-%d hari', $minDays, $maxDays);
    }
}

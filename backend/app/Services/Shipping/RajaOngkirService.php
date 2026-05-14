<?php

namespace App\Services\Shipping;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;

class RajaOngkirService
{
    public function __construct(
        private readonly PackageMetricsService $packageMetricsService,
    ) {
    }

    public function provinces(): array
    {
        return $this->remember('provinces', fn () => $this->fetchLocations('/destination/province'));
    }

    public function cities(int $provinceId): array
    {
        return $this->remember("cities:{$provinceId}", fn () => $this->fetchLocations('/destination/city/' . $provinceId));
    }

    public function districts(int $cityId): array
    {
        return $this->remember("districts:{$cityId}", fn () => $this->fetchLocations('/destination/district/' . $cityId));
    }

    public function subdistricts(int $districtId): array
    {
        return $this->remember("subdistricts:{$districtId}", fn () => $this->fetchLocations('/destination/sub-district/' . $districtId));
    }

    public function quote(array $destination, float $subtotal = 0, array $items = []): array
    {
        $this->ensureConfigured();

        $destinationId = (int) ($destination['subdistrict_id'] ?? 0);

        if ($destinationId <= 0) {
            throw ValidationException::withMessages([
                'subdistrict_id' => 'Pilih kelurahan atau desa tujuan yang valid.',
            ]);
        }

        $packageMetrics = $this->packageMetricsService->resolve($items);
        $options = collect($this->supportedCouriers())
            ->flatMap(fn (string $courier) => $this->requestCostOptions($courier, $destinationId, $packageMetrics['chargeable_weight_grams']))
            ->sortBy([
                fn (array $option) => (int) $option['price'],
                fn (array $option) => $option['courier_name'],
                fn (array $option) => $option['service_name'],
            ])
            ->values()
            ->all();

        if ($options === []) {
            throw ValidationException::withMessages([
                'shipping_rate_id' => 'Belum ada layanan pengiriman yang tersedia untuk tujuan ini.',
            ]);
        }

        return [
            'destination' => [
                'province_id' => (int) ($destination['province_id'] ?? 0),
                'province' => (string) ($destination['province'] ?? ''),
                'city_id' => (int) ($destination['city_id'] ?? 0),
                'city' => (string) ($destination['city'] ?? ''),
                'district_id' => (int) ($destination['district_id'] ?? 0),
                'district' => (string) ($destination['district'] ?? ''),
                'subdistrict_id' => $destinationId,
                'subdistrict' => (string) ($destination['subdistrict'] ?? ''),
                'postal_code' => (string) ($destination['postal_code'] ?? ''),
            ],
            'origin' => [
                'subdistrict_id' => (int) config('rajaongkir.origin_subdistrict_id'),
                'label' => (string) config('rajaongkir.origin_label'),
            ],
            'package' => $this->packageMetricsService->mapForResponse($packageMetrics),
            'subtotal' => round($subtotal, 2),
            'options' => $options,
        ];
    }

    public function findOption(array $quote, string|int $selectedId): ?array
    {
        $normalizedId = Str::lower(trim((string) $selectedId));

        if ($normalizedId === '') {
            return null;
        }

        return collect($quote['options'] ?? [])
            ->first(fn (array $option) => Str::lower((string) ($option['id'] ?? '')) === $normalizedId);
    }

    private function fetchLocations(string $path): array
    {
        $response = $this->request()
            ->get($path)
            ->throw()
            ->json();

        return collect($response['data'] ?? [])
            ->filter(fn ($item) => is_array($item))
            ->map(fn (array $item) => $this->mapLocation($item))
            ->filter(fn (array $item) => $item['id'] > 0 && $item['name'] !== '')
            ->values()
            ->all();
    }

    private function mapLocation(array $item): array
    {
        return [
            'id' => (int) ($item['id'] ?? 0),
            'name' => (string) ($item['name'] ?? $item['label'] ?? ''),
            'province' => (string) ($item['province'] ?? ''),
            'city' => (string) ($item['city'] ?? ''),
            'district' => (string) ($item['district'] ?? ''),
            'subdistrict' => (string) ($item['subdistrict'] ?? ''),
            'postal_code' => (string) ($item['zip_code'] ?? $item['postal_code'] ?? ''),
        ];
    }

    private function requestCostOptions(string $courier, int $destinationId, int $weightGrams): array
    {
        $response = $this->request()
            ->asForm()
            ->post('/calculate/domestic-cost', [
                'origin' => (int) config('rajaongkir.origin_subdistrict_id'),
                'destination' => $destinationId,
                'weight' => max(1, $weightGrams),
                'courier' => $courier,
            ]);

        if (! $response->successful()) {
            return [];
        }

        $payload = $response->json();

        return collect($payload['data'] ?? [])
            ->filter(fn ($item) => is_array($item))
            ->map(fn (array $item) => $this->mapQuoteOption($courier, $item))
            ->filter(fn (array $item) => $item['service_code'] !== '')
            ->values()
            ->all();
    }

    private function mapQuoteOption(string $courier, array $item): array
    {
        $courierCode = strtolower((string) ($item['code'] ?? $courier));
        $serviceCode = strtoupper(trim((string) ($item['service'] ?? '')));
        $price = (int) round((float) ($item['cost'] ?? 0));
        $etdLabel = $this->normalizeEtdLabel((string) ($item['etd'] ?? ''));

        return [
            'id' => $this->optionId($courierCode, $serviceCode),
            'courier_code' => $courierCode,
            'courier_name' => (string) ($item['name'] ?? strtoupper($courierCode)),
            'service_code' => $serviceCode,
            'service_name' => $serviceCode,
            'description' => (string) ($item['description'] ?? ''),
            'price' => $price,
            'base_price' => $price,
            'chargeable_weight_grams' => null,
            'etd_label' => $etdLabel !== '' ? $etdLabel : 'Estimasi menyusul',
            'etd_raw' => (string) ($item['etd'] ?? ''),
            'free_shipping_applied' => false,
            'price_context' => 'RajaOngkir',
            'operational_rule_count' => 0,
        ];
    }

    private function optionId(string $courierCode, string $serviceCode): string
    {
        return Str::lower(trim($courierCode . ':' . $serviceCode));
    }

    private function normalizeEtdLabel(string $value): string
    {
        $normalized = trim(preg_replace('/\s+/', ' ', str_ireplace(['hari', 'days', 'day'], '', $value)));

        if ($normalized === '') {
            return '';
        }

        return trim($normalized) . ' hari';
    }

    private function remember(string $key, callable $resolver): array
    {
        return Cache::remember(
            'rajaongkir:' . $key,
            now()->addMinutes(max(1, (int) config('rajaongkir.cache_ttl_minutes', 1440))),
            $resolver
        );
    }

    private function request(): PendingRequest
    {
        return Http::baseUrl((string) config('rajaongkir.base_url'))
            ->withHeaders([
                'key' => (string) config('rajaongkir.api_key'),
            ])
            ->acceptJson()
            ->timeout((int) config('rajaongkir.timeout', 30));
    }

    private function supportedCouriers(): array
    {
        $couriers = config('rajaongkir.couriers', []);

        return is_array($couriers) ? array_values(array_filter($couriers)) : [];
    }

    private function ensureConfigured(): void
    {
        if (blank(config('rajaongkir.api_key'))) {
            throw new ServiceUnavailableHttpException(null, 'RajaOngkir API key belum diatur.');
        }

        if ((int) config('rajaongkir.origin_subdistrict_id') <= 0) {
            throw new ServiceUnavailableHttpException(null, 'RajaOngkir origin subdistrict belum diatur.');
        }

        if ($this->supportedCouriers() === []) {
            throw new ServiceUnavailableHttpException(null, 'Daftar kurir RajaOngkir belum diatur.');
        }
    }
}

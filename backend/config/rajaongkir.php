<?php

$couriers = array_values(array_filter(array_map(
    static fn (string $courier) => strtolower(trim($courier)),
    explode(',', (string) env('RAJAONGKIR_COURIERS', 'jne,sicepat,jnt,tiki,pos,anteraja,ninja'))
)));

return [
    'base_url' => rtrim((string) env('RAJAONGKIR_BASE_URL', 'https://rajaongkir.komerce.id/api/v1'), '/'),
    'api_key' => env('RAJAONGKIR_API_KEY'),
    'timeout' => (int) env('RAJAONGKIR_TIMEOUT', 30),
    'origin_subdistrict_id' => env('RAJAONGKIR_ORIGIN_SUBDISTRICT_ID'),
    'origin_label' => env('RAJAONGKIR_ORIGIN_LABEL'),
    'couriers' => $couriers,
    'cache_ttl_minutes' => (int) env('RAJAONGKIR_CACHE_TTL_MINUTES', 1440),
];

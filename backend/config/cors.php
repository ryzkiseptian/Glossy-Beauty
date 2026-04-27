<?php

$parseOrigins = static function (?string $value): array {
    return array_values(array_filter(array_map(
        static fn (string $origin) => rtrim(trim($origin), '/'),
        explode(',', (string) $value)
    )));
};

$parsePatterns = static function (?string $value): array {
    return array_values(array_filter(array_map(
        static fn (string $pattern) => trim($pattern),
        explode(',', (string) $value)
    )));
};

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_values(array_unique(array_filter([
        ...$parseOrigins(env('CORS_ALLOWED_ORIGINS')),
        rtrim((string) env('FRONTEND_URL', ''), '/'),
        'https://glossybeauty.site',
        'https://www.glossybeauty.site',
        'http://localhost:5173',
        'http://localhost:5174',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:5174',
    ]))),
    'allowed_origins_patterns' => $parsePatterns(env('CORS_ALLOWED_ORIGIN_PATTERNS')),
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => true,
];

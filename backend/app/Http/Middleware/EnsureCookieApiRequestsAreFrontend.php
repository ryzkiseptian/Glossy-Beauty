<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCookieApiRequestsAreFrontend
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->shouldValidate($request)) {
            return $next($request);
        }

        if ($request->header('X-Requested-With') !== 'XMLHttpRequest') {
            return response()->json([
                'message' => 'Cookie-authenticated API requests must come from the official frontend.',
            ], 403);
        }

        if (! $this->hasTrustedOrigin($request)) {
            return response()->json([
                'message' => 'Untrusted request origin.',
            ], 403);
        }

        return $next($request);
    }

    private function shouldValidate(Request $request): bool
    {
        if (! $request->attributes->get('cookie_api_token_authenticated')) {
            return false;
        }

        return ! in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true);
    }

    private function hasTrustedOrigin(Request $request): bool
    {
        $origin = $this->resolveOrigin($request);

        if ($origin === null) {
            return false;
        }

        if (in_array($origin, $this->trustedOrigins($request), true)) {
            return true;
        }

        return $this->matchesTrustedOriginPattern($origin, $request);
    }

    private function resolveOrigin(Request $request): ?string
    {
        $origin = $this->normalizeOrigin($request->headers->get('Origin'));

        if ($origin !== null) {
            return $origin;
        }

        return $this->normalizeRefererOrigin($request->headers->get('Referer'));
    }

    private function trustedOrigins(Request $request): array
    {
        $corsOrigins = config('cors.allowed_origins', []);
        $requestOrigin = $this->normalizeOrigin($request->getSchemeAndHttpHost());

        return array_values(array_unique(array_filter([
            ...array_map([$this, 'normalizeOrigin'], is_array($corsOrigins) ? $corsOrigins : []),
            $requestOrigin,
        ])));
    }

    private function matchesTrustedOriginPattern(string $origin, Request $request): bool
    {
        $patterns = config('cors.allowed_origins_patterns', []);

        foreach (is_array($patterns) ? $patterns : [] as $pattern) {
            if (! is_string($pattern) || trim($pattern) === '') {
                continue;
            }

            $regex = '~' . str_replace('~', '\~', trim($pattern)) . '~u';

            if (@preg_match($regex, $origin) === 1) {
                return true;
            }
        }

        return false;
    }

    private function normalizeOrigin(?string $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = rtrim(trim($value), '/');

        if ($trimmed === '') {
            return null;
        }

        return preg_match('#^https?://#i', $trimmed) ? $trimmed : null;
    }

    private function normalizeRefererOrigin(?string $value): ?string
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        $parts = parse_url($value);

        if (! is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
            return null;
        }

        $origin = $parts['scheme'] . '://' . $parts['host'];

        if (! empty($parts['port'])) {
            $origin .= ':' . $parts['port'];
        }

        return $this->normalizeOrigin($origin);
    }
}

<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class LogAuthRateLimitEvents
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (!$this->shouldTrack($request) || $response->getStatusCode() !== 429) {
            return $response;
        }

        $payload = $response instanceof JsonResponse ? $response->getData(true) : [];

        Log::warning('Auth request rate limited.', [
            'event' => 'auth_rate_limited',
            'method' => $request->method(),
            'path' => '/' . ltrim($request->path(), '/'),
            'route' => $request->route()?->uri(),
            'email' => $this->normalizeEmail($request->input('email')),
            'ip' => $request->ip(),
            'retry_after' => $this->extractRetryAfter($response, $payload),
            'message' => is_array($payload) ? ($payload['message'] ?? null) : null,
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 255),
        ]);

        return $response;
    }

    private function shouldTrack(Request $request): bool
    {
        return $request->is(
            'api/register',
            'api/login',
            'api/verify-otp',
            'api/resend-otp',
            'api/auth/google',
            'api/auth/google/callback'
        );
    }

    private function normalizeEmail(mixed $value): ?string
    {
        if (!is_string($value)) {
            return null;
        }

        $normalized = mb_strtolower(trim($value));

        return $normalized === '' ? null : $normalized;
    }

    private function extractRetryAfter(Response $response, mixed $payload): ?int
    {
        if (is_array($payload) && isset($payload['retry_after']) && is_numeric($payload['retry_after'])) {
            return (int) $payload['retry_after'];
        }

        $header = $response->headers->get('Retry-After');

        return is_numeric($header) ? (int) $header : null;
    }
}

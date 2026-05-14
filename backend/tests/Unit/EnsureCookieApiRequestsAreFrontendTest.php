<?php

namespace Tests\Unit;

use App\Http\Middleware\EnsureCookieApiRequestsAreFrontend;
use Illuminate\Http\Request;
use Tests\TestCase;

class EnsureCookieApiRequestsAreFrontendTest extends TestCase
{
    public function test_cookie_authenticated_write_request_is_rejected_without_frontend_headers(): void
    {
        $request = Request::create('/api/logout', 'POST');
        $request->attributes->set('cookie_api_token_authenticated', true);

        $response = app(EnsureCookieApiRequestsAreFrontend::class)->handle(
            $request,
            fn () => response()->json(['ok' => true])
        );

        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame(
            'Cookie-authenticated API requests must come from the official frontend.',
            $response->getData(true)['message'] ?? null
        );
    }

    public function test_cookie_authenticated_write_request_accepts_trusted_frontend_headers(): void
    {
        $request = Request::create('/api/logout', 'POST');
        $request->headers->set('Origin', 'http://127.0.0.1:5173');
        $request->headers->set('X-Requested-With', 'XMLHttpRequest');
        $request->attributes->set('cookie_api_token_authenticated', true);

        $response = app(EnsureCookieApiRequestsAreFrontend::class)->handle(
            $request,
            fn () => response()->json(['ok' => true])
        );

        $this->assertSame(200, $response->getStatusCode());
        $this->assertTrue($response->getData(true)['ok'] ?? false);
    }

    public function test_cookie_authenticated_write_request_accepts_trusted_origin_pattern(): void
    {
        config()->set('cors.allowed_origins_patterns', ['^https://.*\.vercel\.app$']);

        $request = Request::create('/api/logout', 'POST');
        $request->headers->set('Origin', 'https://glossy-preview-123.vercel.app');
        $request->headers->set('X-Requested-With', 'XMLHttpRequest');
        $request->attributes->set('cookie_api_token_authenticated', true);

        $response = app(EnsureCookieApiRequestsAreFrontend::class)->handle(
            $request,
            fn () => response()->json(['ok' => true])
        );

        $this->assertSame(200, $response->getStatusCode());
        $this->assertTrue($response->getData(true)['ok'] ?? false);
    }
}

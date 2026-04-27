<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class UseCookieApiToken
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->bearerToken()) {
            return $next($request);
        }

        $cookieName = trim((string) env('AUTH_TOKEN_COOKIE_NAME', 'glossy_auth'));
        $cookieToken = $request->cookie($cookieName);

        if (is_string($cookieToken) && trim($cookieToken) !== '') {
            $request->headers->set('Authorization', 'Bearer ' . trim($cookieToken));
        }

        return $next($request);
    }
}

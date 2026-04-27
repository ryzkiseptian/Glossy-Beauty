<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('auth-register', function (Request $request) {
            $email = mb_strtolower(trim((string) $request->input('email', 'guest')));

            return [
                Limit::perMinute(5)->by($request->ip() . '|register|' . $email),
                Limit::perMinute(20)->by($request->ip() . '|register-ip'),
            ];
        });

        RateLimiter::for('auth-login', function (Request $request) {
            $email = mb_strtolower(trim((string) $request->input('email', 'guest')));

            return [
                Limit::perMinute(5)->by($request->ip() . '|login|' . $email),
                Limit::perMinute(20)->by($request->ip() . '|login-ip'),
            ];
        });

        RateLimiter::for('auth-verify-otp', function (Request $request) {
            $email = mb_strtolower(trim((string) $request->input('email', 'guest')));

            return [
                Limit::perMinute(10)->by($request->ip() . '|verify-otp|' . $email),
                Limit::perMinute(30)->by($request->ip() . '|verify-otp-ip'),
            ];
        });

        RateLimiter::for('auth-resend-otp', function (Request $request) {
            $email = mb_strtolower(trim((string) $request->input('email', 'guest')));

            return [
                Limit::perMinute(3)->by($request->ip() . '|resend-otp|' . $email),
                Limit::perMinute(10)->by($request->ip() . '|resend-otp-ip'),
            ];
        });

        RateLimiter::for('auth-google', function (Request $request) {
            return [
                Limit::perMinute(10)->by($request->ip() . '|google-auth'),
                Limit::perMinute(30)->by($request->ip() . '|google-auth-ip'),
            ];
        });
    }
}

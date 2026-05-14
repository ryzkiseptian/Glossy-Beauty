<?php

namespace App\Http\Controllers;

use App\Mail\AuthOtpMail;
use App\Models\User;
use GuzzleHttp\Exception\RequestException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\Cookie;
use Throwable;

class AuthController extends Controller
{
    private const OTP_VERIFY_LOCK_SECONDS = 10;
    private const OTP_TTL_MINUTES = 5;
    private const OTP_SESSION_TTL_MINUTES = 15;
    private const OTP_COOLDOWN_SECONDS = 60;
    private const OTP_MAX_ATTEMPTS = 5;
    private const OTP_LOCKOUT_SECONDS = 300;

    public function register(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $normalizedEmail = $this->normalizeEmail($request->email);
        $existingUser = $this->findUserByEmail($normalizedEmail);

        if ($existingUser) {
            return response()->json([
                'message' => 'Email tidak bisa digunakan. Silakan login atau gunakan email lain.',
            ], 409);
        }

        $user = User::create([
            'name' => $request->name,
            'email' => $normalizedEmail,
            'password' => Hash::make($request->password),
        ]);

        try {
            return $this->sendOtpResponse(
                $user,
                'register',
                'Akun berhasil dibuat. Kode OTP sudah dikirim ke email Anda.',
                201
            );
        } catch (Throwable $exception) {
            try {
                if ($user->exists && is_null($user->email_verified_at)) {
                    $user->delete();
                }
            } catch (Throwable $cleanupException) {
                Log::warning('Failed to cleanup pending user after OTP delivery failure.', [
                    'event' => 'auth_register_cleanup_failed',
                    'email' => $normalizedEmail,
                    'error' => $cleanupException->getMessage(),
                ]);
            }

            throw $exception;
        }
    }

    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $normalizedEmail = $this->normalizeEmail($request->email);
        $user = $this->findUserByEmail($normalizedEmail);
        $invalidLoginMessage = 'Email, password, atau metode login tidak valid.';

        if (!$user || !$user->password || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'message' => $invalidLoginMessage,
            ], 401);
        }

        $intent = $this->shouldTreatAsPendingRegistration($user) ? 'register' : 'login';

        return $this->sendOtpResponse(
            $user,
            $intent,
            $intent === 'register'
                ? 'Akun belum selesai diverifikasi. Kode OTP aktivasi sudah dikirim ulang.'
                : null
        );
    }

    public function verifyOtp(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'code' => 'required|digits:6',
            'request_token' => 'required|string|min:20',
        ]);

        $normalizedEmail = $this->normalizeEmail($request->email);
        $lock = Cache::lock($this->otpVerifyLockKey($normalizedEmail), self::OTP_VERIFY_LOCK_SECONDS);

        $response = $lock->get(function () use ($normalizedEmail, $request) {
            $this->logAuthDebug('OTP verification requested.', [
                'email' => $normalizedEmail,
                'request_token_prefix' => substr((string) $request->request_token, 0, 12),
            ]);

            $lockoutUntil = Cache::get($this->otpLockoutKey($normalizedEmail));
            $otpSession = Cache::get($this->otpSessionKey($normalizedEmail));

            if ($lockoutUntil && $lockoutUntil > now()->timestamp) {
                $retryAfter = $lockoutUntil - now()->timestamp;

                $this->logAuthDebug('OTP blocked by lockout.', [
                    'email' => $normalizedEmail,
                    'retry_after' => $retryAfter,
                ]);

                return response()->json([
                    'message' => "Terlalu banyak percobaan OTP. Coba lagi dalam {$retryAfter} detik.",
                    'retry_after' => $retryAfter,
                ], 429);
            }

            if (
                !is_array($otpSession)
                || !isset($otpSession['request_token'])
                || !hash_equals((string) $otpSession['request_token'], (string) $request->request_token)
            ) {
                $this->logAuthDebug('OTP request token mismatch.', [
                    'email' => $normalizedEmail,
                    'has_session' => is_array($otpSession),
                ]);

                return response()->json([
                    'message' => 'Sesi verifikasi tidak valid. Silakan mulai login lagi.',
                ], 419);
            }

            $cachedOtp = Cache::get($this->otpPayloadKey($normalizedEmail));

            if (!$cachedOtp || !isset($cachedOtp['hash'], $cachedOtp['expires_at'])) {
                $this->logAuthDebug('OTP payload missing.', [
                    'email' => $normalizedEmail,
                ]);

                return response()->json([
                    'message' => 'Kode OTP sudah kedaluwarsa. Silakan kirim ulang OTP.',
                ], 410);
            }

            if ($cachedOtp['expires_at'] < now()->timestamp) {
                Cache::forget($this->otpPayloadKey($normalizedEmail));
                Cache::forget($this->otpAttemptsKey($normalizedEmail));
                Cache::forget($this->otpLockoutKey($normalizedEmail));

                $this->logAuthDebug('OTP expired before verification.', [
                    'email' => $normalizedEmail,
                    'expired_at' => $cachedOtp['expires_at'],
                ]);

                return response()->json([
                    'message' => 'Kode OTP sudah kedaluwarsa. Silakan kirim ulang OTP.',
                ], 410);
            }

            if (!Hash::check((string) $request->code, $cachedOtp['hash'])) {
                $attempts = (int) Cache::get($this->otpAttemptsKey($normalizedEmail), 0) + 1;
                Cache::put(
                    $this->otpAttemptsKey($normalizedEmail),
                    $attempts,
                    now()->addMinutes(self::OTP_TTL_MINUTES)
                );

                $this->logAuthDebug('OTP code mismatch.', [
                    'email' => $normalizedEmail,
                    'attempts' => $attempts,
                ]);

                if ($attempts >= self::OTP_MAX_ATTEMPTS) {
                    $lockoutUntil = now()->addSeconds(self::OTP_LOCKOUT_SECONDS)->timestamp;
                    Cache::put(
                        $this->otpLockoutKey($normalizedEmail),
                        $lockoutUntil,
                        now()->addSeconds(self::OTP_LOCKOUT_SECONDS)
                    );

                    return response()->json([
                        'message' => 'Terlalu banyak percobaan OTP. Coba lagi dalam ' . self::OTP_LOCKOUT_SECONDS . ' detik.',
                        'retry_after' => self::OTP_LOCKOUT_SECONDS,
                    ], 429);
                }

                return response()->json([
                    'message' => 'Kode OTP salah. Coba lagi atau kirim ulang OTP baru.',
                ], 401);
            }

            $user = $this->findUserByEmail($normalizedEmail);
            $intent = (string) ($otpSession['intent'] ?? 'login');

            if (!$user) {
                $this->clearOtpState($normalizedEmail);

                return response()->json([
                    'message' => 'User tidak ditemukan',
                ], 404);
            }

            if ($intent === 'register' && is_null($user->email_verified_at)) {
                $user->forceFill([
                    'email_verified_at' => now(),
                ])->save();
            }

            $this->deleteExpiredTokens($user->id);

            $token = $user->createToken(
                'auth_token',
                ['*'],
                now()->addMinutes($this->authCookieTtlMinutes())
            )->plainTextToken;

            $this->logAuthDebug('OTP verified and Sanctum token created.', [
                'email' => $normalizedEmail,
                'user_id' => $user->id,
            ]);

            $this->clearOtpState($normalizedEmail);

            $responsePayload = [
                'message' => $intent === 'register'
                    ? 'Akun berhasil diverifikasi dan login berhasil'
                    : 'Login berhasil',
                'user' => $user->fresh(),
            ];

            if ($this->shouldExposeDebugOtp()) {
                $responsePayload['token'] = $token;
            }

            return response()
                ->json($responsePayload)
                ->cookie($this->makeAuthTokenCookie($token));
        });

        if ($response instanceof \Symfony\Component\HttpFoundation\Response) {
            return $response;
        }

        return response()->json([
            'message' => 'Verifikasi OTP sedang diproses. Silakan coba lagi sebentar.',
        ], 429);
    }

    public function resendOtp(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'request_token' => 'required|string|min:20',
        ]);

        $normalizedEmail = $this->normalizeEmail($request->email);
        $otpSession = Cache::get($this->otpSessionKey($normalizedEmail));

        if (
            !is_array($otpSession)
            || !isset($otpSession['request_token'])
            || !hash_equals((string) $otpSession['request_token'], (string) $request->request_token)
        ) {
            return response()->json([
                'message' => 'Sesi verifikasi tidak valid. Silakan mulai login lagi.',
            ], 419);
        }

        $user = $this->findUserByEmail($normalizedEmail);

        if (!$user) {
            return response()->json([
                'message' => 'User tidak ditemukan',
            ], 404);
        }

        return $this->sendOtpResponse($user, (string) ($otpSession['intent'] ?? 'login'));
    }

    public function logout(Request $request)
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()
            ->json([
                'message' => 'Logout berhasil',
            ])
            ->withCookie($this->forgetAuthTokenCookie());
    }

    public function me(Request $request)
    {
        return response()->json($request->user());
    }

    public function updateProfile(Request $request)
    {
        $data = $request->validate([
            'nama' => 'required|string|max:255',
            'no_telepon' => 'nullable|string|max:50',
            'alamat' => 'nullable|string|max:2000',
            'kota' => 'nullable|string|max:255',
            'kode_pos' => 'nullable|string|max:20',
            'kecamatan' => 'nullable|string|max:255',
            'kelurahan' => 'nullable|string|max:255',
        ]);

        $user = $request->user();
        $user->update([
            'name' => $data['nama'],
            'no_telepon' => $data['no_telepon'] ?? null,
            'alamat' => $data['alamat'] ?? null,
            'kota' => $data['kota'] ?? null,
            'kode_pos' => $data['kode_pos'] ?? null,
            'kecamatan' => $data['kecamatan'] ?? null,
            'kelurahan' => $data['kelurahan'] ?? null,
        ]);

        return response()->json([
            'message' => 'Profil berhasil diperbarui',
            'user' => $user->fresh(),
        ]);
    }

    public function googleRedirect()
    {
        return Socialite::driver('google')->stateless()->redirect();
    }

    public function googleCallback()
    {
        try {
            $googleUser = Socialite::driver('google')->stateless()->user();

            $email = $googleUser->getEmail() ?? $googleUser->getId() . '@google.com';
            $normalizedEmail = $this->normalizeEmail($email);

            $user = $this->findUserByEmail($normalizedEmail);

            if ($user) {
                $updates = [];

                if (!$user->google_id) {
                    $updates['google_id'] = $googleUser->getId();
                }

                if (!$user->avatar) {
                    $updates['avatar'] = $googleUser->getAvatar();
                }

                if (is_null($user->email_verified_at)) {
                    $updates['email_verified_at'] = now();
                }

                if ($updates !== []) {
                    $user->update($updates);
                }
            } else {
                $user = User::create([
                    'name' => $googleUser->getName(),
                    'email' => $normalizedEmail,
                    'google_id' => $googleUser->getId(),
                    'avatar' => $googleUser->getAvatar(),
                    'email_verified_at' => now(),
                    'password' => null,
                ]);
            }

            return $this->googleOtpRedirect($user);
        } catch (Throwable $e) {
            Log::error('Google login failed.', [
                'event' => 'auth_google_login_failed',
                'message' => $e->getMessage(),
                'oauth_error' => $this->extractGoogleOauthError($e),
                'oauth_error_description' => $this->extractGoogleOauthErrorDescription($e),
                'error_code' => $this->resolveGoogleLoginErrorCode($e),
                'redirect_uri' => config('services.google.redirect'),
            ]);

            return redirect()->to($this->frontendLoginUrl([
                'error' => $this->resolveGoogleLoginErrorCode($e),
            ]));
        }
    }

    private function sendOtpResponse(
        User $user,
        string $intent = 'login',
        ?string $successMessage = null,
        int $successStatus = 200
    ) {
        $otpStatus = $this->dispatchOtp($user, $intent);

        if (!$otpStatus['sent']) {
            $response = [
                'message' => "OTP sudah dikirim. Coba lagi dalam {$otpStatus['retry_after']} detik.",
                'step' => 'otp_required',
                'email' => $otpStatus['email'],
                'retry_after' => $otpStatus['retry_after'],
                'request_token' => $otpStatus['request_token'],
                'intent' => $otpStatus['intent'],
            ];

            if ($this->shouldExposeDebugOtp() && !empty($otpStatus['otp_preview'])) {
                $response['otp_preview'] = $otpStatus['otp_preview'];
            }

            return response()->json($response, 429);
        }

        $response = [
            'message' => $successMessage ?: 'OTP dikirim ke email Anda',
            'step' => 'otp_required',
            'email' => $otpStatus['email'],
            'retry_after' => self::OTP_COOLDOWN_SECONDS,
            'request_token' => $otpStatus['request_token'],
            'intent' => $otpStatus['intent'],
        ];

        if ($this->shouldExposeDebugOtp() && !empty($otpStatus['otp_preview'])) {
            $response['otp_preview'] = $otpStatus['otp_preview'];
        }

        return response()->json($response, $successStatus);
    }

    private function googleOtpRedirect(User $user)
    {
        $otpStatus = $this->dispatchOtp($user);

        return redirect()->to($this->frontendLoginUrl([
            'step' => 'otp',
            'email' => $otpStatus['email'],
            'retry_after' => $otpStatus['sent'] ? null : $otpStatus['retry_after'],
            'error' => $otpStatus['sent'] ? null : 'otp_cooldown',
            'request_token' => $otpStatus['request_token'],
            'intent' => $otpStatus['intent'],
            'otp_preview' => $this->shouldExposeDebugOtp() ? ($otpStatus['otp_preview'] ?? null) : null,
        ]));
    }

    private function dispatchOtp(User $user, string $intent = 'login'): array
    {
        $normalizedEmail = $this->normalizeEmail($user->email);
        $cachedOtp = Cache::get($this->otpPayloadKey($normalizedEmail));
        $otpSession = Cache::get($this->otpSessionKey($normalizedEmail));
        $retryAfter = $this->otpRetryAfter($normalizedEmail);

        if ($retryAfter > 0 && $this->hasUsableOtpState($cachedOtp, $otpSession)) {
            return [
                'sent' => false,
                'email' => $user->email,
                'retry_after' => $retryAfter,
                'request_token' => is_array($otpSession) ? (string) ($otpSession['request_token'] ?? '') : '',
                'intent' => is_array($otpSession) ? (string) ($otpSession['intent'] ?? $intent) : $intent,
                'otp_preview' => $this->shouldExposeDebugOtp() && is_array($otpSession)
                    ? (string) ($otpSession['otp_preview'] ?? '')
                    : '',
            ];
        }

        if ($retryAfter > 0) {
            $this->logAuthDebug('OTP cooldown found incomplete state. Regenerating OTP session.', [
                'email' => $normalizedEmail,
                'has_payload' => is_array($cachedOtp),
                'has_session' => is_array($otpSession),
            ]);
        }

        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expiresAt = now()->addMinutes(self::OTP_TTL_MINUTES);
        $requestToken = Str::random(64);

        Cache::put($this->otpPayloadKey($normalizedEmail), [
            'hash' => Hash::make($otp),
            'expires_at' => $expiresAt->timestamp,
        ], $expiresAt);

        $otpSessionPayload = [
            'request_token' => $requestToken,
            'intent' => $intent,
        ];

        if ($this->shouldExposeDebugOtp()) {
            $otpSessionPayload['otp_preview'] = $otp;
        }

        Cache::put($this->otpSessionKey($normalizedEmail), $otpSessionPayload, now()->addMinutes(self::OTP_SESSION_TTL_MINUTES));

        Cache::put(
            $this->otpCooldownKey($normalizedEmail),
            now()->addSeconds(self::OTP_COOLDOWN_SECONDS)->timestamp,
            now()->addSeconds(self::OTP_COOLDOWN_SECONDS)
        );

        Cache::forget($this->otpAttemptsKey($normalizedEmail));
        Cache::forget($this->otpLockoutKey($normalizedEmail));

        try {
            Mail::to($user->email)->queue(
                new AuthOtpMail($otp, $intent, self::OTP_TTL_MINUTES)
            );
        } catch (Throwable $exception) {
            $this->clearOtpState($normalizedEmail);

            Log::error('OTP mail delivery failed.', [
                'event' => 'auth_otp_mail_failed',
                'email' => $user->email,
                'intent' => $intent,
                'message' => $exception->getMessage(),
            ]);

            throw $exception;
        }

        if ($this->shouldExposeDebugOtp()) {
            Log::debug('Local OTP generated.', [
                'email' => $user->email,
                'otp' => $otp,
                'intent' => $intent,
            ]);
        }

        return [
            'sent' => true,
            'email' => $user->email,
            'retry_after' => 0,
            'request_token' => $requestToken,
            'intent' => $intent,
            'otp_preview' => $otp,
        ];
    }

    private function clearOtpState(string $normalizedEmail): void
    {
        Cache::forget($this->otpPayloadKey($normalizedEmail));
        Cache::forget($this->otpSessionKey($normalizedEmail));
        Cache::forget($this->otpCooldownKey($normalizedEmail));
        Cache::forget($this->otpAttemptsKey($normalizedEmail));
        Cache::forget($this->otpLockoutKey($normalizedEmail));
    }

    private function otpRetryAfter(string $normalizedEmail): int
    {
        $cooldownUntil = Cache::get($this->otpCooldownKey($normalizedEmail));

        if (!$cooldownUntil || $cooldownUntil <= now()->timestamp) {
            return 0;
        }

        return $cooldownUntil - now()->timestamp;
    }

    private function hasUsableOtpState(mixed $cachedOtp, mixed $otpSession): bool
    {
        return is_array($cachedOtp)
            && isset($cachedOtp['hash'], $cachedOtp['expires_at'])
            && (int) $cachedOtp['expires_at'] > now()->timestamp
            && is_array($otpSession)
            && !blank($otpSession['request_token'] ?? null);
    }

    private function shouldTreatAsPendingRegistration(User $user): bool
    {
        return !$user->google_id && !blank($user->password) && is_null($user->email_verified_at);
    }

    private function otpPayloadKey(string $normalizedEmail): string
    {
        return 'otp_payload_' . sha1($normalizedEmail);
    }

    private function otpCooldownKey(string $normalizedEmail): string
    {
        return 'otp_cooldown_' . sha1($normalizedEmail);
    }

    private function otpSessionKey(string $normalizedEmail): string
    {
        return 'otp_session_' . sha1($normalizedEmail);
    }

    private function otpAttemptsKey(string $normalizedEmail): string
    {
        return 'otp_attempts_' . sha1($normalizedEmail);
    }

    private function otpLockoutKey(string $normalizedEmail): string
    {
        return 'otp_lockout_' . sha1($normalizedEmail);
    }

    private function otpVerifyLockKey(string $normalizedEmail): string
    {
        return 'otp_verify_lock_' . sha1($normalizedEmail);
    }

    private function normalizeEmail(string $email): string
    {
        return Str::lower(trim($email));
    }

    private function findUserByEmail(string $email): ?User
    {
        return User::whereRaw('LOWER(email) = ?', [$this->normalizeEmail($email)])->first();
    }

    private function frontendLoginUrl(array $params = []): string
    {
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://127.0.0.1:5173'), '/');
        $query = http_build_query(array_filter(
            $params,
            static fn ($value) => $value !== null && $value !== ''
        ));

        return $query === ''
            ? $frontendUrl . '/login'
            : $frontendUrl . '/login?' . $query;
    }

    private function shouldExposeDebugOtp(): bool
    {
        return app()->environment('local') && config('app.debug');
    }

    private function authCookieName(): string
    {
        return trim((string) env('AUTH_TOKEN_COOKIE_NAME', 'glossy_auth')) ?: 'glossy_auth';
    }

    private function authCookieDomain(): ?string
    {
        $domain = trim((string) env('AUTH_COOKIE_DOMAIN', ''));

        return $domain !== '' ? $domain : null;
    }

    private function authCookieSameSite(): string
    {
        $sameSite = strtolower(trim((string) env('AUTH_COOKIE_SAME_SITE', 'lax')));

        return in_array($sameSite, ['lax', 'strict', 'none'], true) ? $sameSite : 'lax';
    }

    private function authCookieSecure(): bool
    {
        $configured = env('AUTH_COOKIE_SECURE');

        if ($configured === null || $configured === '') {
            return app()->environment('production') || $this->authCookieSameSite() === 'none';
        }

        return filter_var($configured, FILTER_VALIDATE_BOOL);
    }

    private function authCookieTtlMinutes(): int
    {
        return max(1, (int) env('AUTH_TOKEN_TTL_MINUTES', 43200));
    }

    private function deleteExpiredTokens(int $userId): void
    {
        PersonalAccessToken::query()
            ->where('tokenable_type', User::class)
            ->where('tokenable_id', $userId)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())
            ->delete();
    }

    private function makeAuthTokenCookie(string $token): Cookie
    {
        return cookie()->make(
            $this->authCookieName(),
            $token,
            $this->authCookieTtlMinutes(),
            '/',
            $this->authCookieDomain(),
            $this->authCookieSecure(),
            true,
            false,
            $this->authCookieSameSite(),
        );
    }

    private function forgetAuthTokenCookie(): Cookie
    {
        return cookie()->forget(
            $this->authCookieName(),
            '/',
            $this->authCookieDomain(),
        );
    }

    private function logAuthDebug(string $message, array $context = []): void
    {
        if (!$this->shouldExposeDebugOtp()) {
            return;
        }

        Log::debug($message, $context);
    }

    private function resolveGoogleLoginErrorCode(Throwable $exception): string
    {
        $oauthError = $this->extractGoogleOauthError($exception);

        return match ($oauthError) {
            'invalid_grant' => 'google_invalid_grant',
            'invalid_client' => 'google_invalid_client',
            'redirect_uri_mismatch' => 'google_redirect_mismatch',
            'access_denied' => 'google_access_denied',
            default => 'google_login_failed',
        };
    }

    private function extractGoogleOauthError(Throwable $exception): ?string
    {
        $payload = $this->extractGoogleOauthPayload($exception);

        return is_array($payload) ? ($payload['error'] ?? null) : null;
    }

    private function extractGoogleOauthErrorDescription(Throwable $exception): ?string
    {
        $payload = $this->extractGoogleOauthPayload($exception);

        return is_array($payload) ? ($payload['error_description'] ?? null) : null;
    }

    private function extractGoogleOauthPayload(Throwable $exception): ?array
    {
        if (!$exception instanceof RequestException || !$exception->hasResponse()) {
            return null;
        }

        $body = (string) $exception->getResponse()->getBody();
        $decoded = json_decode($body, true);

        return is_array($decoded) ? $decoded : null;
    }
}

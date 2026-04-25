<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Laravel\Socialite\Facades\Socialite;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;

class AuthController extends Controller
{
    private const OTP_TTL_MINUTES = 5;
    private const OTP_COOLDOWN_SECONDS = 60;
    private const OTP_MAX_ATTEMPTS = 5;
    private const OTP_LOCKOUT_SECONDS = 300;

    // =========================
    // REGISTER
    // =========================
public function register(Request $request)
{
    $request->validate([
        'name'     => 'required|string|max:255',
        'email'    => 'required|email',
        'password' => 'required|min:6',
    ]);

    $normalizedEmail = $this->normalizeEmail($request->email);

    // cek email duplicate
    $existingUser = $this->findUserByEmail($normalizedEmail);

    if ($existingUser) {
        return response()->json([
            'message' => 'Email sudah terdaftar, silakan login'
        ], 409);
    }

    $user = User::create([
        'name'     => $request->name,
        'email'    => $normalizedEmail,
        'password' => Hash::make($request->password),
    ]);

    $token = $user->createToken('auth_token')->plainTextToken;

    return response()->json([
        'message' => 'Register berhasil',
        'user'    => $user,
        'token'   => $token,
    ], 201);
}

    // =========================
    // LOGIN MANUAL
    // =========================
public function login(Request $request)
{
    $request->validate([
        'email'    => 'required|email',
        'password' => 'required',
    ]);

    $normalizedEmail = $this->normalizeEmail($request->email);
    $user = $this->findUserByEmail($normalizedEmail);

    if (!$user) {
        return response()->json([
            'message' => 'User tidak ditemukan'
        ], 404);
    }

    // ❗ akun Google tidak punya password
    if (!$user->password) {
        return response()->json([
            'message' => 'Akun ini terdaftar dengan Google. Gunakan login Google.'
        ], 400);
    }

    if (!Hash::check($request->password, $user->password)) {
        return response()->json([
            'message' => 'Email atau password salah'
        ], 401);
    }

    return $this->sendOtpResponse($user);
}


public function verifyOtp(Request $request)
{
    $request->validate([
        'email' => 'required|email',
        'code'  => 'required|digits:6'
    ]);

    $normalizedEmail = $this->normalizeEmail($request->email);
    $lockoutUntil = Cache::get($this->otpLockoutKey($normalizedEmail));

    if ($lockoutUntil && $lockoutUntil > now()->timestamp) {
        $retryAfter = $lockoutUntil - now()->timestamp;

        return response()->json([
            'message' => "Terlalu banyak percobaan OTP. Coba lagi dalam {$retryAfter} detik.",
            'retry_after' => $retryAfter,
        ], 429);
    }

    $cachedOtp = Cache::get($this->otpPayloadKey($normalizedEmail));

    if (!$cachedOtp || !isset($cachedOtp['hash'], $cachedOtp['expires_at'])) {
        return response()->json([
            'message' => 'OTP salah / expired'
        ], 401);
    }

    if ($cachedOtp['expires_at'] < now()->timestamp) {
        $this->clearOtpState($normalizedEmail);

        return response()->json([
            'message' => 'OTP salah / expired'
        ], 401);
    }

    if (!Hash::check((string) $request->code, $cachedOtp['hash'])) {
        $attempts = (int) Cache::get($this->otpAttemptsKey($normalizedEmail), 0) + 1;
        Cache::put(
            $this->otpAttemptsKey($normalizedEmail),
            $attempts,
            now()->addMinutes(self::OTP_TTL_MINUTES)
        );

        if ($attempts >= self::OTP_MAX_ATTEMPTS) {
            $lockoutUntil = now()->addSeconds(self::OTP_LOCKOUT_SECONDS)->timestamp;
            Cache::put(
                $this->otpLockoutKey($normalizedEmail),
                $lockoutUntil,
                now()->addSeconds(self::OTP_LOCKOUT_SECONDS)
            );

            return response()->json([
                'message' => "Terlalu banyak percobaan OTP. Coba lagi dalam " . self::OTP_LOCKOUT_SECONDS . " detik.",
                'retry_after' => self::OTP_LOCKOUT_SECONDS,
            ], 429);
        }

        return response()->json([
            'message' => 'OTP salah / expired'
        ], 401);
    }

    $user = $this->findUserByEmail($normalizedEmail);

    if (!$user) {
        $this->clearOtpState($normalizedEmail);

        return response()->json([
            'message' => 'User tidak ditemukan'
        ], 404);
    }

    $token = $user->createToken('auth_token')->plainTextToken;

    $this->clearOtpState($normalizedEmail);

    return response()->json([
        'message' => 'Login berhasil',
        'user' => $user,
        'token' => $token
    ]);
}

public function resendOtp(Request $request)
{
    $request->validate([
        'email' => 'required|email',
    ]);

    $user = $this->findUserByEmail($this->normalizeEmail($request->email));

    if (!$user) {
        return response()->json([
            'message' => 'User tidak ditemukan'
        ], 404);
    }

    return $this->sendOtpResponse($user);
}

    // =========================
    // LOGOUT
    // =========================
    public function logout(Request $request)
    {
        $request->user()->tokens()->delete();

        return response()->json([
            'message' => 'Logout berhasil'
        ]);
    }

    // =========================
    // GET USER LOGIN
    // =========================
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
        ]);

        $user = $request->user();
        $user->update([
            'name' => $data['nama'],
            'no_telepon' => $data['no_telepon'] ?? null,
            'alamat' => $data['alamat'] ?? null,
        ]);

        return response()->json([
            'message' => 'Profil berhasil diperbarui',
            'user' => $user->fresh(),
        ]);
    }

    // =========================
    // GOOGLE REDIRECT
    // =========================
    public function googleRedirect()
    {
        return Socialite::driver('google')->stateless()->redirect();
    }

    // =========================
    // GOOGLE CALLBACK
    // =========================
   public function googleCallback()
{
    try {
        $googleUser = Socialite::driver('google')->stateless()->user();

        $email = $googleUser->getEmail() ?? $googleUser->getId() . '@google.com';
        $normalizedEmail = $this->normalizeEmail($email);

        $user = $this->findUserByEmail($normalizedEmail);

        if ($user) {
            if (!$user->google_id) {
                $user->update([
                    'google_id' => $googleUser->getId(),
                    'avatar'    => $googleUser->getAvatar(),
                ]);
            }
        } else {
            $user = User::create([
                'name'      => $googleUser->getName(),
                'email'     => $normalizedEmail,
                'google_id' => $googleUser->getId(),
                'avatar'    => $googleUser->getAvatar(),
                'password'  => null,
            ]);
        }

        return $this->googleOtpRedirect($user);

    } catch (\Exception $e) {
        return redirect()->to($this->frontendCallbackUrl() . '?error=google_login_failed');
    }
  }

    private function sendOtpResponse(User $user)
    {
        $otpStatus = $this->dispatchOtp($user);

        if (!$otpStatus['sent']) {
            return response()->json([
                'message' => "OTP sudah dikirim. Coba lagi dalam {$otpStatus['retry_after']} detik.",
                'step' => 'otp_required',
                'email' => $otpStatus['email'],
                'retry_after' => $otpStatus['retry_after'],
            ], 429);
        }

        return response()->json([
            'message' => 'OTP dikirim ke email Anda',
            'step' => 'otp_required',
            'email' => $otpStatus['email']
        ]);
    }

    private function googleOtpRedirect(User $user)
    {
        $otpStatus = $this->dispatchOtp($user);
        $query = http_build_query([
            'step' => 'otp_required',
            'email' => $otpStatus['email'],
            'retry_after' => $otpStatus['sent'] ? null : $otpStatus['retry_after'],
            'error' => $otpStatus['sent'] ? null : 'otp_cooldown',
        ]);

        return redirect()->to($this->frontendCallbackUrl() . '?' . $query);
    }

    private function dispatchOtp(User $user): array
    {
        $normalizedEmail = $this->normalizeEmail($user->email);
        $retryAfter = $this->otpRetryAfter($normalizedEmail);

        if ($retryAfter > 0) {
            return [
                'sent' => false,
                'email' => $user->email,
                'retry_after' => $retryAfter,
            ];
        }

        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expiresAt = now()->addMinutes(self::OTP_TTL_MINUTES);

        Cache::put($this->otpPayloadKey($normalizedEmail), [
            'hash' => Hash::make($otp),
            'expires_at' => $expiresAt->timestamp,
        ], $expiresAt);

        Cache::put(
            $this->otpCooldownKey($normalizedEmail),
            now()->addSeconds(self::OTP_COOLDOWN_SECONDS)->timestamp,
            now()->addSeconds(self::OTP_COOLDOWN_SECONDS)
        );

        Cache::forget($this->otpAttemptsKey($normalizedEmail));
        Cache::forget($this->otpLockoutKey($normalizedEmail));

        Mail::raw("Kode OTP kamu: {$otp}", function ($msg) use ($user) {
            $msg->to($user->email)->subject('OTP Login');
        });

        return [
            'sent' => true,
            'email' => $user->email,
            'retry_after' => 0,
        ];
    }

    private function clearOtpState(string $normalizedEmail): void
    {
        Cache::forget($this->otpPayloadKey($normalizedEmail));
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

    private function otpPayloadKey(string $normalizedEmail): string
    {
        return 'otp_payload_' . sha1($normalizedEmail);
    }

    private function otpCooldownKey(string $normalizedEmail): string
    {
        return 'otp_cooldown_' . sha1($normalizedEmail);
    }

    private function otpAttemptsKey(string $normalizedEmail): string
    {
        return 'otp_attempts_' . sha1($normalizedEmail);
    }

    private function otpLockoutKey(string $normalizedEmail): string
    {
        return 'otp_lockout_' . sha1($normalizedEmail);
    }

    private function normalizeEmail(string $email): string
    {
        return Str::lower(trim($email));
    }

    private function findUserByEmail(string $email): ?User
    {
        return User::whereRaw('LOWER(email) = ?', [$this->normalizeEmail($email)])->first();
    }

    private function frontendCallbackUrl(): string
    {
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/');

        return $frontendUrl . '/auth/callback';
    }
}

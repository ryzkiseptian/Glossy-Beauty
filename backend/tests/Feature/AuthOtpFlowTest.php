<?php

namespace Tests\Feature;

use App\Mail\AuthOtpMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthOtpFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_returns_otp_step_with_request_token(): void
    {
        Mail::fake();

        $response = $this->postJson('/api/register', [
            'name' => 'OTP Tester',
            'email' => 'otp@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('step', 'otp_required')
            ->assertJsonPath('email', 'otp@example.com')
            ->assertJsonPath('intent', 'register');

        $payload = $response->json();

        $this->assertIsString($payload['request_token'] ?? null);
        $this->assertTrue(strlen((string) $payload['request_token']) >= 20);
        $this->assertDatabaseHas('users', ['email' => 'otp@example.com']);
        $this->assertDatabaseHas('users', [
            'email' => 'otp@example.com',
            'email_verified_at' => null,
        ]);
    }

    public function test_register_duplicate_email_uses_generic_message(): void
    {
        User::factory()->create([
            'email' => 'otp@example.com',
        ]);

        $this->postJson('/api/register', [
            'name' => 'OTP Tester',
            'email' => 'otp@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])
            ->assertStatus(409)
            ->assertJsonPath('message', 'Email tidak bisa digunakan. Silakan login atau gunakan email lain.');
    }

    public function test_register_rolls_back_pending_user_when_otp_delivery_fails(): void
    {
        Mail::shouldReceive('to')
            ->once()
            ->andReturn(new class {
                public function queue($mailable): void
                {
                    if (! $mailable instanceof AuthOtpMail) {
                        throw new \RuntimeException('Unexpected mailable instance.');
                    }

                    throw new \RuntimeException('SMTP unavailable');
                }
            });

        $this->postJson('/api/register', [
            'name' => 'OTP Tester',
            'email' => 'otp-failed@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(500);

        $this->assertDatabaseMissing('users', [
            'email' => 'otp-failed@example.com',
        ]);
    }

    public function test_verify_otp_succeeds_with_valid_cached_code(): void
    {
        $user = User::factory()->create([
            'email' => 'verify@example.com',
            'password' => Hash::make('password123'),
        ]);

        Cache::put($this->otpPayloadKey($user->email), [
            'hash' => Hash::make('123456'),
            'expires_at' => now()->addMinutes(5)->timestamp,
        ], now()->addMinutes(5));

        Cache::put($this->otpSessionKey($user->email), [
            'request_token' => 'valid-request-token-1234567890',
            'intent' => 'login',
        ], now()->addMinutes(15));

        $response = $this->postJson('/api/verify-otp', [
            'email' => $user->email,
            'code' => '123456',
            'request_token' => 'valid-request-token-1234567890',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('message', 'Login berhasil')
            ->assertJsonPath('user.email', $user->email)
            ->assertCookie('glossy_auth');

        $authCookie = collect($response->headers->getCookies())
            ->first(fn ($cookie) => $cookie->getName() === 'glossy_auth');

        $this->assertNotNull($authCookie);
        $this->assertNotEmpty($authCookie->getValue());
        $this->assertNull(Cache::get($this->otpPayloadKey($user->email)));
        $this->assertNull(Cache::get($this->otpSessionKey($user->email)));
    }

    public function test_verified_otp_token_can_access_me_endpoint(): void
    {
        $user = User::factory()->create([
            'email' => 'token-check@example.com',
            'password' => Hash::make('password123'),
        ]);

        Cache::put($this->otpPayloadKey($user->email), [
            'hash' => Hash::make('123456'),
            'expires_at' => now()->addMinutes(5)->timestamp,
        ], now()->addMinutes(5));

        Cache::put($this->otpSessionKey($user->email), [
            'request_token' => 'token-check-request-1234567890',
            'intent' => 'login',
        ], now()->addMinutes(15));

        $verifyResponse = $this->postJson('/api/verify-otp', [
            'email' => $user->email,
            'code' => '123456',
            'request_token' => 'token-check-request-1234567890',
        ]);

        $verifyResponse->assertCookie('glossy_auth');

        $authCookie = collect($verifyResponse->headers->getCookies())
            ->first(fn ($cookie) => $cookie->getName() === 'glossy_auth');

        $this->assertNotNull($authCookie);
        $this->assertNotEmpty($authCookie->getValue());

        $this->withHeader('Authorization', 'Bearer ' . $authCookie->getValue())
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('email', $user->email);
    }

    public function test_verify_register_otp_marks_email_as_verified(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'activate@example.com',
            'password' => Hash::make('password123'),
        ]);

        Cache::put($this->otpPayloadKey($user->email), [
            'hash' => Hash::make('123456'),
            'expires_at' => now()->addMinutes(5)->timestamp,
        ], now()->addMinutes(5));

        Cache::put($this->otpSessionKey($user->email), [
            'request_token' => 'register-request-token-1234567890',
            'intent' => 'register',
        ], now()->addMinutes(15));

        $this->postJson('/api/verify-otp', [
            'email' => $user->email,
            'code' => '123456',
            'request_token' => 'register-request-token-1234567890',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Akun berhasil diverifikasi dan login berhasil');

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_expired_otp_returns_410_and_resend_can_continue_same_session(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'expired@example.com',
            'password' => Hash::make('password123'),
        ]);

        Cache::put($this->otpPayloadKey($user->email), [
            'hash' => Hash::make('123456'),
            'expires_at' => now()->subMinute()->timestamp,
        ], now()->addMinute());

        Cache::put($this->otpSessionKey($user->email), [
            'request_token' => 'expired-request-token-1234567890',
            'intent' => 'login',
        ], now()->addMinutes(15));

        $verifyResponse = $this->postJson('/api/verify-otp', [
            'email' => $user->email,
            'code' => '123456',
            'request_token' => 'expired-request-token-1234567890',
        ]);

        $verifyResponse
            ->assertStatus(410)
            ->assertJsonPath('message', 'Kode OTP sudah kedaluwarsa. Silakan kirim ulang OTP.');

        $this->assertNull(Cache::get($this->otpPayloadKey($user->email)));
        $this->assertSame(
            'expired-request-token-1234567890',
            Cache::get($this->otpSessionKey($user->email))['request_token'] ?? null
        );

        $resendResponse = $this->postJson('/api/resend-otp', [
            'email' => $user->email,
            'request_token' => 'expired-request-token-1234567890',
        ]);

        $resendResponse
            ->assertOk()
            ->assertJsonPath('step', 'otp_required')
            ->assertJsonPath('email', $user->email)
            ->assertJsonPath('intent', 'login');

        $this->assertIsString($resendResponse->json('request_token'));
        $this->assertTrue(strlen((string) $resendResponse->json('request_token')) >= 20);
        $this->assertNotSame(
            'expired-request-token-1234567890',
            $resendResponse->json('request_token')
        );
    }

    public function test_verify_otp_rejects_invalid_request_token(): void
    {
        $user = User::factory()->create([
            'email' => 'invalid-token@example.com',
            'password' => Hash::make('password123'),
        ]);

        Cache::put($this->otpSessionKey($user->email), [
            'request_token' => 'actual-request-token-1234567890',
            'intent' => 'login',
        ], now()->addMinutes(15));

        $response = $this->postJson('/api/verify-otp', [
            'email' => $user->email,
            'code' => '123456',
            'request_token' => 'wrong-request-token-1234567890',
        ]);

        $response
            ->assertStatus(419)
            ->assertJsonPath('message', 'Sesi verifikasi tidak valid. Silakan mulai login lagi.');
    }

    public function test_new_login_otp_rotates_request_token_and_invalidates_previous_otp_session(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'rotate@example.com',
            'password' => Hash::make('password123'),
        ]);

        $firstResponse = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ]);

        $firstResponse
            ->assertOk()
            ->assertJsonPath('step', 'otp_required');

        $firstToken = $firstResponse->json('request_token');

        $this->travel(61)->seconds();

        $secondResponse = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ]);

        $secondResponse
            ->assertOk()
            ->assertJsonPath('step', 'otp_required');

        $secondToken = $secondResponse->json('request_token');

        $this->assertNotSame($firstToken, $secondToken);

        $this->postJson('/api/verify-otp', [
            'email' => $user->email,
            'code' => '000000',
            'request_token' => $firstToken,
        ])
            ->assertStatus(419)
            ->assertJsonPath('message', 'Sesi verifikasi tidak valid. Silakan mulai login lagi.');
    }

    public function test_login_for_unverified_registered_user_continues_register_intent(): void
    {
        Mail::fake();

        $user = User::factory()->unverified()->create([
            'email' => 'pending-activation@example.com',
            'password' => Hash::make('password123'),
            'google_id' => null,
        ]);

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ])
            ->assertOk()
            ->assertJsonPath('step', 'otp_required')
            ->assertJsonPath('intent', 'register')
            ->assertJsonPath('message', 'Akun belum selesai diverifikasi. Kode OTP aktivasi sudah dikirim ulang.');
    }

    public function test_login_uses_generic_error_for_unknown_email(): void
    {
        $this->postJson('/api/login', [
            'email' => 'tidak-ada@example.com',
            'password' => 'password123',
        ])
            ->assertStatus(401)
            ->assertJsonPath('message', 'Email, password, atau metode login tidak valid.');
    }

    public function test_logout_only_revokes_current_access_token(): void
    {
        $user = User::factory()->create([
            'email' => 'logout-scope@example.com',
            'password' => Hash::make('password123'),
        ]);

        $firstToken = $user->createToken('first-device')->plainTextToken;
        $secondToken = $user->createToken('second-device')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $firstToken)
            ->postJson('/api/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Logout berhasil');

        $this->withHeader('Authorization', 'Bearer ' . $secondToken)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('email', $user->email);
    }

    public function test_profile_update_persists_checkout_related_profile_fields(): void
    {
        $user = User::factory()->create([
            'email' => 'profile-checkout@example.com',
        ]);

        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'nama' => 'Rizky Checkout',
            'no_telepon' => '081234567890',
            'alamat' => 'Jl. Ahmad Yani No. 8',
            'kota' => 'Bekasi',
            'kode_pos' => '17111',
            'kecamatan' => 'Bekasi Selatan',
            'kelurahan' => 'Kayuringin Jaya',
        ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Rizky Checkout')
            ->assertJsonPath('user.no_telepon', '081234567890')
            ->assertJsonPath('user.alamat', 'Jl. Ahmad Yani No. 8')
            ->assertJsonPath('user.kota', 'Bekasi')
            ->assertJsonPath('user.kode_pos', '17111')
            ->assertJsonPath('user.kecamatan', 'Bekasi Selatan')
            ->assertJsonPath('user.kelurahan', 'Kayuringin Jaya');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Rizky Checkout',
            'no_telepon' => '081234567890',
            'alamat' => 'Jl. Ahmad Yani No. 8',
            'kota' => 'Bekasi',
            'kode_pos' => '17111',
            'kecamatan' => 'Bekasi Selatan',
            'kelurahan' => 'Kayuringin Jaya',
        ]);
    }

    public function test_login_regenerates_otp_when_cooldown_exists_but_session_state_is_missing(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'repair@example.com',
            'password' => Hash::make('password123'),
        ]);

        Cache::put($this->otpPayloadKey($user->email), [
            'hash' => Hash::make('123456'),
            'expires_at' => now()->addMinutes(5)->timestamp,
        ], now()->addMinutes(5));

        Cache::put(
            $this->otpCooldownKey($user->email),
            now()->addSeconds(45)->timestamp,
            now()->addSeconds(45)
        );

        $response = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ]);

        $response
            ->assertOk()
            ->assertJsonPath('step', 'otp_required')
            ->assertJsonPath('email', $user->email);

        $this->assertIsString($response->json('request_token'));
        $this->assertTrue(strlen((string) $response->json('request_token')) >= 20);
    }

    public function test_login_is_rate_limited_after_too_many_attempts(): void
    {
        $user = User::factory()->create([
            'email' => 'ratelimit-login@example.com',
            'password' => Hash::make('password123'),
        ]);

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertStatus(429);
    }

    public function test_resend_otp_is_rate_limited_after_too_many_requests(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'ratelimit-resend@example.com',
            'password' => Hash::make('password123'),
        ]);

        Cache::put($this->otpSessionKey($user->email), [
            'request_token' => 'resend-rate-limit-token-1234567890',
            'intent' => 'login',
        ], now()->addMinutes(15));

        $requestToken = 'resend-rate-limit-token-1234567890';

        for ($attempt = 1; $attempt <= 3; $attempt++) {
            $this->travel(($attempt - 1) * 61)->seconds();

            $response = $this->postJson('/api/resend-otp', [
                'email' => $user->email,
                'request_token' => $requestToken,
            ])->assertOk();

            $requestToken = $response->json('request_token');
        }

        $this->postJson('/api/resend-otp', [
            'email' => $user->email,
            'request_token' => $requestToken,
        ])->assertStatus(429);
    }

    public function test_login_rate_limit_is_logged_for_monitoring(): void
    {
        Log::spy();

        $user = User::factory()->create([
            'email' => 'ratelimit-log@example.com',
            'password' => Hash::make('password123'),
        ]);

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertStatus(429);

        Log::shouldHaveReceived('warning')
            ->once()
            ->withArgs(function (string $message, array $context): bool {
                return $message === 'Auth request rate limited.'
                    && ($context['event'] ?? null) === 'auth_rate_limited'
                    && ($context['path'] ?? null) === '/api/login'
                    && ($context['email'] ?? null) === 'ratelimit-log@example.com';
            });
    }

    private function otpPayloadKey(string $email): string
    {
        return 'otp_payload_' . sha1(strtolower(trim($email)));
    }

    private function otpSessionKey(string $email): string
    {
        return 'otp_session_' . sha1(strtolower(trim($email)));
    }

    private function otpCooldownKey(string $email): string
    {
        return 'otp_cooldown_' . sha1(strtolower(trim($email)));
    }
}

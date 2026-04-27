<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductVariantController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ShippingController;

// ── AUTH ─────────────────────────────────────
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth-register');
Route::post('/login',    [AuthController::class, 'login'])->middleware('throttle:auth-login');

// 2FA OTP
Route::post('/verify-otp', [AuthController::class, 'verifyOtp'])->middleware('throttle:auth-verify-otp');
Route::post('/resend-otp', [AuthController::class, 'resendOtp'])->middleware('throttle:auth-resend-otp');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me',      [AuthController::class, 'me']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
});

Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin')->group(function () {
    Route::get('/dashboard', [AdminController::class, 'dashboard']);
    Route::get('/users', [AdminController::class, 'users']);
    Route::post('/users', [AdminController::class, 'storeUser']);
    Route::put('/users/{user}', [AdminController::class, 'updateUser']);
    Route::delete('/users/{user}', [AdminController::class, 'destroyUser']);
    Route::get('/products', [ProductController::class, 'adminIndex']);
    Route::get('/products/options', [ProductController::class, 'options']);
    Route::post('/products', [ProductController::class, 'store']);
    Route::put('/products/{product}', [ProductController::class, 'update']);
    Route::delete('/products/{product}', [ProductController::class, 'destroy']);
    Route::get('/products/{product}/variants', [ProductVariantController::class, 'index']);
    Route::post('/products/{product}/variants', [ProductVariantController::class, 'store']);
    Route::put('/variants/{variant}', [ProductVariantController::class, 'update']);
    Route::delete('/variants/{variant}', [ProductVariantController::class, 'destroy']);
});

// ── GOOGLE ──────────────────────────────────
Route::get('/auth/google',          [AuthController::class, 'googleRedirect'])->middleware('throttle:auth-google');
Route::get('/auth/google/callback', [AuthController::class, 'googleCallback'])->middleware('throttle:auth-google');

// ── PRODUCTS ────────────────────────────────
Route::get('/categories',         [CategoryController::class, 'index']);
Route::get('/products',           [ProductController::class, 'index']);
Route::get('/products/{product}', [ProductController::class, 'show']);
Route::get('/products/{product}/variants', [ProductVariantController::class, 'index']);

// ── ORDERS ──────────────────────────────────
Route::middleware('auth:sanctum')->prefix('orders')->group(function () {
    Route::get('/',                 [OrderController::class, 'index']);
    Route::post('/apply-voucher',   [OrderController::class, 'applyVoucher']);
    Route::post('/',                [OrderController::class, 'store']);
    Route::get('/{order}',          [OrderController::class, 'show']);
});

Route::prefix('payment')->group(function () {
    Route::post('/notification', [PaymentController::class, 'notification']);
});

Route::middleware('auth:sanctum')->prefix('payment')->group(function () {
    Route::post('/create', [PaymentController::class, 'create']);
    Route::get('/status/{order_id}', [PaymentController::class, 'status']);
});

Route::prefix('shipping')->group(function () {
    Route::post('/quote', [ShippingController::class, 'quote']);
});

Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::patch('/orders/{order}/status', [OrderController::class, 'updateStatus']);
});

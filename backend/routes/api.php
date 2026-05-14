<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BrandController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\InventoryController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProfitReportController;
use App\Http\Controllers\PurchaseOrderController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductVariantController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ShippingController;
use App\Http\Controllers\StockOpnameController;
use App\Http\Controllers\SupplierController;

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
    Route::get('/orders', [AdminController::class, 'orders']);
    Route::get('/users', [AdminController::class, 'users']);
    Route::post('/users', [AdminController::class, 'storeUser']);
    Route::put('/users/{user}', [AdminController::class, 'updateUser']);
    Route::delete('/users/{user}', [AdminController::class, 'destroyUser']);
    Route::get('/products', [ProductController::class, 'adminIndex']);
    Route::get('/products/options', [ProductController::class, 'options']);
    Route::post('/products', [ProductController::class, 'store']);
    Route::put('/products/{product}', [ProductController::class, 'update']);
    Route::delete('/products/{product}', [ProductController::class, 'destroy']);
    Route::get('/categories', [CategoryController::class, 'adminIndex']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{category}', [CategoryController::class, 'update']);
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);
    Route::get('/brands', [BrandController::class, 'adminIndex']);
    Route::post('/brands', [BrandController::class, 'store']);
    Route::put('/brands/{brand}', [BrandController::class, 'update']);
    Route::delete('/brands/{brand}', [BrandController::class, 'destroy']);
    Route::get('/suppliers', [SupplierController::class, 'adminIndex']);
    Route::get('/suppliers/options', [SupplierController::class, 'options']);
    Route::post('/suppliers', [SupplierController::class, 'store']);
    Route::put('/suppliers/{supplier}', [SupplierController::class, 'update']);
    Route::delete('/suppliers/{supplier}', [SupplierController::class, 'destroy']);
    Route::get('/products/{product}/variants', [ProductVariantController::class, 'index']);
    Route::post('/products/{product}/variants', [ProductVariantController::class, 'store']);
    Route::put('/variants/{variant}', [ProductVariantController::class, 'update']);
    Route::delete('/variants/{variant}', [ProductVariantController::class, 'destroy']);
    Route::get('/inventory/summary', [InventoryController::class, 'summary']);
    Route::get('/inventory/movements', [InventoryController::class, 'index']);
    Route::get('/inventory/low-stock', [InventoryController::class, 'lowStock']);
    Route::get('/inventory/options', [InventoryController::class, 'options']);
    Route::post('/inventory/stock-in', [InventoryController::class, 'stockIn']);
    Route::post('/inventory/stock-out', [InventoryController::class, 'stockOut']);
    Route::post('/inventory/adjustments', [InventoryController::class, 'adjust']);
    Route::get('/stock-opnames', [StockOpnameController::class, 'index']);
    Route::get('/stock-opnames/options', [StockOpnameController::class, 'options']);
    Route::post('/stock-opnames', [StockOpnameController::class, 'store']);
    Route::put('/stock-opnames/{stockOpname}', [StockOpnameController::class, 'update']);
    Route::post('/stock-opnames/{stockOpname}/apply', [StockOpnameController::class, 'apply']);
    Route::get('/reports/profit', [ProfitReportController::class, 'index']);
    Route::get('/purchase-orders', [PurchaseOrderController::class, 'index']);
    Route::get('/purchase-orders/analytics', [PurchaseOrderController::class, 'analytics']);
    Route::get('/purchase-orders/options', [PurchaseOrderController::class, 'options']);
    Route::post('/purchase-orders', [PurchaseOrderController::class, 'store']);
    Route::put('/purchase-orders/{purchaseOrder}', [PurchaseOrderController::class, 'update']);
    Route::post('/purchase-orders/{purchaseOrder}/receive', [PurchaseOrderController::class, 'receive']);
});

// ── GOOGLE ──────────────────────────────────
Route::get('/auth/google',          [AuthController::class, 'googleRedirect'])->middleware('throttle:auth-google');
Route::get('/auth/google/callback', [AuthController::class, 'googleCallback'])->middleware('throttle:auth-google');

// ── PRODUCTS ────────────────────────────────
Route::get('/categories',         [CategoryController::class, 'index']);
Route::get('/brands',             [BrandController::class, 'index']);
Route::get('/products',           [ProductController::class, 'index']);
Route::get('/products/{product}', [ProductController::class, 'show']);
Route::get('/products/{product}/variants', [ProductVariantController::class, 'index']);
Route::post('/cart/validate', [CartController::class, 'validateItems']);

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
    Route::get('/locations/provinces', [ShippingController::class, 'provinces']);
    Route::get('/locations/cities/{provinceId}', [ShippingController::class, 'cities']);
    Route::get('/locations/districts/{cityId}', [ShippingController::class, 'districts']);
    Route::get('/locations/subdistricts/{districtId}', [ShippingController::class, 'subdistricts']);
    Route::post('/quote', [ShippingController::class, 'quote']);
});

Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::patch('/orders/{order}/status', [OrderController::class, 'updateStatus']);
});

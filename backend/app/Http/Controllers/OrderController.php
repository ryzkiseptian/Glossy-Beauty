<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\ShippingRate;
use App\Services\CheckoutVoucherService;
use App\Services\OrderMailService;
use App\Services\OrderStockService;
use App\Services\Payments\PaymentPreparationService;
use App\Services\Shipping\InternalShippingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    private const ORDER_RELATIONS = ['items.product:id,name,image', 'items.variant:id,product_id,shade_name,shade_code,sku,name,slug,image,price,stock,is_active', 'latestPayment'];
    private const ALLOWED_ORDER_STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed'];
    private const ALLOWED_PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed', 'refunded'];

    public function __construct(
        private readonly PaymentPreparationService $paymentPreparationService,
        private readonly OrderMailService $orderMailService,
        private readonly InternalShippingService $shippingService,
        private readonly CheckoutVoucherService $voucherService,
        private readonly OrderStockService $orderStockService,
    ) {
    }

    // GET /api/orders
    public function index(Request $request)
    {
        $query = $this->ownedOrdersQuery($request)->latest();
        $perPage = max(1, min((int) $request->input('per_page', 20), 100));

        if ($request->has('page')) {
            return response()->json($query->paginate($perPage));
        }

        return response()->json($query->limit($perPage)->get());
    }

    // GET /api/orders/{id|order_number}
    public function show(Request $request, $order)
    {
        return response()->json(
            $this->findOrder($request, $order)
        );
    }

    // POST /api/orders
    public function store(Request $request)
    {
        $data = $request->validate([
            'customer_name' => 'required|string|max:255',
            'customer_email' => 'required|email|max:255',
            'customer_phone' => 'nullable|string|max:50',
            'shipping_address' => 'required|string',
            'shipping_city' => 'required|string|max:255',
            'shipping_district' => 'required|string|max:255',
            'shipping_subdistrict' => 'required|string|max:255',
            'shipping_postal_code' => 'nullable|string|max:20',
            'payment_method' => 'nullable|string|max:100',
            'shipping_method' => 'nullable|string|max:100',
            'shipping_service' => 'nullable|string|max:100',
            'shipping_rate_id' => 'required|integer|exists:shipping_rates,id',
            'promo_code' => 'nullable|string|max:100',
            'notes' => 'nullable|string',
            'shipping_cost' => 'nullable|numeric|min:0',
            'discount_amount' => 'nullable|numeric|min:0',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.shade_name' => 'nullable|string|max:100',
        ]);

        $itemInputs = collect($data['items']);

        $shippingRate = ShippingRate::query()
            ->with(['method', 'zone'])
            ->whereKey($data['shipping_rate_id'])
            ->where('is_active', true)
            ->whereHas('method', fn (Builder $query) => $query->where('is_active', true))
            ->firstOrFail();

        $customerEmail = $this->resolveCustomerEmail($request, $data['customer_email']);

        $order = DB::transaction(function () use ($request, $data, $itemInputs, $shippingRate, $customerEmail) {
            $destination = [
                'city' => $data['shipping_city'],
                'district' => $data['shipping_district'],
                'subdistrict' => $data['shipping_subdistrict'],
                'postal_code' => $data['shipping_postal_code'] ?? null,
            ];
            $resolvedZone = $this->shippingService->resolveZone($destination);

            abort_unless(
                $shippingRate->shipping_zone_id === $resolvedZone->id,
                422,
                'Opsi pengiriman tidak cocok dengan kota tujuan yang dipilih.'
            );

            $order = $this->createPendingOrder([
                'user_id' => $request->user()?->id,
                'customer_name' => $data['customer_name'],
                'customer_email' => $customerEmail,
                'customer_phone' => $data['customer_phone'] ?? null,
                'shipping_address' => $data['shipping_address'],
                'shipping_city' => $data['shipping_city'],
                'shipping_district' => $data['shipping_district'],
                'shipping_subdistrict' => $data['shipping_subdistrict'],
                'shipping_postal_code' => $data['shipping_postal_code'] ?? null,
                'payment_method' => $data['payment_method'] ?? null,
                'shipping_method' => $shippingRate?->method?->code ?? ($data['shipping_method'] ?? null),
                'shipping_service' => $shippingRate?->method?->service_code ?? ($data['shipping_service'] ?? null),
                'promo_code' => $data['promo_code'] ?? null,
                'notes' => $data['notes'] ?? null,
                'subtotal' => 0,
                'shipping_cost' => 0,
                'discount_amount' => 0,
                'total' => 0,
                'status' => 'pending',
                'payment_status' => 'unpaid',
            ]);

            $items = $this->orderStockService->reserveForOrder($order, $itemInputs);

            $subtotal = (float) $items->sum('subtotal');
            $discountAmount = $this->voucherService->discountFor($data['promo_code'] ?? null, $subtotal);
            $selectedShippingOption = $this->resolveShippingOption(
                $shippingRate,
                $subtotal,
                $destination,
                $itemInputs->all()
            );
            $shippingCost = (float) $selectedShippingOption['price'];
            $total = max(0, $subtotal + $shippingCost - $discountAmount);

            $order->forceFill([
                'shipping_method' => $selectedShippingOption['courier_code'],
                'shipping_service' => $selectedShippingOption['service_code'],
                'subtotal' => $subtotal,
                'shipping_cost' => $shippingCost,
                'discount_amount' => $discountAmount,
                'total' => $total,
            ])->save();
            $this->paymentPreparationService->initialize($order);

            return $order->load(self::ORDER_RELATIONS);
        });

        $this->orderMailService->sendOrderPlacedMail($order);

        return response()->json([
            'message' => 'Order berhasil dibuat',
            'data' => $order,
        ], 201);
    }

    public function applyVoucher(Request $request)
    {
        $data = $request->validate([
            'promo_code' => 'required|string|max:100',
            'subtotal' => 'required|numeric|min:0',
        ]);

        $voucher = $this->voucherService->apply($data['promo_code'], (float) $data['subtotal']);

        return response()->json([
            'message' => 'Voucher berhasil diterapkan.',
            'data' => [
                'code' => $voucher['code'],
                'nama_voucher' => $voucher['name'],
                'deskripsi' => $voucher['description'],
                'persentase' => $voucher['percent'],
                'minimum_subtotal' => $voucher['minimum_subtotal'],
                'diskon' => $voucher['discount_amount'],
            ],
        ]);
    }

    // PATCH /api/orders/{id|order_number}/status
    public function updateStatus(Request $request, $order)
    {
        $data = $request->validate([
            'status' => ['nullable', 'string', 'max:50', Rule::in(['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'cancel', 'failed'])],
            'payment_status' => ['nullable', 'string', 'max:50', Rule::in(self::ALLOWED_PAYMENT_STATUSES)],
        ]);

        if (!array_key_exists('status', $data) && !array_key_exists('payment_status', $data)) {
            throw ValidationException::withMessages([
                'status' => 'Status pesanan atau status pembayaran wajib diisi.',
            ]);
        }

        $orderModel = $this->findOrder($request, $order);
        $previousStatus = (string) $orderModel->status;
        $nextStatus = $this->normalizeOrderStatus($data['status'] ?? null);
        $nextPaymentStatus = $data['payment_status'] ?? null;

        if ($nextStatus) {
            $orderModel->status = $nextStatus;
        }

        if ($nextPaymentStatus) {
            $orderModel->payment_status = $nextPaymentStatus;
        }

        $orderModel->save();
        $freshOrder = $orderModel->fresh(self::ORDER_RELATIONS);

        if ($nextPaymentStatus === 'paid') {
            $this->orderStockService->commitReservation($freshOrder);
        }

        if (
            $nextPaymentStatus === 'failed'
            || $nextStatus === 'cancelled'
        ) {
            $this->orderStockService->releaseReservation($freshOrder);
        }

        if ($previousStatus !== (string) $freshOrder->status) {
            $this->orderMailService->sendOrderStatusUpdatedMail($freshOrder, $previousStatus);
        }

        return response()->json([
            'data' => $freshOrder,
        ]);
    }

    private function findOrder(Request $request, string $identifier): Order
    {
        return $this->ownedOrdersQuery($request)
            ->where(function (Builder $query) use ($identifier) {
                $query->where('order_number', $identifier);

                if (is_numeric($identifier)) {
                    $query->orWhere('id', (int) $identifier);
                }
            })
            ->firstOrFail();
    }

    private function ownedOrdersQuery(Request $request)
    {
        $user = $request->user();
        $query = Order::with(self::ORDER_RELATIONS);

        if ($user && ! $user->isAdmin()) {
            $query->where(function (Builder $builder) use ($user) {
                $builder
                    ->where('user_id', $user->id)
                    ->orWhere(function (Builder $fallback) use ($user) {
                        $fallback
                            ->whereNull('user_id')
                            ->where('customer_email', $user->email);
                    });
            });
        }

        return $query;
    }

    private function generateOrderNumber(): string
    {
        do {
            $orderNumber = 'ORD-' . strtoupper(Str::random(8));
        } while (Order::where('order_number', $orderNumber)->exists());

        return $orderNumber;
    }

    private function createPendingOrder(array $attributes): Order
    {
        $attempts = 0;

        do {
            try {
                return Order::create([
                    ...$attributes,
                    'order_number' => $this->generateOrderNumber(),
                ]);
            } catch (QueryException $exception) {
                $attempts++;

                if ($attempts >= 5 || ! $this->isDuplicateOrderNumberException($exception)) {
                    throw $exception;
                }
            }
        } while ($attempts < 5);

        throw ValidationException::withMessages([
            'order' => 'Nomor pesanan belum bisa dibuat. Coba lagi beberapa saat lagi.',
        ]);
    }

    private function isDuplicateOrderNumberException(QueryException $exception): bool
    {
        $sqlState = (string) ($exception->errorInfo[0] ?? $exception->getCode());
        $driverCode = (string) ($exception->errorInfo[1] ?? '');
        $message = Str::lower($exception->getMessage());

        return $sqlState === '23000'
            && ($driverCode === '1062' || str_contains($message, 'order_number'));
    }

    private function normalizeOrderStatus(?string $value): ?string
    {
        $status = Str::lower(trim((string) $value));

        if ($status === '') {
            return null;
        }

        return $status === 'cancel' ? 'cancelled' : $status;
    }

    private function resolveShippingOption(
        ShippingRate $shippingRate,
        float $subtotal,
        array $destination,
        array $items
    ): array
    {
        $quote = $this->shippingService->quote($destination, $subtotal, $items);
        $option = collect($quote['options'] ?? [])
            ->first(fn (array $item) => (int) ($item['id'] ?? 0) === (int) $shippingRate->id);

        if (! $option) {
            throw ValidationException::withMessages([
                'shipping_rate_id' => 'Opsi pengiriman ini tidak lagi tersedia untuk berat, dimensi, atau lokasi tujuan saat ini.',
            ]);
        }

        return $option;
    }

    private function resolveCustomerEmail(Request $request, string $submittedEmail): string
    {
        $user = $request->user();

        if ($user && ! $user->isAdmin()) {
            return Str::lower(trim((string) $user->email));
        }

        return Str::lower(trim($submittedEmail));
    }
}

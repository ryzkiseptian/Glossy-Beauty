<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\CheckoutVoucherService;
use App\Services\OrderMailService;
use App\Services\OrderStockService;
use App\Services\Payments\PaymentPreparationService;
use App\Services\Shipping\RajaOngkirService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    private const ORDER_RELATIONS = ['items.product:id,name,image,slug,price,stock', 'items.variant:id,product_id,shade_name,shade_code,sku,name,slug,image,price,stock,is_active', 'latestPayment', 'creator:id,name', 'updater:id,name'];
    private const ALLOWED_ORDER_STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed'];
    private const ALLOWED_PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed', 'refunded'];

    public function __construct(
        private readonly PaymentPreparationService $paymentPreparationService,
        private readonly OrderMailService $orderMailService,
        private readonly RajaOngkirService $shippingService,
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
            'shipping_province' => 'required|string|max:255',
            'shipping_province_id' => 'required|integer|min:1',
            'shipping_city' => 'required|string|max:255',
            'shipping_city_id' => 'required|integer|min:1',
            'shipping_district' => 'required|string|max:255',
            'shipping_district_id' => 'required|integer|min:1',
            'shipping_subdistrict' => 'required|string|max:255',
            'shipping_subdistrict_id' => 'required|integer|min:1',
            'shipping_postal_code' => 'nullable|string|max:20',
            'payment_method' => 'nullable|string|max:100',
            'shipping_method' => 'nullable|string|max:100',
            'shipping_service' => 'nullable|string|max:100',
            'shipping_rate_id' => 'required|string|max:100',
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

        $customerEmail = $this->resolveCustomerEmail($request, $data['customer_email']);

        $order = DB::transaction(function () use ($request, $data, $itemInputs, $customerEmail) {
            $destination = [
                'province_id' => (int) $data['shipping_province_id'],
                'province' => $data['shipping_province'],
                'city_id' => (int) $data['shipping_city_id'],
                'city' => $data['shipping_city'],
                'district_id' => (int) $data['shipping_district_id'],
                'district' => $data['shipping_district'],
                'subdistrict_id' => (int) $data['shipping_subdistrict_id'],
                'subdistrict' => $data['shipping_subdistrict'],
                'postal_code' => $data['shipping_postal_code'] ?? null,
            ];

            $order = $this->createPendingOrder([
                'user_id' => $request->user()?->id,
                'created_by_user_id' => $request->user()?->id,
                'updated_by_user_id' => $request->user()?->id,
                'customer_name' => $data['customer_name'],
                'customer_email' => $customerEmail,
                'customer_phone' => $data['customer_phone'] ?? null,
                'shipping_address' => $data['shipping_address'],
                'shipping_province' => $data['shipping_province'],
                'shipping_destination_id' => (int) $data['shipping_subdistrict_id'],
                'shipping_destination_type' => 'subdistrict',
                'shipping_city' => $data['shipping_city'],
                'shipping_district' => $data['shipping_district'],
                'shipping_subdistrict' => $data['shipping_subdistrict'],
                'shipping_postal_code' => $data['shipping_postal_code'] ?? null,
                'payment_method' => $data['payment_method'] ?? null,
                'shipping_method' => null,
                'shipping_service' => null,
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
                (string) $data['shipping_rate_id'],
                $subtotal,
                $destination,
                $itemInputs->all()
            );
            $shippingCost = (float) $selectedShippingOption['price'];
            $total = max(0, $subtotal + $shippingCost - $discountAmount);

            $order->forceFill([
                'shipping_method' => $selectedShippingOption['courier_name'],
                'shipping_service' => $selectedShippingOption['service_name'],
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
            'shipping_receipt_number' => 'nullable|string|max:100',
            'shipping_tracking_url' => 'nullable|url|max:2000',
            'payment_gateway_fee' => 'nullable|numeric|min:0',
            'shipping_subsidy_cost' => 'nullable|numeric|min:0',
            'packaging_cost' => 'nullable|numeric|min:0',
            'other_operational_cost' => 'nullable|numeric|min:0',
        ]);

        if (
            ! array_key_exists('status', $data)
            && ! array_key_exists('payment_status', $data)
            && ! array_key_exists('shipping_receipt_number', $data)
            && ! array_key_exists('shipping_tracking_url', $data)
            && ! array_key_exists('payment_gateway_fee', $data)
            && ! array_key_exists('shipping_subsidy_cost', $data)
            && ! array_key_exists('packaging_cost', $data)
            && ! array_key_exists('other_operational_cost', $data)
        ) {
            throw ValidationException::withMessages([
                'status' => 'Status pesanan atau status pembayaran wajib diisi.',
            ]);
        }

        $actorId = $request->user()?->id;

        $result = DB::transaction(function () use ($order, $data, $actorId) {
            $orderModel = $this->findOrderForUpdate($order);
            $previousStatus = (string) $orderModel->status;
            $previousPaymentStatus = (string) $orderModel->payment_status;
            $requestedStatus = array_key_exists('status', $data)
                ? $this->normalizeOrderStatus($data['status'] ?? null)
                : null;
            $requestedPaymentStatus = array_key_exists('payment_status', $data)
                ? (string) $data['payment_status']
                : null;

            $this->assertGatewayManagedPaymentStatusIsNotOverridden($orderModel, $requestedPaymentStatus);

            [$nextStatus, $nextPaymentStatus] = $this->resolveNextAdminState(
                $orderModel,
                $requestedStatus,
                $requestedPaymentStatus
            );

            $nextReceiptNumber = array_key_exists('shipping_receipt_number', $data)
                ? $this->normalizeOptionalString($data['shipping_receipt_number'] ?? null)
                : $orderModel->shipping_receipt_number;
            $nextTrackingUrl = array_key_exists('shipping_tracking_url', $data)
                ? $this->normalizeOptionalString($data['shipping_tracking_url'] ?? null)
                : $orderModel->shipping_tracking_url;
            $paymentGatewayFee = array_key_exists('payment_gateway_fee', $data)
                ? round((float) $data['payment_gateway_fee'], 2)
                : (float) $orderModel->payment_gateway_fee;
            $shippingSubsidyCost = array_key_exists('shipping_subsidy_cost', $data)
                ? round((float) $data['shipping_subsidy_cost'], 2)
                : (float) $orderModel->shipping_subsidy_cost;
            $packagingCost = array_key_exists('packaging_cost', $data)
                ? round((float) $data['packaging_cost'], 2)
                : (float) $orderModel->packaging_cost;
            $otherOperationalCost = array_key_exists('other_operational_cost', $data)
                ? round((float) $data['other_operational_cost'], 2)
                : (float) $orderModel->other_operational_cost;

            $this->assertShipmentDataIsCompatible($nextStatus, $nextReceiptNumber);

            $orderModel->forceFill([
                'status' => $nextStatus,
                'payment_status' => $nextPaymentStatus,
                'updated_by_user_id' => $actorId,
                'shipping_receipt_number' => $nextReceiptNumber,
                'shipping_tracking_url' => $nextTrackingUrl,
                'payment_gateway_fee' => $paymentGatewayFee,
                'shipping_subsidy_cost' => $shippingSubsidyCost,
                'packaging_cost' => $packagingCost,
                'other_operational_cost' => $otherOperationalCost,
                'shipped_at' => $this->resolveShippedAt($orderModel, $nextStatus),
                'delivered_at' => $this->resolveDeliveredAt($orderModel, $nextStatus),
            ])->save();

            $freshOrder = $orderModel->fresh(self::ORDER_RELATIONS);

            if ($previousPaymentStatus !== 'paid' && $nextPaymentStatus === 'paid') {
                $this->orderStockService->commitReservation($freshOrder);
            }

            if (
                in_array($previousPaymentStatus, ['unpaid', 'pending'], true)
                && (
                    $nextPaymentStatus === 'failed'
                    || $nextStatus === 'cancelled'
                    || $nextStatus === 'failed'
                )
            ) {
                $this->orderStockService->releaseReservation($freshOrder);
            }

            return [
                'order' => $freshOrder,
                'previous_status' => $previousStatus,
            ];
        });

        if ($result['previous_status'] !== (string) $result['order']->status) {
            $this->orderMailService->sendOrderStatusUpdatedMail($result['order'], $result['previous_status']);
        }

        return response()->json([
            'data' => $result['order'],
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

    private function findOrderForUpdate(string $identifier): Order
    {
        return Order::query()
            ->with(self::ORDER_RELATIONS)
            ->where(function (Builder $query) use ($identifier) {
                $query->where('order_number', $identifier);

                if (is_numeric($identifier)) {
                    $query->orWhere('id', (int) $identifier);
                }
            })
            ->lockForUpdate()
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

    private function resolveNextAdminState(
        Order $order,
        ?string $requestedStatus,
        ?string $requestedPaymentStatus
    ): array {
        $currentStatus = (string) $order->status;
        $currentPaymentStatus = (string) $order->payment_status;
        $nextPaymentStatus = $requestedPaymentStatus ?? $currentPaymentStatus;

        $this->assertValidPaymentStatusTransition($currentPaymentStatus, $nextPaymentStatus);

        $nextStatus = $requestedStatus ?? $this->deriveOrderStatusFromPayment($currentStatus, $nextPaymentStatus);

        if (! in_array($nextStatus, self::ALLOWED_ORDER_STATUSES, true)) {
            throw ValidationException::withMessages([
                'status' => 'Status pesanan tidak valid.',
            ]);
        }

        $this->assertValidOrderStatusTransition($currentStatus, $nextStatus, $nextPaymentStatus);
        $this->assertOrderAndPaymentStateAreCompatible($nextStatus, $nextPaymentStatus);

        return [$nextStatus, $nextPaymentStatus];
    }

    private function assertValidPaymentStatusTransition(string $current, string $next): void
    {
        $allowedTransitions = [
            'unpaid' => ['unpaid', 'pending', 'paid', 'failed'],
            'pending' => ['pending', 'paid', 'failed'],
            'paid' => ['paid', 'refunded'],
            'failed' => ['failed'],
            'refunded' => ['refunded'],
        ];

        $allowed = $allowedTransitions[$current] ?? [$current];

        if (! in_array($next, $allowed, true)) {
            throw ValidationException::withMessages([
                'payment_status' => "Status pembayaran tidak boleh berubah dari {$current} ke {$next}.",
            ]);
        }
    }

    private function assertValidOrderStatusTransition(string $current, string $next, string $nextPaymentStatus): void
    {
        if ($current === 'pending' && $next === 'shipped' && $nextPaymentStatus === 'paid') {
            return;
        }

        $allowedTransitions = [
            'pending' => ['pending', 'paid', 'processing', 'cancelled', 'failed'],
            'paid' => ['paid', 'processing', 'shipped', 'cancelled'],
            'processing' => ['processing', 'shipped', 'delivered', 'cancelled'],
            'shipped' => ['shipped', 'delivered', 'cancelled'],
            'delivered' => ['delivered'],
            'cancelled' => ['cancelled'],
            'failed' => ['failed'],
        ];

        $allowed = $allowedTransitions[$current] ?? [$current];

        if (! in_array($next, $allowed, true)) {
            throw ValidationException::withMessages([
                'status' => "Status pesanan tidak boleh berubah dari {$current} ke {$next}.",
            ]);
        }
    }

    private function assertOrderAndPaymentStateAreCompatible(string $orderStatus, string $paymentStatus): void
    {
        if (
            in_array($paymentStatus, ['unpaid', 'pending'], true)
            && ! in_array($orderStatus, ['pending', 'cancelled', 'failed'], true)
        ) {
            throw ValidationException::withMessages([
                'status' => 'Pesanan yang belum lunas hanya boleh berada di status pending, cancelled, atau failed.',
            ]);
        }

        if ($paymentStatus === 'paid' && in_array($orderStatus, ['pending', 'failed', 'cancelled'], true)) {
            throw ValidationException::withMessages([
                'status' => 'Pesanan yang sudah dibayar tidak boleh kembali ke status pending, failed, atau cancelled.',
            ]);
        }

        if ($paymentStatus === 'failed' && ! in_array($orderStatus, ['failed', 'cancelled'], true)) {
            throw ValidationException::withMessages([
                'status' => 'Pembayaran gagal hanya boleh terkait dengan status failed atau cancelled.',
            ]);
        }

        if ($paymentStatus === 'refunded' && ! in_array($orderStatus, ['delivered', 'cancelled'], true)) {
            throw ValidationException::withMessages([
                'status' => 'Refund hanya boleh diberikan untuk pesanan delivered atau cancelled.',
            ]);
        }
    }

    private function deriveOrderStatusFromPayment(string $currentStatus, string $nextPaymentStatus): string
    {
        return match ($nextPaymentStatus) {
            'paid' => $currentStatus === 'pending' ? 'paid' : $currentStatus,
            'failed' => in_array($currentStatus, ['cancelled', 'failed'], true) ? $currentStatus : 'failed',
            'refunded' => $currentStatus === 'delivered' ? 'delivered' : 'cancelled',
            default => 'pending',
        };
    }

    private function assertShipmentDataIsCompatible(string $orderStatus, ?string $receiptNumber): void
    {
        if (in_array($orderStatus, ['shipped', 'delivered'], true) && blank($receiptNumber)) {
            throw ValidationException::withMessages([
                'shipping_receipt_number' => 'Nomor resi wajib diisi saat pesanan dikirim atau sudah diterima.',
            ]);
        }
    }

    private function resolveShippedAt(Order $order, string $nextStatus): mixed
    {
        if (in_array($nextStatus, ['shipped', 'delivered'], true)) {
            return $order->shipped_at ?: now();
        }

        return $order->shipped_at;
    }

    private function resolveDeliveredAt(Order $order, string $nextStatus): mixed
    {
        if ($nextStatus === 'delivered') {
            return $order->delivered_at ?: now();
        }

        if ($nextStatus !== 'delivered' && $order->status !== 'delivered') {
            return null;
        }

        return $order->delivered_at;
    }

    private function normalizeOptionalString(?string $value): ?string
    {
        $normalized = trim((string) $value);

        return $normalized === '' ? null : $normalized;
    }

    private function assertGatewayManagedPaymentStatusIsNotOverridden(Order $order, ?string $requestedPaymentStatus): void
    {
        if ($requestedPaymentStatus === null || $requestedPaymentStatus === (string) $order->payment_status) {
            return;
        }

        $isMidtransManaged = $order->payment_method === 'midtrans'
            || filled($order->midtrans_order_id)
            || $order->payments()->where('provider', 'midtrans')->exists();

        if (! $isMidtransManaged) {
            return;
        }

        throw ValidationException::withMessages([
            'payment_status' => 'Status pembayaran Midtrans dikelola otomatis oleh gateway. Gunakan cek status atau webhook, bukan ubah manual dari admin.',
        ]);
    }

    private function resolveShippingOption(string $selectedOptionId, float $subtotal, array $destination, array $items): array
    {
        $quote = $this->shippingService->quote($destination, $subtotal, $items);
        $option = $this->shippingService->findOption($quote, $selectedOptionId);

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

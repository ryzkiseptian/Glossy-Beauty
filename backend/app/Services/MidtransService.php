<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Payment;
use App\Services\OrderStockService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class MidtransService
{
    private const CREATE_TRANSACTION_LOCK_SECONDS = 15;
    private const STATUS_SYNC_LOCK_SECONDS = 10;
    private const STATUS_SYNC_PENDING_CACHE_SECONDS = 15;
    private const STATUS_SYNC_TERMINAL_CACHE_SECONDS = 300;
    private const TERMINAL_PAYMENT_STATUSES = ['paid', 'failed', 'refunded'];

    public function __construct(
        private readonly OrderStockService $orderStockService,
    ) {
    }

    public function createTransaction(Order $order): array
    {
        $this->ensureConfigured();

        try {
            return Cache::lock($this->transactionLockKey($order->id), self::CREATE_TRANSACTION_LOCK_SECONDS)
                ->block(self::CREATE_TRANSACTION_LOCK_SECONDS, function () use ($order) {
                    $freshOrder = Order::query()->whereKey($order->id)->firstOrFail();
                    $this->ensureOrderCanBeCharged($freshOrder);

                    $existingPayment = $this->resolveLatestMidtransPayment($freshOrder);

                    if ($this->canReuseExistingPendingSession($freshOrder, $existingPayment)) {
                        [$freshOrder, $existingPayment] = $this->refreshPendingSessionState($freshOrder, $existingPayment);
                    }

                    $reusablePendingSession = $this->canReuseExistingPendingSession($freshOrder, $existingPayment);

                    if ($reusablePendingSession) {
                        return [
                            'order_id' => $freshOrder->midtrans_order_id,
                            'snap_token' => $existingPayment->snap_token,
                            'redirect_url' => $existingPayment->redirect_url,
                        ];
                    }

                    $this->orderStockService->validateRetryReservationAvailability($freshOrder);

                    $midtransOrderId = $this->generateMidtransOrderId($freshOrder);
                    $payload = [
                        'transaction_details' => [
                            'order_id' => $midtransOrderId,
                            'gross_amount' => $this->midtransGrossAmount($freshOrder),
                        ],
                        'customer_details' => [
                            'first_name' => $freshOrder->customer_name,
                            'email' => $freshOrder->customer_email,
                            'phone' => $freshOrder->customer_phone,
                        ],
                        'credit_card' => [
                            'secure' => config('midtrans.is_3ds'),
                        ],
                    ];

                    $request = $this->midtransRequest();

                    if ($notificationUrl = $this->midtransNotificationUrl()) {
                        $request = $request->withHeaders([
                            'X-Override-Notification' => $notificationUrl,
                        ]);
                    }

                    $response = $request
                        ->post('/snap/v1/transactions', $payload)
                        ->throw()
                        ->json();

                    DB::transaction(function () use ($freshOrder, $midtransOrderId, $response, $existingPayment) {
                        $lockedOrder = Order::query()
                            ->whereKey($freshOrder->id)
                            ->lockForUpdate()
                            ->firstOrFail();

                        $this->restoreReservationForRetryIfNeeded($lockedOrder);

                        $lockedOrder->forceFill([
                            'midtrans_order_id' => $midtransOrderId,
                            'payment_method' => 'midtrans',
                            'status' => 'pending',
                            'payment_status' => 'pending',
                        ])->save();

                        $payment = $this->shouldUpdateExistingPendingPayment($existingPayment)
                            ? Payment::query()->whereKey($existingPayment->id)->lockForUpdate()->firstOrFail()
                            : new Payment([
                                'order_id' => $lockedOrder->id,
                                'provider' => 'midtrans',
                            ]);

                        $payment->fill([
                            'payment_method' => 'midtrans',
                            'status' => 'pending',
                            'gateway_reference' => $midtransOrderId,
                            'snap_token' => $response['token'] ?? null,
                            'redirect_url' => $response['redirect_url'] ?? null,
                            'gross_amount' => $lockedOrder->total,
                            'payload' => $response,
                        ])->save();
                    });

                    return [
                        'order_id' => $midtransOrderId,
                        'snap_token' => $response['token'] ?? null,
                        'redirect_url' => $response['redirect_url'] ?? null,
                    ];
                });
        } catch (LockTimeoutException) {
            throw new ServiceUnavailableHttpException(null, 'Payment session is still being prepared. Please retry in a moment.');
        }
    }

    public function handleNotification(array $payload): array
    {
        $this->ensureConfigured();

        if (! $this->verifySignature($payload)) {
            throw new AccessDeniedHttpException('Invalid Midtrans signature key.');
        }

        $result = DB::transaction(function () use ($payload) {
            $order = $this->resolveOrderForPaymentAttempt((string) $payload['order_id'], true);

            if (! $order) {
                throw (new ModelNotFoundException())->setModel(Order::class);
            }

            $previousPaymentStatus = (string) $order->payment_status;

            $this->assertGrossAmountMatches($order, $payload);
            $this->applyPaymentStatus($order, $payload);

            $freshOrder = $order->fresh(['latestPayment']);

            return [
                'order' => $freshOrder,
                'previous_payment_status' => $previousPaymentStatus,
                'transitioned_to_paid' => $previousPaymentStatus !== 'paid' && $freshOrder->payment_status === 'paid',
            ];
        });

        $this->cacheStatusSnapshot((string) $payload['order_id'], $payload, $result['order']);

        return $result;
    }

    public function syncStatus(string $midtransOrderId, bool $force = false): array
    {
        $this->ensureConfigured();

        if (! $force) {
            $cached = $this->getCachedStatusSnapshot($midtransOrderId);

            if ($cached) {
                return $cached;
            }
        }

        try {
            return Cache::lock($this->statusSyncLockKey($midtransOrderId), self::STATUS_SYNC_LOCK_SECONDS)
                ->block(self::STATUS_SYNC_LOCK_SECONDS, function () use ($midtransOrderId, $force) {
                    if (! $force) {
                        $cached = $this->getCachedStatusSnapshot($midtransOrderId);

                        if ($cached) {
                            return $cached;
                        }
                    }

                    $payload = $this->midtransRequest()
                        ->get('/v2/' . urlencode($midtransOrderId) . '/status')
                        ->throw()
                        ->json();

                    $order = $this->resolveOrderForPaymentAttempt($midtransOrderId);

                    $result = [
                        'order' => $order,
                        'previous_payment_status' => $order?->payment_status,
                        'transitioned_to_paid' => false,
                    ];

                    if ($order) {
                        $result = DB::transaction(function () use ($order, $payload) {
                            $lockedOrder = $this->resolveOrderForPaymentAttempt(
                                (string) ($payload['order_id'] ?? $order->midtrans_order_id),
                                true,
                            );

                            $previousPaymentStatus = (string) $lockedOrder->payment_status;

                            $this->assertGrossAmountMatches($lockedOrder, $payload);
                            $this->applyPaymentStatus($lockedOrder, $payload);

                            $freshOrder = $lockedOrder->fresh(['latestPayment']);

                            return [
                                'order' => $freshOrder,
                                'previous_payment_status' => $previousPaymentStatus,
                                'transitioned_to_paid' => $previousPaymentStatus !== 'paid' && $freshOrder->payment_status === 'paid',
                            ];
                        });
                    }

                    $response = [
                        'midtrans' => $payload,
                        'order' => $result['order'],
                        'transitioned_to_paid' => $result['transitioned_to_paid'],
                    ];

                    $this->cacheStatusSnapshot($midtransOrderId, $payload, $result['order']);

                    return $response;
                });
        } catch (LockTimeoutException) {
            if (! $force) {
                $cached = $this->getCachedStatusSnapshot($midtransOrderId);

                if ($cached) {
                    return $cached;
                }
            }

            throw new ServiceUnavailableHttpException(null, 'Payment status is still being synchronized. Please retry in a moment.');
        }
    }

    public function syncOrderStatus(Order $order, bool $force = false, ?string $preferredReference = null): array
    {
        $this->ensureConfigured();

        $attemptReferences = collect([$preferredReference, $order->midtrans_order_id])
            ->merge(
                $order->payments()
                    ->where('provider', 'midtrans')
                    ->latest('id')
                    ->pluck('gateway_reference')
            )
            ->filter(fn ($reference) => is_string($reference) && trim($reference) !== '')
            ->map(fn ($reference) => (string) $reference)
            ->unique()
            ->values();

        $lastNotFound = null;
        $fallbackResponse = null;

        foreach ($attemptReferences as $attemptReference) {
            try {
                $result = $this->syncStatus($attemptReference, $force);
            } catch (RequestException $exception) {
                if (! $this->isMidtransOrderNotFound($exception)) {
                    throw $exception;
                }

                $lastNotFound = $exception;
                continue;
            }

            $freshOrder = ($result['order'] ?? $order)->fresh(['latestPayment']);
            $response = [
                'midtrans' => $result['midtrans'] ?? null,
                'order' => $freshOrder,
                'transitioned_to_paid' => (bool) ($result['transitioned_to_paid'] ?? false),
            ];

            if (in_array((string) $freshOrder->payment_status, ['paid', 'refunded'], true)) {
                return $response;
            }

            if ($attemptReference === (string) $freshOrder->midtrans_order_id) {
                $fallbackResponse = $response;
            } elseif ($fallbackResponse === null) {
                $fallbackResponse = $response;
            }
        }

        if ($fallbackResponse) {
            return $fallbackResponse;
        }

        if ($lastNotFound) {
            throw $lastNotFound;
        }

        return [
            'midtrans' => null,
            'order' => $order->fresh(['latestPayment']),
            'transitioned_to_paid' => false,
        ];
    }

    public function verifySignature(array $payload): bool
    {
        $signature = (string) ($payload['signature_key'] ?? '');
        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $serverKey = (string) config('midtrans.server_key');

        if ($signature === '' || $orderId === '' || $statusCode === '' || $grossAmount === '' || $serverKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId . $statusCode . $grossAmount . $serverKey);

        return hash_equals($expected, $signature);
    }

    private function applyPaymentStatus(Order $order, array $payload): void
    {
        $attemptReference = (string) ($payload['order_id'] ?? $order->midtrans_order_id);
        $previousPaymentStatus = (string) $order->payment_status;
        $transactionStatus = (string) ($payload['transaction_status'] ?? '');
        $fraudStatus = (string) ($payload['fraud_status'] ?? '');
        $incomingPaymentState = $this->mapTransactionStatus($transactionStatus, $fraudStatus);
        $paymentState = $this->resolveNextPaymentState($previousPaymentStatus, $incomingPaymentState);
        $isCurrentAttempt = $attemptReference !== '' && $attemptReference === (string) $order->midtrans_order_id;

        $payment = $order->payments()
            ->where('provider', 'midtrans')
            ->where('gateway_reference', $attemptReference)
            ->latest()
            ->first() ?? $order->payments()
            ->where('provider', 'midtrans')
            ->latest()
            ->first() ?? new Payment([
                'order_id' => $order->id,
                'provider' => 'midtrans',
            ]);

        $paymentPreviousStatus = (string) $payment->status;
        $paidAt = $paymentState === 'paid'
            ? $this->resolvePaymentTimestamp($payload['settlement_time'] ?? $payload['transaction_time'] ?? null)
            : $payment->paid_at;

        $expiredAt = $transactionStatus === 'expire'
            ? $this->resolvePaymentTimestamp($payload['transaction_time'] ?? null) ?? now()
            : $payment->expired_at;

        $payment->fill([
            'payment_method' => $payload['payment_type'] ?? 'midtrans',
            'status' => $paymentState,
            'gateway_reference' => $attemptReference !== '' ? $attemptReference : $order->midtrans_order_id,
            'snap_token' => $payment->snap_token,
            'redirect_url' => $payment->redirect_url,
            'gross_amount' => (float) ($payload['gross_amount'] ?? $order->total),
            'payload' => $payload,
            'paid_at' => $paidAt,
            'expired_at' => $expiredAt,
        ])->save();

        $shouldUpdateOrderState = $isCurrentAttempt
            || $paymentState === 'paid'
            || ($paymentState === 'refunded' && in_array($paymentPreviousStatus, ['paid', 'refunded'], true));

        if (! $shouldUpdateOrderState) {
            return;
        }

        $nextOrderStatus = $this->resolveOrderStatusForPaymentState((string) $order->status, $paymentState);

        $order->forceFill([
            'midtrans_order_id' => $paymentState === 'paid' ? $attemptReference : $order->midtrans_order_id,
            'payment_method' => 'midtrans',
            'payment_status' => $paymentState,
            'status' => $nextOrderStatus,
        ])->save();

        if ($previousPaymentStatus !== 'paid' && $paymentState === 'paid') {
            $this->orderStockService->commitReservation($order->fresh('items'));
        }

        if (
            $isCurrentAttempt
            && in_array($previousPaymentStatus, ['unpaid', 'pending'], true)
            && $paymentState === 'failed'
        ) {
            $this->orderStockService->releaseReservation($order->fresh('items'));
        }
    }

    private function mapTransactionStatus(string $transactionStatus, string $fraudStatus): string
    {
        return match ($transactionStatus) {
            'settlement' => 'paid',
            'capture' => $fraudStatus === 'challenge' ? 'pending' : 'paid',
            'pending' => 'pending',
            'refund', 'partial_refund' => 'refunded',
            'cancel', 'deny', 'expire', 'failure' => 'failed',
            default => 'pending',
        };
    }

    private function resolveOrderStatusForPaymentState(string $currentOrderStatus, string $paymentState): string
    {
        return match ($paymentState) {
            'paid' => in_array($currentOrderStatus, ['processing', 'shipped', 'delivered'], true)
                ? $currentOrderStatus
                : 'paid',
            'failed' => in_array($currentOrderStatus, ['cancelled', 'failed'], true)
                ? $currentOrderStatus
                : 'failed',
            'refunded' => $currentOrderStatus === 'delivered' ? 'delivered' : 'cancelled',
            default => in_array($currentOrderStatus, ['processing', 'shipped', 'delivered', 'cancelled'], true)
                ? $currentOrderStatus
                : 'pending',
        };
    }

    private function generateMidtransOrderId(Order $order): string
    {
        $reference = $order->order_number ?: 'ORDER-' . $order->id;

        return Str::upper($reference . '-' . Str::random(10));
    }

    private function midtransRequest(): PendingRequest
    {
        return Http::baseUrl((string) config('midtrans.api_url'))
            ->withBasicAuth((string) config('midtrans.server_key'), '')
            ->acceptJson()
            ->asJson()
            ->timeout((int) config('midtrans.timeout', 30));
    }

    private function midtransNotificationUrl(): ?string
    {
        $notificationUrl = trim((string) config('midtrans.notification_url', ''));

        return $notificationUrl !== '' ? $notificationUrl : null;
    }

    private function ensureConfigured(): void
    {
        if (blank(config('midtrans.server_key'))) {
            throw new ServiceUnavailableHttpException(null, 'Midtrans configuration is incomplete. Fill MIDTRANS_SERVER_KEY.');
        }
    }

    private function ensureOrderCanBeCharged(Order $order): void
    {
        if ((float) $order->total <= 0) {
            throw ValidationException::withMessages([
                'order_id' => 'Order total must be greater than zero.',
            ]);
        }

        if (round((float) $order->total) !== (float) $order->total) {
            throw ValidationException::withMessages([
                'order_id' => 'Midtrans requires gross_amount in whole IDR without decimal fractions.',
            ]);
        }

        if ($order->payment_status === 'paid') {
            throw ValidationException::withMessages([
                'order_id' => 'Order has already been paid.',
            ]);
        }

        if ($order->payment_status === 'refunded') {
            throw ValidationException::withMessages([
                'order_id' => 'Order refund has been finalized and cannot be charged again.',
            ]);
        }

        if ($order->status === 'cancelled') {
            throw ValidationException::withMessages([
                'order_id' => 'Cancelled order cannot continue to payment.',
            ]);
        }
    }

    private function midtransGrossAmount(Order $order): int
    {
        return (int) round((float) $order->total);
    }

    private function assertGrossAmountMatches(Order $order, array $payload): void
    {
        $expected = number_format((float) $order->total, 2, '.', '');
        $actual = number_format((float) ($payload['gross_amount'] ?? 0), 2, '.', '');

        if ($expected !== $actual) {
            throw new UnprocessableEntityHttpException('Gross amount mismatch for Midtrans notification.');
        }
    }

    private function resolvePaymentTimestamp(mixed $value): ?Carbon
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        return Carbon::parse($value);
    }

    private function transactionLockKey(int $orderId): string
    {
        return 'midtrans:create:' . $orderId;
    }

    private function statusSyncLockKey(string $midtransOrderId): string
    {
        return 'midtrans:sync:' . $midtransOrderId;
    }

    private function statusSnapshotCacheKey(string $midtransOrderId): string
    {
        return 'midtrans:status:' . $midtransOrderId;
    }

    private function resolveNextPaymentState(string $currentPaymentStatus, string $incomingPaymentState): string
    {
        $allowedTransitions = [
            'unpaid' => ['unpaid', 'pending', 'paid', 'failed'],
            'pending' => ['pending', 'paid', 'failed'],
            'paid' => ['paid', 'refunded'],
            'failed' => ['failed', 'pending', 'paid'],
            'refunded' => ['refunded'],
        ];

        $allowed = $allowedTransitions[$currentPaymentStatus] ?? [$currentPaymentStatus];

        return in_array($incomingPaymentState, $allowed, true)
            ? $incomingPaymentState
            : $currentPaymentStatus;
    }

    private function canReuseExistingPendingSession(Order $order, ?Payment $payment): bool
    {
        return (bool) (
            $order->midtrans_order_id
            && $payment?->status === 'pending'
            && $payment->snap_token
        );
    }

    private function resolveLatestMidtransPayment(Order $order): ?Payment
    {
        return $order->payments()
            ->where('provider', 'midtrans')
            ->latest()
            ->first();
    }

    private function shouldUpdateExistingPendingPayment(?Payment $payment): bool
    {
        return (bool) ($payment?->status === 'pending');
    }

    private function refreshPendingSessionState(Order $order, ?Payment $payment): array
    {
        if (! $this->canReuseExistingPendingSession($order, $payment)) {
            return [$order, $payment];
        }

        try {
            $this->syncStatus((string) $order->midtrans_order_id, true);
        } catch (RequestException $exception) {
            if (! $this->isMidtransOrderNotFound($exception)) {
                throw $exception;
            }

            $freshOrder = Order::query()->whereKey($order->id)->firstOrFail();

            return [$freshOrder, null];
        }

        $freshOrder = Order::query()->whereKey($order->id)->firstOrFail();

        return [$freshOrder, $this->resolveLatestMidtransPayment($freshOrder)];
    }

    private function restoreReservationForRetryIfNeeded(Order $order): void
    {
        if ($order->payment_status !== 'failed') {
            return;
        }

        $this->orderStockService->restoreReleasedReservation($order);
    }

    private function getCachedStatusSnapshot(string $midtransOrderId): ?array
    {
        $snapshot = Cache::get($this->statusSnapshotCacheKey($midtransOrderId));

        if (! is_array($snapshot) || ! array_key_exists('midtrans', $snapshot)) {
            return null;
        }

        $order = null;
        $orderId = $snapshot['order_id'] ?? null;

        if (is_numeric($orderId)) {
            $order = Order::query()
                ->with('latestPayment')
                ->find((int) $orderId);
        }

        return [
            'midtrans' => is_array($snapshot['midtrans']) ? $snapshot['midtrans'] : [],
            'order' => $order,
            'transitioned_to_paid' => false,
        ];
    }

    private function cacheStatusSnapshot(string $midtransOrderId, array $payload, ?Order $order): void
    {
        Cache::put(
            $this->statusSnapshotCacheKey($midtransOrderId),
            [
                'midtrans' => $payload,
                'order_id' => $order?->id,
            ],
            now()->addSeconds($this->statusSnapshotTtlSeconds($order, $payload))
        );
    }

    private function statusSnapshotTtlSeconds(?Order $order, array $payload): int
    {
        $paymentState = $order?->payment_status ?: $this->mapTransactionStatus(
            (string) ($payload['transaction_status'] ?? ''),
            (string) ($payload['fraud_status'] ?? '')
        );

        return in_array((string) $paymentState, self::TERMINAL_PAYMENT_STATUSES, true)
            ? self::STATUS_SYNC_TERMINAL_CACHE_SECONDS
            : self::STATUS_SYNC_PENDING_CACHE_SECONDS;
    }

    public function isMidtransOrderNotFound(Throwable $exception): bool
    {
        if (! $exception instanceof RequestException) {
            return false;
        }

        return $exception->response?->status() === 404;
    }

    private function resolveOrderForPaymentAttempt(string $midtransOrderId, bool $forUpdate = false): ?Order
    {
        $orderQuery = Order::query()
            ->where('midtrans_order_id', $midtransOrderId);

        if ($forUpdate) {
            $orderQuery->lockForUpdate();
        }

        $order = $orderQuery->first();

        if ($order) {
            return $order;
        }

        $paymentQuery = Payment::query()
            ->where('provider', 'midtrans')
            ->where('gateway_reference', $midtransOrderId)
            ->latest('id');

        if ($forUpdate) {
            $paymentQuery->lockForUpdate();
        }

        $payment = $paymentQuery->first();

        if (! $payment) {
            return null;
        }

        $relatedOrderQuery = Order::query()->whereKey($payment->order_id);

        if ($forUpdate) {
            $relatedOrderQuery->lockForUpdate();
        }

        return $relatedOrderQuery->first();
    }
}

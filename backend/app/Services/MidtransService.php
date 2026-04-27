<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Payment;
use App\Services\OrderStockService;
use Carbon\Carbon;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class MidtransService
{
    public function __construct(
        private readonly OrderStockService $orderStockService,
    ) {
    }

    public function createTransaction(Order $order): array
    {
        $this->ensureConfigured();
        $this->ensureOrderCanBeCharged($order);

        $existingPayment = $order->payments()
            ->where('provider', 'midtrans')
            ->latest()
            ->first();

        if (
            $order->midtrans_order_id &&
            $existingPayment?->status === 'pending' &&
            $existingPayment->snap_token
        ) {
            return [
                'order_id' => $order->midtrans_order_id,
                'snap_token' => $existingPayment->snap_token,
                'redirect_url' => $existingPayment->redirect_url,
            ];
        }

        $midtransOrderId = $order->midtrans_order_id ?: $this->generateMidtransOrderId($order);

        $payload = [
            'transaction_details' => [
                'order_id' => $midtransOrderId,
                'gross_amount' => $this->midtransGrossAmount($order),
            ],
            'customer_details' => [
                'first_name' => $order->customer_name,
                'email' => $order->customer_email,
                'phone' => $order->customer_phone,
            ],
            'credit_card' => [
                'secure' => config('midtrans.is_3ds'),
            ],
        ];

        $response = $this->midtransRequest()
            ->post('/snap/v1/transactions', $payload)
            ->throw()
            ->json();

        DB::transaction(function () use ($order, $midtransOrderId, $response, $existingPayment) {
            $order->forceFill([
                'midtrans_order_id' => $midtransOrderId,
                'payment_method' => 'midtrans',
                'status' => 'pending',
                'payment_status' => 'pending',
            ])->save();

            $payment = $existingPayment ?? new Payment([
                'order_id' => $order->id,
                'provider' => 'midtrans',
            ]);

            $payment->fill([
                'payment_method' => 'midtrans',
                'status' => 'pending',
                'gateway_reference' => $midtransOrderId,
                'snap_token' => $response['token'] ?? null,
                'redirect_url' => $response['redirect_url'] ?? null,
                'gross_amount' => $order->total,
                'payload' => $response,
            ])->save();
        });

        return [
            'order_id' => $midtransOrderId,
            'snap_token' => $response['token'] ?? null,
            'redirect_url' => $response['redirect_url'] ?? null,
        ];
    }

    public function handleNotification(array $payload): array
    {
        $this->ensureConfigured();

        if (! $this->verifySignature($payload)) {
            throw new AccessDeniedHttpException('Invalid Midtrans signature key.');
        }

        return DB::transaction(function () use ($payload) {
            $order = Order::query()
                ->where('midtrans_order_id', (string) $payload['order_id'])
                ->lockForUpdate()
                ->firstOrFail();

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
    }

    public function syncStatus(string $midtransOrderId): array
    {
        $this->ensureConfigured();

        $payload = $this->midtransRequest()
            ->get('/v2/' . urlencode($midtransOrderId) . '/status')
            ->throw()
            ->json();

        $order = Order::query()
            ->where('midtrans_order_id', $midtransOrderId)
            ->first();

        $result = [
            'order' => $order,
            'previous_payment_status' => $order?->payment_status,
            'transitioned_to_paid' => false,
        ];

        if ($order) {
            $result = DB::transaction(function () use ($order, $payload) {
                $lockedOrder = Order::query()
                    ->whereKey($order->id)
                    ->lockForUpdate()
                    ->firstOrFail();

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

        return [
            'midtrans' => $payload,
            'order' => $result['order'],
            'transitioned_to_paid' => $result['transitioned_to_paid'],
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
        $previousPaymentStatus = (string) $order->payment_status;
        $transactionStatus = (string) ($payload['transaction_status'] ?? '');
        $fraudStatus = (string) ($payload['fraud_status'] ?? '');
        $paymentState = $this->mapTransactionStatus($transactionStatus, $fraudStatus);

        $payment = $order->payments()
            ->where('provider', 'midtrans')
            ->latest()
            ->first() ?? new Payment([
                'order_id' => $order->id,
                'provider' => 'midtrans',
            ]);

        $paidAt = $paymentState === 'paid'
            ? $this->resolvePaymentTimestamp($payload['settlement_time'] ?? $payload['transaction_time'] ?? null)
            : $payment->paid_at;

        $expiredAt = $transactionStatus === 'expire'
            ? $this->resolvePaymentTimestamp($payload['transaction_time'] ?? null) ?? now()
            : $payment->expired_at;

        $payment->fill([
            'payment_method' => $payload['payment_type'] ?? 'midtrans',
            'status' => $paymentState,
            'gateway_reference' => $payload['transaction_id'] ?? $order->midtrans_order_id,
            'snap_token' => $payment->snap_token,
            'redirect_url' => $payment->redirect_url,
            'gross_amount' => (float) ($payload['gross_amount'] ?? $order->total),
            'payload' => $payload,
            'paid_at' => $paidAt,
            'expired_at' => $expiredAt,
        ])->save();

        $order->forceFill([
            'payment_method' => 'midtrans',
            'payment_status' => $paymentState,
            'status' => $this->mapOrderStatus($paymentState),
        ])->save();

        if ($previousPaymentStatus !== 'paid' && $paymentState === 'paid') {
            $this->orderStockService->commitReservation($order->fresh('items'));
        }

        if (in_array($previousPaymentStatus, ['unpaid', 'pending'], true) && $paymentState === 'failed') {
            $this->orderStockService->releaseReservation($order->fresh('items'));
        }
    }

    private function mapTransactionStatus(string $transactionStatus, string $fraudStatus): string
    {
        return match ($transactionStatus) {
            'settlement' => 'paid',
            'capture' => $fraudStatus === 'challenge' ? 'pending' : 'paid',
            'pending' => 'pending',
            'cancel', 'deny', 'expire', 'failure' => 'failed',
            default => 'pending',
        };
    }

    private function mapOrderStatus(string $paymentState): string
    {
        return match ($paymentState) {
            'paid' => 'paid',
            'failed' => 'failed',
            default => 'pending',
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
}

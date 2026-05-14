<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\MidtransService;
use App\Services\OrderMailService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Throwable;

class PaymentController extends Controller
{
    public function __construct(
        private readonly MidtransService $midtransService,
        private readonly OrderMailService $orderMailService,
    ) {
    }

    public function create(Request $request)
    {
        try {
            $data = $request->validate([
                'order_id' => 'required|string|max:255',
            ]);

            $order = $this->resolveOwnedOrder($request, $data['order_id']);
            $transaction = $this->midtransService->createTransaction($order);
            $order->refresh();

            return response()->json([
                'message' => 'Midtrans transaction created successfully.',
                'data' => [
                    'order_id' => $transaction['order_id'],
                    'snap_token' => $transaction['snap_token'],
                    'redirect_url' => $transaction['redirect_url'],
                    'snap_js_url' => config('midtrans.snap_js_url'),
                    'client_key' => config('midtrans.client_key'),
                    'local_order' => [
                        'id' => $order->id,
                        'order_number' => $order->order_number,
                        'total' => $order->total,
                        'status' => $order->status,
                        'payment_status' => $order->payment_status,
                    ],
                ],
            ]);
        } catch (Throwable $exception) {
            throw $this->mapMidtransException($exception, 'midtrans_create_failed');
        }
    }

    public function notification(Request $request)
    {
        try {
            $payload = $request->all();

            validator($payload, [
                'order_id' => 'required|string',
                'status_code' => 'required|string',
                'gross_amount' => 'required',
                'signature_key' => 'required|string',
                'transaction_status' => 'required|string',
                'transaction_id' => 'nullable|string',
                'payment_type' => 'nullable|string',
                'fraud_status' => 'nullable|string',
                'settlement_time' => 'nullable|string',
                'transaction_time' => 'nullable|string',
            ])->validate();

            $result = $this->midtransService->handleNotification($payload);
            $order = $result['order'];

            if ($result['transitioned_to_paid']) {
                $this->orderMailService->sendOrderPaidMail($order);
            }

            return response()->json([
                'message' => 'Notification processed successfully.',
                'data' => [
                    'order_id' => $order->id,
                    'midtrans_order_id' => $order->midtrans_order_id,
                    'status' => $order->status,
                    'payment_status' => $order->payment_status,
                ],
            ]);
        } catch (Throwable $exception) {
            throw $this->mapMidtransException($exception, 'midtrans_notification_failed');
        }
    }

    public function status(Request $request, string $orderId)
    {
        try {
            $order = $this->resolveOwnedOrderByMidtransId($request, $orderId);
            $result = $this->midtransService->syncOrderStatus($order, $request->boolean('force'), $orderId);
            $midtransStatus = $result['midtrans'];
            $order = ($result['order'] ?? $order)->fresh()->load('latestPayment');

            if ($result['transitioned_to_paid']) {
                $this->orderMailService->sendOrderPaidMail($order);
            }

            return response()->json([
                'message' => 'Midtrans status fetched successfully.',
                'data' => [
                    'order' => [
                        'id' => $order->id,
                        'order_number' => $order->order_number,
                        'midtrans_order_id' => $order->midtrans_order_id,
                        'total' => $order->total,
                        'status' => $order->status,
                        'payment_status' => $order->payment_status,
                        'latest_payment' => $order->latestPayment,
                    ],
                    'midtrans' => $midtransStatus,
                ],
            ]);
        } catch (RequestException $exception) {
            if (! $this->midtransService->isMidtransOrderNotFound($exception)) {
                throw $this->mapMidtransException($exception, 'midtrans_status_sync_failed');
            }

            $order = $this->resolveOwnedOrderByMidtransId($request, $orderId)->load('latestPayment');

            return response()->json([
                'message' => 'Sesi pembayaran sebelumnya sudah tidak tersedia. Buka ulang halaman pembayaran untuk membuat sesi Midtrans yang baru.',
                'data' => [
                    'order' => [
                        'id' => $order->id,
                        'order_number' => $order->order_number,
                        'midtrans_order_id' => $order->midtrans_order_id,
                        'total' => $order->total,
                        'status' => $order->status,
                        'payment_status' => $order->payment_status,
                        'latest_payment' => $order->latestPayment,
                    ],
                    'midtrans' => null,
                    'can_reopen_payment' => true,
                ],
            ]);
        } catch (Throwable $exception) {
            throw $this->mapMidtransException($exception, 'midtrans_status_sync_failed');
        }
    }

    private function resolveOwnedOrder(Request $request, string $identifier): Order
    {
        $user = $request->user();

        $query = Order::query()
            ->where(function (Builder $builder) use ($identifier) {
                $builder->where('order_number', $identifier);

                if (is_numeric($identifier)) {
                    $builder->orWhere('id', (int) $identifier);
                }
            });

        if (! $user->isAdmin()) {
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

        return $query->firstOrFail();
    }

    private function resolveOwnedOrderByMidtransId(Request $request, string $midtransOrderId): Order
    {
        $user = $request->user();

        $query = Order::query()->where(function (Builder $builder) use ($midtransOrderId) {
            $builder
                ->where('midtrans_order_id', $midtransOrderId)
                ->orWhereHas('payments', function (Builder $paymentQuery) use ($midtransOrderId) {
                    $paymentQuery
                        ->where('provider', 'midtrans')
                        ->where('gateway_reference', $midtransOrderId);
                });
        });

        if (! $user->isAdmin()) {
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

        return $query->firstOrFail();
    }

    private function mapMidtransException(Throwable $exception, string $event): Throwable
    {
        if (
            $exception instanceof ValidationException
            || $exception instanceof AccessDeniedHttpException
            || $exception instanceof UnprocessableEntityHttpException
            || $exception instanceof ServiceUnavailableHttpException
            || $exception instanceof ModelNotFoundException
        ) {
            Log::warning('Midtrans flow handled with client-facing error.', [
                'event' => $event,
                'message' => $exception->getMessage(),
            ]);

            return $exception;
        }

        Log::error('Midtrans flow failed unexpectedly.', [
            'event' => $event,
            'message' => $exception->getMessage(),
        ]);

        return $exception;
    }
}

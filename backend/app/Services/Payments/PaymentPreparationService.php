<?php

namespace App\Services\Payments;

use App\Models\Order;
use App\Models\Payment;

class PaymentPreparationService
{
    public function initialize(Order $order): Payment
    {
        $provider = $this->resolveProvider($order->payment_method);

        return Payment::create([
            'order_id' => $order->id,
            'provider' => $provider,
            'payment_method' => $order->payment_method,
            'status' => 'pending',
            'gross_amount' => $order->total,
            'payload' => [
                'order_number' => $order->order_number,
                'customer_email' => $order->customer_email,
                'provider_ready' => $provider === 'midtrans' ? false : null,
            ],
        ]);
    }

    private function resolveProvider(?string $paymentMethod): string
    {
        return $paymentMethod === 'midtrans' ? 'midtrans' : 'manual';
    }
}

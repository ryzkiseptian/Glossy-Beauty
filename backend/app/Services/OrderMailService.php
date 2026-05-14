<?php

namespace App\Services;

use App\Mail\OrderPaidMail;
use App\Mail\OrderPlacedMail;
use App\Mail\OrderStatusUpdatedMail;
use App\Models\Order;
use App\Support\OrderStatusLabel;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class OrderMailService
{
    public function sendOrderPlacedMail(Order $order): void
    {
        $this->send(
            $order,
            new OrderPlacedMail($order),
            'Order confirmation email failed to send.'
        );
    }

    public function sendOrderPaidMail(Order $order): void
    {
        $this->send(
            $order,
            new OrderPaidMail($order),
            'Order paid email failed to send.'
        );
    }

    public function sendOrderStatusUpdatedMail(Order $order, string $previousStatus): void
    {
        $currentStatus = (string) $order->status;

        if ($currentStatus === '' || OrderStatusLabel::normalize($currentStatus) === OrderStatusLabel::normalize($previousStatus)) {
            return;
        }

        if (! in_array(OrderStatusLabel::normalize($currentStatus), ['processing', 'shipped', 'delivered', 'cancelled', 'cancel', 'failed'], true)) {
            return;
        }

        $this->send(
            $order,
            new OrderStatusUpdatedMail($order, $previousStatus, $currentStatus),
            'Order status update email failed to send.'
        );
    }

    private function send(Order $order, object $mailable, string $logMessage): void
    {
        if (! $order->customer_email) {
            return;
        }

        try {
            Mail::to($order->customer_email)->queue($mailable);
        } catch (\Throwable $exception) {
            Log::warning($logMessage, [
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'email' => $order->customer_email,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}

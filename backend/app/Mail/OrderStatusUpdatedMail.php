<?php

namespace App\Mail;

use App\Models\Order;
use App\Support\OrderStatusLabel;
use App\Support\PaymentChannelLabel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderStatusUpdatedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public Order $order,
        public string $previousStatus,
        public string $currentStatus,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Update pesanan - ' . $this->order->order_number,
        );
    }

    public function content(): Content
    {
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://127.0.0.1:5173'), '/');
        $payment = $this->order->latestPayment;

        return new Content(
            view: 'emails.orders.status-updated',
            with: [
                'order' => $this->order,
                'gatewayLabel' => PaymentChannelLabel::gateway($this->order),
                'channelLabel' => PaymentChannelLabel::channel($payment, $this->order),
                'orderUrl' => $frontendUrl . '/pesanan/' . $this->order->order_number,
                'statusLabel' => OrderStatusLabel::label($this->currentStatus),
                'statusDescription' => OrderStatusLabel::description($this->currentStatus),
                'previousStatusLabel' => OrderStatusLabel::label($this->previousStatus),
            ],
        );
    }
}

<?php

namespace App\Mail;

use App\Models\Order;
use App\Support\PaymentChannelLabel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderPlacedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public Order $order
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Pesanan kamu sudah tercatat - ' . $this->order->order_number,
        );
    }

    public function content(): Content
    {
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://127.0.0.1:5173'), '/');
        $payment = $this->order->latestPayment;

        return new Content(
            view: 'emails.orders.placed',
            with: [
                'order' => $this->order,
                'gatewayLabel' => PaymentChannelLabel::gateway($this->order),
                'channelLabel' => PaymentChannelLabel::channel($payment, $this->order),
                'orderUrl' => $frontendUrl . '/pesanan/' . $this->order->order_number,
            ],
        );
    }
}

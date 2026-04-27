<?php

namespace App\Support;

use App\Models\Order;
use App\Models\Payment;

class PaymentChannelLabel
{
    public static function gateway(?Order $order): string
    {
        $payment = $order?->latestPayment;
        $isMidtrans = $order?->payment_method === 'midtrans' || $payment?->provider === 'midtrans';

        return $isMidtrans
            ? 'Midtrans'
            : (string) ($order?->payment_method ?: '-');
    }

    public static function channel(?Payment $payment, ?Order $order = null): string
    {
        $payload = is_array($payment?->payload) ? $payment->payload : [];
        $paymentType = self::normalize((string) ($payment?->payment_method ?: ($payload['payment_type'] ?? '')));

        return match ($paymentType) {
            'qris' => 'QRIS',
            'gopay' => 'GoPay',
            'shopeepay' => 'ShopeePay',
            'credit_card' => 'Kartu Kredit / Debit',
            'echannel' => 'Mandiri Bill Payment',
            'akulaku' => 'Akulaku',
            'cstore' => self::headline((string) ($payload['store'] ?? 'Convenience Store')),
            'bank_transfer' => self::virtualAccountLabel($payload),
            '', 'midtrans' => $order?->payment_status === 'paid'
                ? 'Midtrans'
                : 'Pilih di halaman pembayaran',
            default => self::headline(str_replace('_', ' ', $paymentType)),
        };
    }

    private static function virtualAccountLabel(array $payload): string
    {
        $bank = $payload['va_numbers'][0]['bank']
            ?? $payload['bank']
            ?? (isset($payload['permata_va_number']) ? 'permata' : '');

        $bankLabel = self::headline((string) $bank);

        return $bankLabel !== ''
            ? "{$bankLabel} Virtual Account"
            : 'Virtual Account';
    }

    private static function headline(string $value): string
    {
        $value = trim($value);

        if ($value === '') {
            return '';
        }

        return collect(preg_split('/[\s_-]+/', $value) ?: [])
            ->filter()
            ->map(fn (string $part) => mb_strtoupper(mb_substr($part, 0, 1)) . mb_strtolower(mb_substr($part, 1)))
            ->implode(' ');
    }

    private static function normalize(string $value): string
    {
        return mb_strtolower(trim($value));
    }
}

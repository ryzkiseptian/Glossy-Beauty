<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

class CheckoutVoucherService
{
    public function apply(?string $code, float $subtotal): array
    {
        $normalizedCode = $this->normalizeCode($code);

        if ($normalizedCode === '') {
            throw ValidationException::withMessages([
                'promo_code' => 'Kode voucher wajib diisi.',
            ]);
        }

        $voucher = $this->catalog()[$normalizedCode] ?? null;

        if (! is_array($voucher)) {
            throw ValidationException::withMessages([
                'promo_code' => 'Kode voucher tidak valid.',
            ]);
        }

        $minimumSubtotal = (float) ($voucher['minimum_subtotal'] ?? 0);

        if ($subtotal < $minimumSubtotal) {
            throw ValidationException::withMessages([
                'promo_code' => $this->buildMinimumSubtotalMessage(
                    $normalizedCode,
                    $minimumSubtotal,
                    $subtotal,
                ),
            ]);
        }

        return [
            'code' => $normalizedCode,
            'name' => $voucher['name'],
            'description' => $voucher['description'],
            'percent' => $voucher['percent'],
            'minimum_subtotal' => $minimumSubtotal,
            'discount_amount' => $this->roundToWholeRupiah(
                min($subtotal, $subtotal * ($voucher['percent'] / 100))
            ),
        ];
    }

    public function discountFor(?string $code, float $subtotal): float
    {
        if ($this->normalizeCode($code) === '') {
            return 0;
        }

        return $this->apply($code, $subtotal)['discount_amount'];
    }

    public function list(): array
    {
        $catalog = $this->catalog();

        return array_values(array_map(
            fn (array $voucher, string $code) => [
                'code' => $code,
                'name' => $voucher['name'],
                'description' => $voucher['description'],
                'percent' => $voucher['percent'],
                'minimum_subtotal' => (float) $voucher['minimum_subtotal'],
            ],
            $catalog,
            array_keys($catalog)
        ));
    }

    private function catalog(): array
    {
        return [
            'GLOSSY5' => [
                'name' => 'Glossy Hemat 5%',
                'description' => 'Diskon 5% untuk checkout minimum Rp 50.000.',
                'percent' => 5,
                'minimum_subtotal' => 50000,
            ],
            'GLOSSY10' => [
                'name' => 'Glossy Bestie 10%',
                'description' => 'Diskon 10% untuk checkout minimum Rp 100.000.',
                'percent' => 10,
                'minimum_subtotal' => 100000,
            ],
        ];
    }

    private function normalizeCode(?string $code): string
    {
        return strtoupper(trim((string) $code));
    }

    private function formatRupiah(float $amount): string
    {
        return 'Rp ' . number_format($amount, 0, ',', '.');
    }

    private function roundToWholeRupiah(float $amount): float
    {
        return (float) round($amount, 0, PHP_ROUND_HALF_UP);
    }

    private function buildMinimumSubtotalMessage(string $code, float $minimumSubtotal, float $subtotal): string
    {
        $remaining = max(0, $minimumSubtotal - $subtotal);

        return sprintf(
            'Voucher %s berlaku mulai subtotal produk %s. Tambah %s lagi untuk menggunakannya.',
            $code,
            $this->formatRupiah($minimumSubtotal),
            $this->formatRupiah($remaining),
        );
    }
}

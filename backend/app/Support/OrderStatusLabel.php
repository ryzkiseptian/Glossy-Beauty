<?php

namespace App\Support;

class OrderStatusLabel
{
    public static function label(?string $status): string
    {
        return match (self::normalize($status)) {
            'pending' => 'Menunggu Pembayaran',
            'paid' => 'Siap Diproses',
            'processing' => 'Sedang Diproses',
            'shipped' => 'Sedang Dikirim',
            'delivered' => 'Sudah Diterima',
            'cancel', 'cancelled' => 'Dibatalkan',
            'failed' => 'Gagal',
            default => 'Status Diperbarui',
        };
    }

    public static function description(?string $status): string
    {
        return match (self::normalize($status)) {
            'pending' => 'Pesananmu sudah tercatat. Tinggal selesaikan pembayaran agar kami bisa memprosesnya.',
            'paid' => 'Pembayaran berhasil diterima dan pesananmu siap masuk ke proses berikutnya.',
            'processing' => 'Tim kami sedang menyiapkan pesananmu dengan hati-hati.',
            'shipped' => 'Pesananmu sudah dikirim dan sedang dalam perjalanan ke alamat tujuan.',
            'delivered' => 'Pesananmu sudah sampai. Semoga kamu suka dengan pilihannya.',
            'cancel', 'cancelled' => 'Pesanan ini dibatalkan. Jika ini tidak sesuai, kamu bisa hubungi tim kami.',
            'failed' => 'Pesanan belum bisa dilanjutkan. Silakan cek detail pesanan untuk informasi lebih lanjut.',
            default => 'Ada pembaruan terbaru pada pesananmu.',
        };
    }

    public static function normalize(?string $status): string
    {
        return mb_strtolower(trim((string) $status));
    }
}

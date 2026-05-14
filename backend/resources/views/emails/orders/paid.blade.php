<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pembayaran Berhasil</title>
</head>
<body style="margin:0; padding:0; background-color:#f7f1ef; font-family:Arial, Helvetica, sans-serif; color:#2b2527;">
    @php
        $shippingLabel = trim((string) $order->shipping_method . ' ' . (string) $order->shipping_service);
    @endphp
    <div style="max-width:640px; margin:0 auto; padding:32px 16px;">
        <div style="background:#ffffff; border:1px solid #f0e4e0; border-radius:24px; overflow:hidden;">
            <div style="padding:32px; background:linear-gradient(135deg, #f8fff9 0%, #ffffff 100%); border-bottom:1px solid #f0e4e0;">
                <p style="margin:0 0 8px; font-size:12px; letter-spacing:0.18em; text-transform:uppercase; color:#2f8a57; font-weight:700;">
                    Glossy Beauty
                </p>
                <h1 style="margin:0; font-size:28px; line-height:1.25;">
                    Pembayaran kamu berhasil
                </h1>
                <p style="margin:16px 0 0; font-size:15px; line-height:1.7; color:#5e575a;">
                    Halo {{ $order->customer_name }}, pembayaran untuk pesananmu sudah kami terima dan pesanan siap diproses.
                </p>
            </div>

            <div style="padding:32px;">
                <div style="border:1px solid #dcefe2; border-radius:20px; padding:20px; background:#f6fcf7;">
                    <p style="margin:0 0 8px; font-size:12px; text-transform:uppercase; letter-spacing:0.18em; color:#6f6669; font-weight:700;">
                        Nomor pesanan
                    </p>
                    <p style="margin:0; font-size:24px; color:#2f8a57; font-weight:700;">
                        {{ $order->order_number }}
                    </p>
                </div>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:24px; border-collapse:collapse;">
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Total dibayar customer</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">Rp {{ number_format((float) $order->total, 0, ',', '.') }}</td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Subtotal produk</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">Rp {{ number_format((float) $order->subtotal, 0, ',', '.') }}</td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Diskon voucher</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">
                            {{ (float) $order->discount_amount > 0 ? '-Rp ' . number_format((float) $order->discount_amount, 0, ',', '.') : 'Rp 0' }}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Ongkir dibayar</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">Rp {{ number_format((float) $order->shipping_cost, 0, ',', '.') }}</td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Gateway pembayaran</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">{{ $gatewayLabel }}</td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Metode dipilih</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">{{ $channelLabel }}</td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Status pembayaran</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">LUNAS</td>
                    </tr>
                    @if ($shippingLabel !== '')
                        <tr>
                            <td style="padding:10px 0; color:#6f6669;">Kurir</td>
                            <td style="padding:10px 0; text-align:right; font-weight:700;">{{ $shippingLabel }}</td>
                        </tr>
                    @endif
                </table>

                <div style="margin-top:28px;">
                    <a
                        href="{{ $orderUrl }}"
                        style="display:inline-block; background:#2f8a57; color:#ffffff; text-decoration:none; font-weight:700; padding:14px 22px; border-radius:999px;"
                    >
                        Lihat Detail Pesanan
                    </a>
                </div>

                <p style="margin:24px 0 0; font-size:14px; line-height:1.7; color:#6f6669;">
                    Terima kasih sudah berbelanja di Glossy Beauty. Pesananmu akan lanjut ke proses pengemasan dan pengiriman, dan detail pesanan bisa kamu pantau kapan saja dari halaman pesanan.
                </p>
            </div>
        </div>
    </div>
</body>
</html>

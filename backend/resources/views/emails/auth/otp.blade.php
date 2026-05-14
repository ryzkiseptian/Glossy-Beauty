<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kode OTP Glossy Beauty</title>
</head>
<body style="margin:0; padding:0; background-color:#f7f1ef; font-family:Arial, Helvetica, sans-serif; color:#2b2527;">
    <div style="max-width:640px; margin:0 auto; padding:32px 16px;">
        <div style="background:#ffffff; border:1px solid #f0e4e0; border-radius:24px; overflow:hidden;">
            <div style="padding:32px; background:linear-gradient(135deg, #fff7f4 0%, #fff 100%); border-bottom:1px solid #f0e4e0;">
                <p style="margin:0 0 8px; font-size:12px; letter-spacing:0.18em; text-transform:uppercase; color:#b4546c; font-weight:700;">
                    Glossy Beauty
                </p>
                <h1 style="margin:0; font-size:28px; line-height:1.25;">
                    Kode OTP untuk {{ $intentLabel }}
                </h1>
                <p style="margin:16px 0 0; font-size:15px; line-height:1.7; color:#5e575a;">
                    Gunakan kode OTP berikut untuk melanjutkan proses {{ $intentLabel }}. Demi keamanan, kode ini hanya berlaku sementara dan tidak perlu dibagikan ke siapa pun.
                </p>
            </div>

            <div style="padding:32px;">
                <div style="border:1px solid #f0e4e0; border-radius:20px; padding:24px; background:#fcf8f7; text-align:center;">
                    <p style="margin:0 0 8px; font-size:12px; text-transform:uppercase; letter-spacing:0.18em; color:#8c7c82; font-weight:700;">
                        Kode OTP
                    </p>
                    <p style="margin:0; font-size:36px; letter-spacing:0.28em; color:#b4546c; font-weight:700;">
                        {{ $otp }}
                    </p>
                </div>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:24px; border-collapse:collapse;">
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Digunakan untuk</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">{{ ucfirst($intentLabel) }}</td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Masa berlaku</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">{{ $expiresInMinutes }} menit</td>
                    </tr>
                    <tr>
                        <td style="padding:10px 0; color:#6f6669;">Catatan keamanan</td>
                        <td style="padding:10px 0; text-align:right; font-weight:700;">Jangan bagikan kode ini</td>
                    </tr>
                </table>

                <div style="margin-top:24px; border:1px solid #f0e4e0; border-radius:18px; padding:16px 18px; background:#fffdfc;">
                    <p style="margin:0; font-size:14px; line-height:1.7; color:#6f6669;">
                        Jika kamu tidak merasa melakukan permintaan ini, abaikan email ini. Kode OTP akan kedaluwarsa otomatis setelah masa berlaku berakhir.
                    </p>
                </div>
            </div>
        </div>
    </div>
</body>
</html>

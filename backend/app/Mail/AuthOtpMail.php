<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AuthOtpMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $otp,
        public string $intent = 'login',
        public int $expiresInMinutes = 5,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->intent === 'register'
                ? 'Kode OTP Verifikasi Akun Glossy Beauty'
                : 'Kode OTP Login Glossy Beauty',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.auth.otp',
            with: [
                'otp' => $this->otp,
                'intentLabel' => $this->intent === 'register' ? 'verifikasi akun' : 'login',
                'expiresInMinutes' => $this->expiresInMinutes,
            ],
        );
    }
}

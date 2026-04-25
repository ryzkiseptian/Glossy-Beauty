<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = [
        'order_id',
        'provider',
        'payment_method',
        'status',
        'gateway_reference',
        'snap_token',
        'redirect_url',
        'gross_amount',
        'payload',
        'paid_at',
        'expired_at',
    ];

    protected $casts = [
        'gross_amount' => 'decimal:2',
        'payload' => 'array',
        'paid_at' => 'datetime',
        'expired_at' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    protected $fillable = [
        'user_id',
        'created_by_user_id',
        'updated_by_user_id',
        'order_number',
        'midtrans_order_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'shipping_address',
        'shipping_province',
        'shipping_destination_id',
        'shipping_destination_type',
        'shipping_city',
        'shipping_district',
        'shipping_subdistrict',
        'shipping_postal_code',
        'payment_method',
        'shipping_method',
        'shipping_service',
        'shipping_receipt_number',
        'shipping_tracking_url',
        'promo_code',
        'notes',
        'subtotal',
        'shipping_cost',
        'discount_amount',
        'payment_gateway_fee',
        'shipping_subsidy_cost',
        'packaging_cost',
        'other_operational_cost',
        'total',
        'status',
        'payment_status',
    ];

    protected $casts = [
        'subtotal' => 'decimal:2',
        'shipping_cost' => 'decimal:2',
        'discount_amount' => 'decimal:2',
        'payment_gateway_fee' => 'decimal:2',
        'shipping_subsidy_cost' => 'decimal:2',
        'packaging_cost' => 'decimal:2',
        'other_operational_cost' => 'decimal:2',
        'total' => 'decimal:2',
        'shipped_at' => 'datetime',
        'delivered_at' => 'datetime',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by_user_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function latestPayment(): HasOne
    {
        return $this->hasOne(Payment::class)->latestOfMany('updated_at');
    }
}

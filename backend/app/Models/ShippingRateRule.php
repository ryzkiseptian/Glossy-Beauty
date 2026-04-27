<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShippingRateRule extends Model
{
    protected $fillable = [
        'shipping_zone_id',
        'shipping_method_id',
        'locality_code',
        'service_family',
        'district_keyword',
        'subdistrict_keyword',
        'postal_code_prefix',
        'price_adjustment',
        'free_shipping_min_subtotal',
        'minimum_order_subtotal',
        'maximum_order_subtotal',
        'description',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'price_adjustment' => 'decimal:2',
        'free_shipping_min_subtotal' => 'decimal:2',
        'minimum_order_subtotal' => 'decimal:2',
        'maximum_order_subtotal' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function zone(): BelongsTo
    {
        return $this->belongsTo(ShippingZone::class, 'shipping_zone_id');
    }

    public function method(): BelongsTo
    {
        return $this->belongsTo(ShippingMethod::class, 'shipping_method_id');
    }
}

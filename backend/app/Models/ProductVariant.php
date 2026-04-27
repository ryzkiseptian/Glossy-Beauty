<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ProductVariant extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'product_id',
        'shade_name',
        'shade_code',
        'sku',
        'name',
        'slug',
        'image',
        'price',
        'stock',
        'weight_grams',
        'length_cm',
        'width_cm',
        'height_cm',
        'sort_order',
        'is_active',
    ];

    protected $appends = ['image_url', 'effective_price'];

    protected $casts = [
        'price' => 'decimal:2',
        'stock' => 'integer',
        'weight_grams' => 'integer',
        'length_cm' => 'decimal:2',
        'width_cm' => 'decimal:2',
        'height_cm' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function getImageUrlAttribute(): ?string
    {
        $image = $this->image;

        if (! $image) {
            return null;
        }

        if (filter_var($image, FILTER_VALIDATE_URL)) {
            return $image;
        }

        return asset('storage/' . $image);
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function getShadeNameAttribute($value): string
    {
        return $value ?: (string) ($this->attributes['name'] ?? '');
    }

    public function getNameAttribute($value): string
    {
        return $value ?: (string) ($this->attributes['shade_name'] ?? '');
    }

    public function getEffectivePriceAttribute(): float
    {
        if ($this->price !== null) {
            return (float) $this->price;
        }

        if ($this->relationLoaded('product') && $this->product) {
            return (float) $this->product->price;
        }

        return (float) ($this->product?->price ?? 0);
    }
}

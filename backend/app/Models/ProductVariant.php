<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class ProductVariant extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'product_id',
        'primary_supplier_id',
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

    public function primarySupplier()
    {
        return $this->belongsTo(Supplier::class, 'primary_supplier_id');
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

    protected static function booted(): void
    {
        static::deleting(function (self $variant) {
            if ($variant->isForceDeleting() || ! $variant->exists) {
                return;
            }

            $archivedSlug = sprintf(
                '%s--deleted-%s-%s',
                $variant->slug ?: Str::slug($variant->shade_name ?: $variant->name ?: 'shade'),
                $variant->id,
                Str::lower(Str::random(6))
            );

            $archivedSku = $variant->sku
                ? Str::limit($variant->sku . '--DELETED-' . $variant->id . '-' . Str::upper(Str::random(4)), 100, '')
                : null;

            $variant->forceFill([
                'slug' => Str::limit($archivedSlug, 255, ''),
                'sku' => $archivedSku,
            ])->saveQuietly();
        });
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'created_by_user_id',
        'updated_by_user_id',
        'category_id',
        'brand_id',
        'primary_supplier_id',
        'price',
        'stock',
        'weight_grams',
        'length_cm',
        'width_cm',
        'height_cm',
        'image',
        'is_active',
    ];

    protected $appends = ['image_url', 'total_stock'];
    protected $casts = [
        'price' => 'decimal:2',
        'weight_grams' => 'integer',
        'length_cm' => 'decimal:2',
        'width_cm' => 'decimal:2',
        'height_cm' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    // accessor untuk full URL gambar
    public function getImageUrlAttribute()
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

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function brand()
    {
        return $this->belongsTo(Brand::class);
    }

    public function primarySupplier()
    {
        return $this->belongsTo(Supplier::class, 'primary_supplier_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function updater()
    {
        return $this->belongsTo(User::class, 'updated_by_user_id');
    }

    public function getTotalStockAttribute(): int
    {
        $hasAnyVariant = false;

        if (array_key_exists('all_variants_count', $this->attributes)) {
            $hasAnyVariant = (int) $this->attributes['all_variants_count'] > 0;
        } elseif ($this->relationLoaded('allVariants')) {
            $hasAnyVariant = $this->allVariants->isNotEmpty();
        } elseif ($this->exists) {
            $hasAnyVariant = ProductVariant::query()
                ->where('product_id', $this->id)
                ->exists();
        }

        if ($this->relationLoaded('variants')) {
            $activeStock = (int) $this->variants->sum(fn ($variant) => (int) ($variant->stock ?? 0));

            if ($hasAnyVariant) {
                return $activeStock;
            }

            return (int) ($this->attributes['stock'] ?? 0);
        }

        if (! $hasAnyVariant) {
            return (int) ($this->attributes['stock'] ?? 0);
        }

        return (int) $this->variants()->sum('stock');
    }

    public function variants()
    {
        return $this->hasMany(ProductVariant::class)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function allVariants()
    {
        return $this->hasMany(ProductVariant::class)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    protected static function booted(): void
    {
        static::deleting(function (self $product) {
            if (! $product->isForceDeleting() && $product->exists) {
                $product->archiveUniqueIdentifiers();
            }

            $variantQuery = ProductVariant::withTrashed()->where('product_id', $product->id);

            if ($product->isForceDeleting()) {
                $variantQuery->forceDelete();
                return;
            }

            $variantQuery->get()->each->delete();
        });
    }

    private function archiveUniqueIdentifiers(): void
    {
        $archivedSlug = sprintf(
            '%s--deleted-%s-%s',
            $this->slug ?: Str::slug($this->name ?: 'product'),
            $this->id,
            Str::lower(Str::random(6))
        );

        $this->forceFill([
            'slug' => Str::limit($archivedSlug, 255, ''),
        ])->saveQuietly();
    }
}

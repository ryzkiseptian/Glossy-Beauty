<?php

namespace App\Http\Requests;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrderItem;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var \App\Models\Product|string|null $product */
        $product = $this->route('product');
        $productId = $product instanceof Product ? $product->id : $product;

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('products', 'slug')
                    ->whereNull('deleted_at')
                    ->ignore($productId),
            ],
            'description' => ['nullable', 'string'],
            'price' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'weight_grams' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'length_cm' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
            'width_cm' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
            'height_cm' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
            'image' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
            'category_id' => ['sometimes', 'exists:categories,id'],
            'brand_id' => ['sometimes', 'exists:brands,id'],
            'primary_supplier_id' => ['sometimes', 'nullable', 'exists:suppliers,id'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $isActivating = $this->has('is_active') && $this->boolean('is_active');

            if (! $isActivating) {
                return;
            }

            /** @var \App\Models\Product|string|null $product */
            $product = $this->route('product');
            $resolvedProduct = $product instanceof Product ? $product : Product::query()->find($product);

            $supplierId = $this->resolveEffectiveSupplierId($resolvedProduct);

            if (! $supplierId) {
                $validator->errors()->add('primary_supplier_id', 'Produk aktif wajib punya supplier efektif, langsung di produk atau lewat shade aktif.');
            }

            $productId = $resolvedProduct?->id;
            $hasReceivedPurchaseHistory = $this->hasReceivedPurchaseHistory($productId);

            if (! $hasReceivedPurchaseHistory) {
                $validator->errors()->add('is_active', 'Produk hanya boleh diaktifkan setelah ada histori barang masuk dari purchase order.');
            }
        });
    }

    private function resolveEffectiveSupplierId(?Product $product): ?int
    {
        $directSupplierId = $this->input('primary_supplier_id', $product?->primary_supplier_id);

        if ($directSupplierId) {
            return (int) $directSupplierId;
        }

        if (! $product?->id) {
            return null;
        }

        $variantSupplierId = ProductVariant::query()
            ->where('product_id', $product->id)
            ->where('is_active', true)
            ->whereNotNull('primary_supplier_id')
            ->value('primary_supplier_id');

        return $variantSupplierId ? (int) $variantSupplierId : null;
    }

    private function hasReceivedPurchaseHistory(?int $productId): bool
    {
        if (! $productId) {
            return false;
        }

        if (PurchaseOrderItem::query()
            ->where('qty_received', '>', 0)
            ->where('product_id', $productId)
            ->exists()) {
            return true;
        }

        $variantIds = ProductVariant::query()
            ->where('product_id', $productId)
            ->pluck('id');

        if ($variantIds->isEmpty()) {
            return false;
        }

        return PurchaseOrderItem::query()
            ->where('qty_received', '>', 0)
            ->whereIn('product_variant_id', $variantIds)
            ->exists();
    }
}

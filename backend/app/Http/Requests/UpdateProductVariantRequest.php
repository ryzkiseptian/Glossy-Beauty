<?php

namespace App\Http\Requests;

use App\Models\ProductVariant;
use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;
use Illuminate\Validation\Validator;

class UpdateProductVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var \App\Models\ProductVariant|string|null $variant */
        $variant = $this->route('variant');
        $variantId = $variant instanceof ProductVariant ? $variant->id : $variant;
        $productId = $variant instanceof ProductVariant
            ? $variant->product_id
            : ProductVariant::query()->find($variantId)?->product_id;

        return [
            'shade_name' => ['sometimes', 'required', 'string', 'max:255'],
            'shade_code' => ['nullable', 'regex:/^#(?:[0-9a-fA-F]{3}){1,2}$/'],
            'stock' => ['sometimes', 'required', 'integer', 'min:0'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'weight_grams' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'length_cm' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
            'width_cm' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
            'height_cm' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
            'sku' => [
                'nullable',
                'string',
                'max:100',
                Rule::unique('product_variants', 'sku')
                    ->whereNull('deleted_at')
                    ->ignore($variantId),
            ],
            'is_active' => ['sometimes', 'boolean'],
            'primary_supplier_id' => ['sometimes', 'nullable', 'exists:suppliers,id'],
            'slug_preview' => [
                Rule::unique('product_variants', 'slug')
                    ->where(fn ($query) => $query->where('product_id', $productId)->whereNull('deleted_at'))
                    ->ignore($variantId),
            ],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (! $this->has('shade_name')) {
            return;
        }

        $this->merge([
            'slug_preview' => Str::slug((string) $this->input('shade_name', '')),
        ]);
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $isActivating = $this->has('is_active') && $this->boolean('is_active');

            if (! $isActivating) {
                return;
            }

            /** @var \App\Models\ProductVariant|string|null $variant */
            $variant = $this->route('variant');
            $resolvedVariant = $variant instanceof ProductVariant ? $variant : ProductVariant::query()->find($variant);
            $product = $resolvedVariant?->product_id ? Product::query()->find($resolvedVariant->product_id) : null;

            $effectiveSupplierId = $this->input(
                'primary_supplier_id',
                $resolvedVariant?->primary_supplier_id ?: $product?->primary_supplier_id
            );

            $effectivePrice = $this->input('price', $resolvedVariant?->price);

            if (($effectivePrice === null || $effectivePrice === '') && $product) {
                $effectivePrice = $product->price;
            }

            if (! $effectiveSupplierId) {
                $validator->errors()->add('primary_supplier_id', 'Variant aktif wajib punya supplier efektif, langsung atau turunan dari produk.');
            }

            if ((float) $effectivePrice <= 0) {
                $validator->errors()->add('price', 'Variant aktif wajib punya harga jual efektif lebih dari nol.');
            }
        });
    }
}

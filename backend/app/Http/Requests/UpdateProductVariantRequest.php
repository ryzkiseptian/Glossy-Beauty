<?php

namespace App\Http\Requests;

use App\Models\ProductVariant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;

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
            'sku' => ['nullable', 'string', 'max:100', Rule::unique('product_variants', 'sku')->ignore($variantId)],
            'is_active' => ['sometimes', 'boolean'],
            'slug_preview' => [
                Rule::unique('product_variants', 'slug')
                    ->where(fn ($query) => $query->where('product_id', $productId))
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
}

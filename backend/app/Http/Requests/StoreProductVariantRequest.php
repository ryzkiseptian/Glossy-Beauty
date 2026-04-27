<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;

class StoreProductVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $productId = $this->route('product');
        $slug = Str::slug((string) $this->input('shade_name', ''));

        return [
            'shade_name' => ['required', 'string', 'max:255'],
            'shade_code' => ['nullable', 'regex:/^#(?:[0-9a-fA-F]{3}){1,2}$/'],
            'stock' => ['required', 'integer', 'min:0'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'weight_grams' => ['nullable', 'integer', 'min:1'],
            'length_cm' => ['nullable', 'numeric', 'gt:0'],
            'width_cm' => ['nullable', 'numeric', 'gt:0'],
            'height_cm' => ['nullable', 'numeric', 'gt:0'],
            'sku' => ['nullable', 'string', 'max:100', Rule::unique('product_variants', 'sku')],
            'is_active' => ['sometimes', 'boolean'],
            'slug_preview' => [
                Rule::unique('product_variants', 'slug')
                    ->where(fn ($query) => $query->where('product_id', $productId)),
            ],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'slug_preview' => Str::slug((string) $this->input('shade_name', '')),
        ]);
    }
}

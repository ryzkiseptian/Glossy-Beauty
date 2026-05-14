<?php

namespace App\Http\Requests;

use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;
use Illuminate\Validation\Validator;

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
            'sku' => [
                'nullable',
                'string',
                'max:100',
                Rule::unique('product_variants', 'sku')->whereNull('deleted_at'),
            ],
            'is_active' => ['sometimes', 'boolean'],
            'primary_supplier_id' => ['nullable', 'exists:suppliers,id'],
            'slug_preview' => [
                Rule::unique('product_variants', 'slug')
                    ->where(fn ($query) => $query->where('product_id', $productId)->whereNull('deleted_at')),
            ],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'slug_preview' => Str::slug((string) $this->input('shade_name', '')),
        ]);
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if (! $this->boolean('is_active')) {
                return;
            }

            $product = Product::query()->find($this->route('product'));
            $effectiveSupplierId = $this->input('primary_supplier_id', $product?->primary_supplier_id);
            $effectivePrice = $this->input('price', null);

            if ($effectivePrice === null || $effectivePrice === '') {
                $effectivePrice = $product?->price;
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

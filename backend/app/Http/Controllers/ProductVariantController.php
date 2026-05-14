<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreProductVariantRequest;
use App\Http\Requests\UpdateProductVariantRequest;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ProductVariantController extends Controller
{
    private function variantQuery(Request $request, Product $product)
    {
        return ProductVariant::query()
            ->where('product_id', $product->id)
            ->when(
                ! ($request->user()?->role === 'admin'),
                fn ($query) => $query->where('is_active', true)
            )
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    private function generateSku(Product $product, string $shadeName, ?ProductVariant $variant = null): string
    {
        $base = Str::upper(sprintf(
            'GB-%s-%s',
            str_pad((string) $product->id, 4, '0', STR_PAD_LEFT),
            Str::substr(Str::upper(Str::slug($shadeName, '')), 0, 8) ?: 'SHADE'
        ));

        $candidate = $base;
        $counter = 1;

        while (
            ProductVariant::withTrashed()
                ->when($variant, fn ($query) => $query->whereKeyNot($variant->id))
                ->where('sku', $candidate)
                ->exists()
        ) {
            $candidate = sprintf('%s-%02d', $base, $counter);
            $counter++;
        }

        return $candidate;
    }

    private function transformPayload(array $data, Product $product, ?ProductVariant $variant = null): array
    {
        $shadeName = $data['shade_name'] ?? $variant?->shade_name ?? 'Shade';

        $data['shade_name'] = $shadeName;
        $data['name'] = $shadeName;
        $data['slug'] = Str::slug($shadeName);
        $data['stock'] = (int) ($data['stock'] ?? $variant?->stock ?? 0);
        $data['price'] = array_key_exists('price', $data)
            ? $data['price']
            : ($variant?->price ?? null);
        $data['primary_supplier_id'] = array_key_exists('primary_supplier_id', $data)
            ? $data['primary_supplier_id']
            : ($variant?->primary_supplier_id ?? null);
        $data['sku'] = ! empty($data['sku']) ? Str::upper($data['sku']) : $this->generateSku($product, $shadeName, $variant);
        $data['is_active'] = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : ($variant?->is_active ?? true);

        return $data;
    }

    public function index(Request $request, string $productId)
    {
        $product = Product::query()->findOrFail($productId);

        return response()->json([
            'data' => $this->variantQuery($request, $product)->with('primarySupplier:id,name,code')->get(),
            'total_stock' => $product->total_stock,
        ]);
    }

    public function store(StoreProductVariantRequest $request, string $productId)
    {
        $product = Product::query()->findOrFail($productId);
        $data = $this->transformPayload($request->validated(), $product);
        $data['product_id'] = $product->id;

        $lastSortOrder = (int) ProductVariant::query()
            ->where('product_id', $product->id)
            ->max('sort_order');
        $data['sort_order'] = $lastSortOrder + 1;

        $variant = ProductVariant::query()->create($data);

        return response()->json([
            'message' => 'Variant berhasil ditambahkan',
            'data' => $variant->fresh(['product', 'primarySupplier:id,name,code']),
            'total_stock' => $product->fresh()->total_stock,
        ], 201);
    }

    public function update(UpdateProductVariantRequest $request, string $id)
    {
        $variant = ProductVariant::query()->with('product')->findOrFail($id);
        $data = $this->transformPayload($request->validated(), $variant->product, $variant);

        $variant->update($data);

        return response()->json([
            'message' => 'Variant berhasil diperbarui',
            'data' => $variant->fresh(['product', 'primarySupplier:id,name,code']),
            'total_stock' => $variant->product->fresh()->total_stock,
        ]);
    }

    public function destroy(string $id)
    {
        $variant = ProductVariant::query()->with('product')->findOrFail($id);
        $product = $variant->product;
        $variant->delete();

        return response()->json([
            'message' => 'Variant berhasil dihapus',
            'total_stock' => $product?->fresh()?->total_stock ?? 0,
        ]);
    }
}

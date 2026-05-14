<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Supplier;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SupplierController extends Controller
{
    private function collectCatalogLinks(Collection $suppliers): array
    {
        $supplierIds = $suppliers->pluck('id')->filter()->map(fn ($id) => (int) $id)->values();

        if ($supplierIds->isEmpty()) {
            return [];
        }

        $directProducts = Product::query()
            ->with(['brand:id,name'])
            ->whereIn('primary_supplier_id', $supplierIds)
            ->get(['id', 'name', 'brand_id', 'primary_supplier_id']);

        $directVariants = ProductVariant::query()
            ->with(['product:id,name,brand_id', 'product.brand:id,name'])
            ->whereIn('primary_supplier_id', $supplierIds)
            ->get(['id', 'product_id', 'shade_name', 'primary_supplier_id']);

        $inheritedVariants = ProductVariant::query()
            ->with(['product:id,name,brand_id,primary_supplier_id', 'product.brand:id,name'])
            ->whereNull('primary_supplier_id')
            ->whereHas('product', fn ($query) => $query->whereIn('primary_supplier_id', $supplierIds))
            ->get(['id', 'product_id', 'shade_name', 'primary_supplier_id']);

        return $supplierIds
            ->mapWithKeys(function (int $supplierId) use ($directProducts, $directVariants, $inheritedVariants) {
                $supplierProducts = $directProducts
                    ->where('primary_supplier_id', $supplierId)
                    ->values();
                $supplierDirectVariants = $directVariants
                    ->where('primary_supplier_id', $supplierId)
                    ->values();
                $supplierInheritedVariants = $inheritedVariants
                    ->filter(fn (ProductVariant $variant) => (int) ($variant->product?->primary_supplier_id ?? 0) === $supplierId)
                    ->values();

                $productNames = $supplierProducts
                    ->pluck('name')
                    ->merge($supplierDirectVariants->map(fn (ProductVariant $variant) => $variant->product?->name))
                    ->merge($supplierInheritedVariants->map(fn (ProductVariant $variant) => $variant->product?->name))
                    ->filter()
                    ->unique()
                    ->sort()
                    ->values();

                $brandNames = $supplierProducts
                    ->map(fn (Product $product) => $product->brand?->name)
                    ->merge($supplierDirectVariants->map(fn (ProductVariant $variant) => $variant->product?->brand?->name))
                    ->merge($supplierInheritedVariants->map(fn (ProductVariant $variant) => $variant->product?->brand?->name))
                    ->filter()
                    ->unique()
                    ->sort()
                    ->values();

                $variantLabels = $supplierDirectVariants
                    ->map(fn (ProductVariant $variant) => trim(($variant->product?->name ?: 'Produk') . ' - ' . $variant->shade_name))
                    ->merge(
                        $supplierInheritedVariants->map(
                            fn (ProductVariant $variant) => trim(($variant->product?->name ?: 'Produk') . ' - ' . $variant->shade_name)
                        )
                    )
                    ->filter()
                    ->unique()
                    ->sort()
                    ->values();

                return [
                    $supplierId => [
                        'linked_brands_count' => $brandNames->count(),
                        'linked_products_count' => $productNames->count(),
                        'linked_variants_count' => $variantLabels->count(),
                        'direct_products_count' => $supplierProducts->count(),
                        'direct_variants_count' => $supplierDirectVariants->count(),
                        'inherited_variants_count' => $supplierInheritedVariants->count(),
                        'linked_brand_names' => $brandNames->take(6)->all(),
                        'linked_product_names' => $productNames->take(6)->all(),
                        'linked_variant_labels' => $variantLabels->take(6)->all(),
                    ],
                ];
            })
            ->all();
    }

    private function serializeSupplier(Supplier $supplier, array $catalogLink = []): array
    {
        return [
            'id' => $supplier->id,
            'name' => $supplier->name,
            'code' => $supplier->code,
            'contact_person' => $supplier->contact_person,
            'email' => $supplier->email,
            'phone' => $supplier->phone,
            'province' => $supplier->province,
            'city' => $supplier->city,
            'address' => $supplier->address,
            'notes' => $supplier->notes,
            'is_active' => (bool) $supplier->is_active,
            'inventory_movements_count' => (int) ($supplier->inventory_movements_count ?? 0),
            'linked_brands_count' => (int) ($catalogLink['linked_brands_count'] ?? 0),
            'linked_products_count' => (int) ($catalogLink['linked_products_count'] ?? 0),
            'linked_variants_count' => (int) ($catalogLink['linked_variants_count'] ?? 0),
            'direct_products_count' => (int) ($catalogLink['direct_products_count'] ?? 0),
            'direct_variants_count' => (int) ($catalogLink['direct_variants_count'] ?? 0),
            'inherited_variants_count' => (int) ($catalogLink['inherited_variants_count'] ?? 0),
            'linked_brand_names' => $catalogLink['linked_brand_names'] ?? [],
            'linked_product_names' => $catalogLink['linked_product_names'] ?? [],
            'linked_variant_labels' => $catalogLink['linked_variant_labels'] ?? [],
            'created_at' => $supplier->created_at,
            'updated_at' => $supplier->updated_at,
            'created_by_name' => $supplier->creator?->name,
            'updated_by_name' => $supplier->updater?->name,
        ];
    }

    public function adminIndex(Request $request)
    {
        $query = Supplier::query()
            ->withCount('inventoryMovements')
            ->with(['creator:id,name', 'updater:id,name']);

        if ($request->filled('status')) {
            $status = $request->string('status')->value();

            if ($status === 'active') {
                $query->where('is_active', true);
            }

            if ($status === 'inactive') {
                $query->where('is_active', false);
            }
        }

        $search = trim((string) ($request->input('search') ?: $request->input('q') ?: ''));

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%')
                    ->orWhere('contact_person', 'like', '%' . $search . '%')
                    ->orWhere('email', 'like', '%' . $search . '%')
                    ->orWhere('phone', 'like', '%' . $search . '%')
                    ->orWhere('city', 'like', '%' . $search . '%')
                    ->orWhere('province', 'like', '%' . $search . '%');
            });
        }

        $perPage = max(1, min((int) $request->input('per_page', 10), 25));

        $paginator = $query
            ->orderBy('name')
            ->paginate($perPage);

        $catalogLinks = $this->collectCatalogLinks($paginator->getCollection());
        $paginator->setCollection(
            $paginator->getCollection()->map(
                fn (Supplier $supplier) => $this->serializeSupplier($supplier, $catalogLinks[(int) $supplier->id] ?? [])
            )
        );

        return response()->json($paginator);
    }

    public function options()
    {
        return response()->json([
            'data' => Supplier::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'contact_person', 'city', 'province']),
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validatedData($request);

        $supplier = Supplier::query()->create([
            ...$data,
            'created_by_user_id' => $request->user()?->id,
            'updated_by_user_id' => $request->user()?->id,
        ]);

        $supplier->loadCount('inventoryMovements')->load(['creator:id,name', 'updater:id,name']);

        return response()->json([
            'data' => $this->serializeSupplier($supplier, $this->collectCatalogLinks(collect([$supplier]))[(int) $supplier->id] ?? []),
        ], 201);
    }

    public function update(Request $request, Supplier $supplier)
    {
        $data = $this->validatedData($request, $supplier);
        $data['updated_by_user_id'] = $request->user()?->id;

        $supplier->update($data);
        $supplier->loadCount('inventoryMovements')->load(['creator:id,name', 'updater:id,name']);

        return response()->json([
            'data' => $this->serializeSupplier($supplier, $this->collectCatalogLinks(collect([$supplier]))[(int) $supplier->id] ?? []),
        ]);
    }

    public function destroy(Supplier $supplier)
    {
        $supplier->delete();

        return response()->json([
            'message' => 'Supplier berhasil dihapus.',
        ]);
    }

    private function validatedData(Request $request, ?Supplier $supplier = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'code' => [
                'nullable',
                'string',
                'max:60',
                Rule::unique('suppliers', 'code')->ignore($supplier?->id),
            ],
            'contact_person' => ['nullable', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:160'],
            'phone' => ['nullable', 'string', 'max:40'],
            'province' => ['nullable', 'string', 'max:120'],
            'city' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $codeBase = trim((string) ($data['code'] ?? $data['name']));

        return [
            'name' => trim((string) $data['name']),
            'code' => Str::upper(Str::slug($codeBase, '-')),
            'contact_person' => $this->normalizeOptionalText($data['contact_person'] ?? null),
            'email' => $this->normalizeOptionalText($data['email'] ?? null),
            'phone' => $this->normalizeOptionalText($data['phone'] ?? null),
            'province' => $this->normalizeOptionalText($data['province'] ?? null),
            'city' => $this->normalizeOptionalText($data['city'] ?? null),
            'address' => $this->normalizeOptionalText($data['address'] ?? null),
            'notes' => $this->normalizeOptionalText($data['notes'] ?? null),
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true,
        ];
    }

    private function normalizeOptionalText(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $normalized = trim((string) $value);

        return $normalized !== '' ? $normalized : null;
    }
}

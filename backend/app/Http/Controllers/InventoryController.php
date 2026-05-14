<?php

namespace App\Http\Controllers;

use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Services\InventoryMovementService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class InventoryController extends Controller
{
    public function __construct(
        private readonly InventoryMovementService $inventoryMovementService,
    ) {
    }

    public function summary()
    {
        $simpleProducts = Product::query()
            ->withCount('allVariants')
            ->get(['id', 'stock', 'is_active']);

        $simpleProductUnits = $simpleProducts
            ->filter(fn (Product $product) => (int) ($product->all_variants_count ?? 0) === 0)
            ->sum(fn (Product $product) => max(0, (int) $product->stock));

        $variantUnits = ProductVariant::query()
            ->where('is_active', true)
            ->sum('stock');

        $lowStockSimpleCount = $simpleProducts
            ->filter(fn (Product $product) => $product->is_active && (int) ($product->all_variants_count ?? 0) === 0)
            ->filter(fn (Product $product) => (int) $product->stock > 0 && (int) $product->stock <= 10)
            ->count();

        $lowStockVariantCount = ProductVariant::query()
            ->where('is_active', true)
            ->whereBetween('stock', [1, 10])
            ->count();

        return response()->json([
            'data' => [
                'total_units' => (int) $simpleProductUnits + (int) $variantUnits,
                'low_stock_items' => (int) $lowStockSimpleCount + (int) $lowStockVariantCount,
                'simple_products' => (int) $simpleProducts->filter(fn (Product $product) => (int) ($product->all_variants_count ?? 0) === 0)->count(),
                'variant_skus' => (int) ProductVariant::query()->where('is_active', true)->count(),
                'active_suppliers' => (int) Supplier::query()->where('is_active', true)->count(),
                'recent_movements' => InventoryMovement::query()
                    ->with(['product:id,name', 'variant:id,product_id,shade_name,sku', 'supplier:id,name,code', 'actor:id,name'])
                    ->latest()
                    ->take(5)
                    ->get()
                    ->map(fn (InventoryMovement $movement) => $this->serializeMovement($movement))
                    ->values(),
            ],
        ]);
    }

    public function index(Request $request)
    {
        $query = InventoryMovement::query()
            ->with([
                'product:id,name',
                'variant:id,product_id,shade_name,sku',
                'supplier:id,name,code',
                'actor:id,name',
            ]);

        if ($request->filled('type')) {
            $query->where('type', $request->string('type')->value());
        }

        if ($request->filled('direction')) {
            $query->where('direction', $request->string('direction')->value());
        }

        if ($request->filled('supplier_id')) {
            $query->where('supplier_id', (int) $request->input('supplier_id'));
        }

        $search = trim((string) ($request->input('search') ?: $request->input('q') ?: ''));

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('notes', 'like', '%' . $search . '%')
                    ->orWhereHas('product', fn ($productQuery) => $productQuery->where('name', 'like', '%' . $search . '%'))
                    ->orWhereHas('variant', function ($variantQuery) use ($search) {
                        $variantQuery
                            ->where('shade_name', 'like', '%' . $search . '%')
                            ->orWhere('sku', 'like', '%' . $search . '%');
                    })
                    ->orWhereHas('supplier', function ($supplierQuery) use ($search) {
                        $supplierQuery
                            ->where('name', 'like', '%' . $search . '%')
                            ->orWhere('code', 'like', '%' . $search . '%');
                    });
            });
        }

        $perPage = max(1, min((int) $request->input('per_page', 12), 50));

        return response()->json(
            $query
                ->latest()
                ->paginate($perPage)
                ->through(fn (InventoryMovement $movement) => $this->serializeMovement($movement))
        );
    }

    public function lowStock(Request $request)
    {
        $threshold = max(1, min((int) $request->input('threshold', 10), 1000));
        $type = $request->string('type')->value();
        $supplierId = $request->filled('supplier_id') ? (int) $request->input('supplier_id') : null;
        $search = trim((string) ($request->input('search') ?: $request->input('q') ?: ''));

        $simpleProducts = Product::query()
            ->withCount('allVariants')
            ->with(['primarySupplier:id,name,code'])
            ->where('is_active', true)
            ->get(['id', 'name', 'slug', 'stock', 'primary_supplier_id'])
            ->filter(fn (Product $product) => (int) ($product->all_variants_count ?? 0) === 0)
            ->filter(fn (Product $product) => (int) $product->stock <= $threshold)
            ->filter(fn (Product $product) => $supplierId ? (int) $product->primary_supplier_id === $supplierId : true)
            ->filter(function (Product $product) use ($search) {
                if ($search === '') {
                    return true;
                }

                $haystack = mb_strtolower(implode(' ', [
                    $product->name,
                    $product->slug,
                    $product->primarySupplier?->name,
                    $product->primarySupplier?->code,
                ]));

                return str_contains($haystack, mb_strtolower($search));
            })
            ->map(fn (Product $product) => [
                'type' => 'product',
                'product_id' => $product->id,
                'variant_id' => null,
                'label' => $product->name,
                'sku' => null,
                'stock' => (int) $product->stock,
                'threshold' => $threshold,
                'supplier_name' => $product->primarySupplier?->name,
                'supplier_code' => $product->primarySupplier?->code,
            ]);

        $variants = ProductVariant::query()
            ->with(['product:id,name,primary_supplier_id', 'primarySupplier:id,name,code', 'product.primarySupplier:id,name,code'])
            ->where('is_active', true)
            ->where('stock', '<=', $threshold)
            ->get(['id', 'product_id', 'primary_supplier_id', 'shade_name', 'sku', 'stock'])
            ->filter(function (ProductVariant $variant) use ($supplierId, $search) {
                $supplier = $variant->primarySupplier ?: $variant->product?->primarySupplier;

                if ($supplierId && (int) ($supplier?->id ?? 0) !== $supplierId) {
                    return false;
                }

                if ($search === '') {
                    return true;
                }

                $haystack = mb_strtolower(implode(' ', [
                    $variant->product?->name,
                    $variant->shade_name,
                    $variant->sku,
                    $supplier?->name,
                    $supplier?->code,
                ]));

                return str_contains($haystack, mb_strtolower($search));
            })
            ->map(function (ProductVariant $variant) use ($threshold) {
                $supplier = $variant->primarySupplier ?: $variant->product?->primarySupplier;

                return [
                    'type' => 'variant',
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'label' => trim(($variant->product?->name ?: 'Produk') . ' - ' . $variant->shade_name),
                    'sku' => $variant->sku,
                    'stock' => (int) $variant->stock,
                    'threshold' => $threshold,
                    'supplier_name' => $supplier?->name,
                    'supplier_code' => $supplier?->code,
                ];
            });

        $rows = $simpleProducts
            ->concat($variants)
            ->when($type === 'product', fn ($collection) => $collection->where('type', 'product'))
            ->when($type === 'variant', fn ($collection) => $collection->where('type', 'variant'))
            ->sortBy('stock')
            ->values();

        return response()->json([
            'data' => $rows,
            'meta' => [
                'threshold' => $threshold,
                'type' => $type ?: 'all',
                'supplier_id' => $supplierId,
                'count' => $rows->count(),
            ],
        ]);
    }

    public function options()
    {
        $products = Product::query()
            ->with(['allVariants:id,product_id,shade_name,sku,stock,is_active'])
            ->orderBy('name')
            ->get(['id', 'name', 'stock', 'is_active']);

        return response()->json([
            'data' => [
                'products' => $products->map(function (Product $product) {
                    return [
                        'id' => $product->id,
                        'name' => $product->name,
                        'stock' => (int) $product->stock,
                        'is_active' => (bool) $product->is_active,
                        'primary_supplier_id' => $product->primary_supplier_id,
                        'variants' => $product->allVariants->map(fn (ProductVariant $variant) => [
                            'id' => $variant->id,
                            'product_id' => $variant->product_id,
                            'shade_name' => $variant->shade_name,
                            'sku' => $variant->sku,
                            'stock' => (int) $variant->stock,
                            'is_active' => (bool) $variant->is_active,
                            'primary_supplier_id' => $variant->primary_supplier_id,
                        ])->values(),
                    ];
                })->values(),
                'suppliers' => Supplier::query()
                    ->where('is_active', true)
                    ->orderBy('name')
                    ->get(['id', 'name', 'code', 'contact_person', 'city', 'province']),
                'movement_types' => [
                    ['value' => 'stock_in', 'label' => 'Stock In'],
                    ['value' => 'stock_out', 'label' => 'Stock Out'],
                    ['value' => 'adjustment', 'label' => 'Adjustment'],
                ],
            ],
        ]);
    }

    public function stockIn(Request $request)
    {
        return response()->json([
            'data' => $this->serializeMovement(
                $this->inventoryMovementService->applyManualMovement(
                    $this->validatedManualPayload($request, 'stock_in'),
                    $request->user()
                )->load(['product:id,name', 'variant:id,product_id,shade_name,sku', 'supplier:id,name,code', 'actor:id,name'])
            ),
        ], 201);
    }

    public function stockOut(Request $request)
    {
        return response()->json([
            'data' => $this->serializeMovement(
                $this->inventoryMovementService->applyManualMovement(
                    $this->validatedManualPayload($request, 'stock_out'),
                    $request->user()
                )->load(['product:id,name', 'variant:id,product_id,shade_name,sku', 'supplier:id,name,code', 'actor:id,name'])
            ),
        ], 201);
    }

    public function adjust(Request $request)
    {
        return response()->json([
            'data' => $this->serializeMovement(
                $this->inventoryMovementService->applyManualMovement(
                    $this->validatedManualPayload($request, 'adjustment'),
                    $request->user()
                )->load(['product:id,name', 'variant:id,product_id,shade_name,sku', 'supplier:id,name,code', 'actor:id,name'])
            ),
        ], 201);
    }

    private function serializeMovement(InventoryMovement $movement): array
    {
        $hasVariant = $movement->product_variant_id !== null;
        $productName = $movement->product?->name;
        $variantName = $movement->variant?->shade_name;

        return [
            'id' => $movement->id,
            'type' => $movement->type,
            'direction' => $movement->direction,
            'quantity' => (int) $movement->quantity,
            'stock_before' => (int) $movement->stock_before,
            'stock_after' => (int) $movement->stock_after,
            'target_type' => $hasVariant ? 'variant' : 'product',
            'product_id' => $movement->product_id,
            'variant_id' => $movement->product_variant_id,
            'product_name' => $productName,
            'variant_name' => $variantName,
            'target_label' => $hasVariant && $productName && $variantName
                ? $productName . ' - ' . $variantName
                : ($productName ?: $variantName ?: 'Item tidak diketahui'),
            'sku' => $movement->variant?->sku,
            'supplier_id' => $movement->supplier_id,
            'supplier_name' => $movement->supplier?->name,
            'supplier_code' => $movement->supplier?->code,
            'reference_type' => $movement->reference_type,
            'reference_id' => $movement->reference_id,
            'notes' => $movement->notes,
            'metadata' => $movement->metadata,
            'created_at' => $movement->created_at,
            'created_by_name' => $movement->actor?->name,
        ];
    }

    private function validatedManualPayload(Request $request, string $operation): array
    {
        $rules = [
            'target_type' => ['required', Rule::in(['product', 'variant'])],
            'target_id' => ['required', 'integer', 'min:1'],
            'supplier_id' => ['nullable', 'integer', 'exists:suppliers,id'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];

        if ($operation === 'adjustment') {
            $rules['target_stock'] = ['required', 'integer', 'min:0'];
        } else {
            $rules['quantity'] = ['required', 'integer', 'min:1'];
        }

        $data = $request->validate($rules);
        $data['operation'] = $operation;

        return $data;
    }
}

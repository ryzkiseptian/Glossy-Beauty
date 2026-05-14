<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreProductRequest;
use App\Http\Requests\UpdateProductRequest;
use App\Models\Brand;
use App\Models\Category;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrderItem;
use App\Models\Supplier;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    private function pricingRules(): array
    {
        return [
            'fallback_base' => 99000,
            'category_base' => [
                'cushion' => 149000,
                'foundation' => 139000,
                'mascara' => 89000,
                'lip' => 79000,
                'setting-spray' => 109000,
            ],
            'brand_adjustment' => [
                'be-glow' => 8000,
                'makeover' => 22000,
                'pixy' => -15000,
                'skintific' => 18000,
                'timephoria' => 12000,
                'dear-me-beauty' => 5000,
                'loreal' => 25000,
                'maybelline' => 20000,
                'wardah' => -5000,
                'emina' => -12000,
                'somethinc' => 15000,
                'hanasui' => -10000,
                'dazzle-me' => -9000,
                'elf' => 18000,
                'luxcrime' => 14000,
            ],
        ];
    }

    private function productRelations(): array
    {
        return [
            'category:id,name,slug',
            'brand:id,name,slug',
            'primarySupplier:id,name,code',
            'variants:id,product_id,primary_supplier_id,shade_name,shade_code,sku,name,slug,image,price,stock,weight_grams,length_cm,width_cm,height_cm,sort_order,is_active',
            'variants.primarySupplier:id,name,code',
        ];
    }

    private function publicProductRelations(): array
    {
        return [
            'category:id,name,slug',
            'brand:id,name,slug',
            'variants:id,product_id,shade_name,shade_code,sku,name,slug,image,price,stock,sort_order,is_active',
        ];
    }

    private function adminProductRelations(): array
    {
        return [
            ...$this->productRelations(),
            'creator:id,name',
            'updater:id,name',
        ];
    }

    private function productCountRelations(): array
    {
        return [
            'allVariants as all_variants_count',
            'variants as active_variants_count',
            'allVariants as all_variants_with_supplier_count' => fn ($query) => $query->whereNotNull('primary_supplier_id'),
        ];
    }

    private function publicProductCountRelations(): array
    {
        return [
            'allVariants as all_variants_count',
        ];
    }

    private function collectProductHistoryFlags(Collection $products): array
    {
        $productIds = $products->pluck('id')->filter()->map(fn ($id) => (int) $id)->values();

        if ($productIds->isEmpty()) {
            return [
                'purchase_product_ids' => [],
                'cost_basis_product_ids' => [],
            ];
        }

        $variantProductMap = ProductVariant::query()
            ->whereIn('product_id', $productIds)
            ->pluck('product_id', 'id');

        $variantIds = $variantProductMap->keys();

        $directPurchaseProductIds = PurchaseOrderItem::query()
            ->where('qty_received', '>', 0)
            ->whereIn('product_id', $productIds)
            ->pluck('product_id')
            ->map(fn ($id) => (int) $id);

        $variantPurchaseProductIds = $variantIds->isEmpty()
            ? collect()
            : PurchaseOrderItem::query()
                ->where('qty_received', '>', 0)
                ->whereIn('product_variant_id', $variantIds)
                ->pluck('product_variant_id')
                ->map(fn ($variantId) => (int) ($variantProductMap[(int) $variantId] ?? 0))
                ->filter();

        $directCostBasisProductIds = OrderItem::query()
            ->whereNotNull('cost_basis_unit')
            ->whereIn('product_id', $productIds)
            ->pluck('product_id')
            ->map(fn ($id) => (int) $id);

        $variantCostBasisProductIds = $variantIds->isEmpty()
            ? collect()
            : OrderItem::query()
                ->whereNotNull('cost_basis_unit')
                ->whereIn('product_variant_id', $variantIds)
                ->pluck('product_variant_id')
                ->map(fn ($variantId) => (int) ($variantProductMap[(int) $variantId] ?? 0))
                ->filter();

        return [
            'purchase_product_ids' => $directPurchaseProductIds
                ->merge($variantPurchaseProductIds)
                ->unique()
                ->values()
                ->all(),
            'cost_basis_product_ids' => $directCostBasisProductIds
                ->merge($variantCostBasisProductIds)
                ->unique()
                ->values()
                ->all(),
        ];
    }

    private function summarizeOperationalMetrics(Collection $products, array $historyFlags): array
    {
        return $products->reduce(function (array $carry, Product $product) use ($historyFlags) {
            $allVariantsCount = (int) ($product->all_variants_count ?? 0);
            $variantsWithSupplierCount = (int) ($product->all_variants_with_supplier_count ?? 0);
            $hasDirectSupplier = ! empty($product->primary_supplier_id);
            $hasEffectiveSupplierAssignment = $hasDirectSupplier || $variantsWithSupplierCount > 0;
            $effectiveVariantCoverageCount = $hasDirectSupplier ? $allVariantsCount : $variantsWithSupplierCount;
            $hasPurchaseHistory = in_array((int) $product->id, $historyFlags['purchase_product_ids'] ?? [], true);
            $hasCostBasisHistory = in_array((int) $product->id, $historyFlags['cost_basis_product_ids'] ?? [], true);
            $isReadyForOperations = $product->is_active && $hasEffectiveSupplierAssignment && $hasPurchaseHistory;

            $carry['active_products'] += $product->is_active ? 1 : 0;
            $carry['products_missing_supplier'] += $hasEffectiveSupplierAssignment ? 0 : 1;
            $carry['variants_missing_supplier'] += max(0, $allVariantsCount - $effectiveVariantCoverageCount);
            $carry['products_with_purchase_history'] += $hasPurchaseHistory ? 1 : 0;
            $carry['products_with_cost_basis'] += $hasCostBasisHistory ? 1 : 0;
            $carry['products_ready_for_operations'] += $isReadyForOperations ? 1 : 0;
            $carry['products_needing_review'] += ($product->is_active && ! $isReadyForOperations) ? 1 : 0;

            return $carry;
        }, [
            'active_products' => 0,
            'products_missing_supplier' => 0,
            'variants_missing_supplier' => 0,
            'products_with_purchase_history' => 0,
            'products_with_cost_basis' => 0,
            'products_ready_for_operations' => 0,
            'products_needing_review' => 0,
        ]);
    }

    private function catalogAuditSummary(): array
    {
        $products = Product::query()
            ->withCount($this->productCountRelations())
            ->get(['id', 'is_active', 'primary_supplier_id']);

        $summary = $this->summarizeOperationalMetrics(
            $products,
            $this->collectProductHistoryFlags($products)
        );

        return [
            'total_products' => $products->count(),
            'active_products' => $summary['active_products'],
            'total_variants' => ProductVariant::query()->count(),
            'total_suppliers' => Supplier::query()->count(),
            'products_missing_supplier' => $summary['products_missing_supplier'],
            'variants_missing_supplier' => $summary['variants_missing_supplier'],
            'products_with_purchase_history' => $summary['products_with_purchase_history'],
            'products_with_cost_basis' => $summary['products_with_cost_basis'],
            'products_ready_for_operations' => $summary['products_ready_for_operations'],
            'products_needing_review' => $summary['products_needing_review'],
        ];
    }

    private function serializeAdminProduct(Product $product, array $historyFlags): array
    {
        $allVariantsCount = (int) ($product->all_variants_count ?? 0);
        $variantsWithSupplierCount = (int) ($product->all_variants_with_supplier_count ?? 0);
        $variantsMissingSupplierCount = max(0, $allVariantsCount - $variantsWithSupplierCount);
        $hasDirectSupplier = ! empty($product->primary_supplier_id);
        $hasEffectiveSupplierAssignment = $hasDirectSupplier || $variantsWithSupplierCount > 0;
        $hasPurchaseHistory = in_array((int) $product->id, $historyFlags['purchase_product_ids'] ?? [], true);
        $hasCostBasisHistory = in_array((int) $product->id, $historyFlags['cost_basis_product_ids'] ?? [], true);

        $operationalWarnings = [];

        if (! $hasEffectiveSupplierAssignment) {
            $operationalWarnings[] = 'Supplier utama belum dikaitkan.';
        }

        if (! $hasPurchaseHistory) {
            $operationalWarnings[] = 'Belum ada histori barang masuk dari purchase order.';
        }

        if ($hasPurchaseHistory && ! $hasCostBasisHistory) {
            $operationalWarnings[] = 'Belum ada order committed yang membentuk snapshot HPP.';
        }

        if ($allVariantsCount > 0 && (int) $product->stock > 0) {
            $operationalWarnings[] = 'Stok dasar produk masih terisi, tetapi stok jual pelanggan dibaca dari total shade aktif.';
        }

        $operationalStatus = ! $product->is_active
            ? 'inactive'
            : (! $hasEffectiveSupplierAssignment
                ? 'needs_supplier'
                : (! $hasPurchaseHistory ? 'needs_purchase_history' : 'ready'));

        return [
            ...$product->toArray(),
            'has_direct_supplier' => $hasDirectSupplier,
            'has_effective_supplier_assignment' => $hasEffectiveSupplierAssignment,
            'variants_with_supplier_count' => $variantsWithSupplierCount,
            'variants_missing_supplier_count' => $variantsMissingSupplierCount,
            'variants_inheriting_product_supplier_count' => $hasDirectSupplier ? $variantsMissingSupplierCount : 0,
            'has_purchase_history' => $hasPurchaseHistory,
            'has_cost_basis_history' => $hasCostBasisHistory,
            'operational_status' => $operationalStatus,
            'operational_warnings' => $operationalWarnings,
        ];
    }

    private function calculateSuggestedPrice(?int $categoryId, ?int $brandId): int
    {
        $rules = $this->pricingRules();
        $category = $categoryId ? Category::query()->find($categoryId) : null;
        $brand = $brandId ? Brand::query()->find($brandId) : null;

        $base = $rules['category_base'][$category?->slug] ?? $rules['fallback_base'];
        $adjustment = $rules['brand_adjustment'][$brand?->slug] ?? 0;
        $suggested = max(45000, $base + $adjustment);

        return (int) (round($suggested / 1000) * 1000);
    }

    private function applyGeneratedFields(array $data, ?Product $product = null): array
    {
        $name = $data['name'] ?? $product?->name ?? '';
        $data['slug'] = ! empty($data['slug']) ? $data['slug'] : Str::slug($name);

        if (! isset($data['price']) || $data['price'] === null || $data['price'] === '') {
            $categoryId = isset($data['category_id']) ? (int) $data['category_id'] : $product?->category_id;
            $brandId = isset($data['brand_id']) ? (int) $data['brand_id'] : $product?->brand_id;
            $data['price'] = $this->calculateSuggestedPrice($categoryId, $brandId);
        }

        return $data;
    }

    public function index(Request $request)
    {
        $query = Product::query()
            ->with($this->publicProductRelations())
            ->withCount($this->publicProductCountRelations())
            ->where('is_active', true);

        if ($request->filled('category')) {
            $category = $request->string('category')->value();

            $query->where(function ($builder) use ($category) {
                if (is_numeric($category)) {
                    $builder->orWhere('category_id', (int) $category);
                }

                $builder->orWhereHas('category', function ($categoryQuery) use ($category) {
                    $categoryQuery
                        ->where('slug', $category)
                        ->orWhere('name', $category);
                });
            });
        }

        if ($request->filled('brand')) {
            $brand = $request->string('brand')->value();

            $query->where(function ($builder) use ($brand) {
                if (is_numeric($brand)) {
                    $builder->orWhere('brand_id', (int) $brand);
                }

                $builder->orWhereHas('brand', function ($brandQuery) use ($brand) {
                    $brandQuery
                        ->where('slug', $brand)
                        ->orWhere('name', $brand);
                });
            });
        }

        $search = $request->string('search')->value() ?: $request->string('q')->value();

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('description', 'like', '%' . $search . '%')
                    ->orWhereHas('brand', function ($brandQuery) use ($search) {
                        $brandQuery->where('name', 'like', '%' . $search . '%');
                    })
                    ->orWhereHas('category', function ($categoryQuery) use ($search) {
                        $categoryQuery->where('name', 'like', '%' . $search . '%');
                    });
            });
        }

        if ($request->filled('harga_min')) {
            $query->where('price', '>=', (float) $request->input('harga_min'));
        }

        if ($request->filled('harga_max')) {
            $query->where('price', '<=', (float) $request->input('harga_max'));
        }

        switch ($request->string('sort')->value()) {
            case 'price_asc':
                $query->orderBy('price', 'asc');
                break;
            case 'price_desc':
                $query->orderBy('price', 'desc');
                break;
            default:
                $query->latest();
        }

        $perPage = max(1, min((int) $request->input('per_page', 20), 50));

        return response()->json($query->paginate($perPage));
    }

    public function adminIndex(Request $request)
    {
        $query = Product::query()
            ->with($this->adminProductRelations())
            ->withCount($this->productCountRelations());

        if ($request->filled('status')) {
            $status = $request->string('status')->value();

            if ($status === 'active') {
                $query->where('is_active', true);
            }

            if ($status === 'inactive') {
                $query->where('is_active', false);
            }
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        if ($request->filled('brand_id')) {
            $query->where('brand_id', (int) $request->input('brand_id'));
        }

        $search = $request->string('search')->value() ?: $request->string('q')->value();

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('description', 'like', '%' . $search . '%')
                    ->orWhere('slug', 'like', '%' . $search . '%')
                    ->orWhereHas('brand', function ($brandQuery) use ($search) {
                        $brandQuery->where('name', 'like', '%' . $search . '%');
                    })
                    ->orWhereHas('category', function ($categoryQuery) use ($search) {
                        $categoryQuery->where('name', 'like', '%' . $search . '%');
                    });
            });
        }

        $query->latest();

        $perPage = max(1, min((int) $request->input('per_page', 12), 50));

        $paginator = $query->paginate($perPage);
        $historyFlags = $this->collectProductHistoryFlags($paginator->getCollection());
        $paginator->setCollection(
            $paginator->getCollection()->map(fn (Product $product) => $this->serializeAdminProduct($product, $historyFlags))
        );

        return response()->json($paginator);
    }

    public function options()
    {
        return response()->json([
            'categories' => Category::query()
                ->orderBy('name')
                ->get(['id', 'name', 'slug']),
            'brands' => Brand::query()
                ->orderBy('name')
                ->get(['id', 'name', 'slug']),
            'suppliers' => Supplier::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'contact_person', 'city', 'province']),
            'pricing' => $this->pricingRules(),
            'catalog_audit' => $this->catalogAuditSummary(),
        ]);
    }

    public function show(string $product)
    {
        $query = Product::query()
            ->with($this->publicProductRelations())
            ->withCount($this->publicProductCountRelations())
            ->where('is_active', true);

        $item = is_numeric($product)
            ? $query->whereKey($product)->firstOrFail()
            : $query->where('slug', $product)->firstOrFail();

        return response()->json($item);
    }

    public function store(StoreProductRequest $request)
    {
        $data = $this->applyGeneratedFields($request->validated());
        $product = Product::create($data);
        $product->forceFill([
            'created_by_user_id' => $request->user()?->id,
            'updated_by_user_id' => $request->user()?->id,
        ])->save();

        return response()->json(
            $this->serializeAdminProduct(
                $product
                    ->load($this->adminProductRelations())
                    ->loadCount($this->productCountRelations()),
                $this->collectProductHistoryFlags(collect([$product]))
            ),
            201
        );
    }

    public function update(UpdateProductRequest $request, string $id)
    {
        $product = Product::findOrFail($id);

        $data = $this->applyGeneratedFields($request->validated(), $product);
        $data['updated_by_user_id'] = $request->user()?->id;

        $product->update($data);

        return response()->json(
            $this->serializeAdminProduct(
                $product
                    ->load($this->adminProductRelations())
                    ->loadCount($this->productCountRelations()),
                $this->collectProductHistoryFlags(collect([$product]))
            )
        );
    }

    public function destroy(string $id)
    {
        Product::findOrFail($id)->delete();

        return response()->json([
            'message' => 'Produk dihapus',
        ]);
    }
}

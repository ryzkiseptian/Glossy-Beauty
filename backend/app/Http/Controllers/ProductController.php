<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreProductRequest;
use App\Http\Requests\UpdateProductRequest;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Request;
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
            'variants:id,product_id,shade_name,shade_code,sku,name,slug,image,price,stock,weight_grams,length_cm,width_cm,height_cm,sort_order,is_active',
        ];
    }

    private function productCountRelations(): array
    {
        return [
            'allVariants as all_variants_count',
            'variants as active_variants_count',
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
            ->with($this->productRelations())
            ->withCount($this->productCountRelations())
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
            ->with($this->productRelations())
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

        return response()->json($query->paginate($perPage));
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
            'pricing' => $this->pricingRules(),
        ]);
    }

    public function show(string $product)
    {
        $query = Product::query()
            ->with($this->productRelations())
            ->withCount($this->productCountRelations())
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

        return response()->json(
            $product
                ->load($this->productRelations())
                ->loadCount($this->productCountRelations()),
            201
        );
    }

    public function update(UpdateProductRequest $request, string $id)
    {
        $product = Product::findOrFail($id);

        $data = $this->applyGeneratedFields($request->validated(), $product);

        $product->update($data);

        return response()->json(
            $product
                ->load($this->productRelations())
                ->loadCount($this->productCountRelations())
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

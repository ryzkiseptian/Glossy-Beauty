<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockOpname;
use App\Models\StockOpnameItem;
use App\Models\Supplier;
use App\Services\InventoryMovementService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StockOpnameController extends Controller
{
    public function __construct(
        private readonly InventoryMovementService $inventoryMovementService,
    ) {
    }

    public function index(Request $request)
    {
        $query = StockOpname::query()
            ->with([
                'creator:id,name',
                'updater:id,name',
                'applier:id,name',
                'items.supplier:id,name,code',
            ]);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->value());
        }

        $search = trim((string) ($request->input('search') ?: $request->input('q') ?: ''));

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('opname_number', 'like', '%' . $search . '%')
                    ->orWhere('notes', 'like', '%' . $search . '%')
                    ->orWhereHas('items', function ($itemQuery) use ($search) {
                        $itemQuery
                            ->where('product_name', 'like', '%' . $search . '%')
                            ->orWhere('variant_name', 'like', '%' . $search . '%')
                            ->orWhere('sku', 'like', '%' . $search . '%');
                    });
            });
        }

        $perPage = max(1, min((int) $request->input('per_page', 10), 30));

        return response()->json(
            $query
                ->latest()
                ->paginate($perPage)
                ->through(fn (StockOpname $stockOpname) => $this->serializeStockOpname($stockOpname))
        );
    }

    public function options()
    {
        $products = Product::query()
            ->with([
                'primarySupplier:id,name,code',
                'allVariants:id,product_id,primary_supplier_id,shade_name,sku,stock,is_active',
                'allVariants.primarySupplier:id,name,code',
            ])
            ->orderBy('name')
            ->get(['id', 'name', 'stock', 'primary_supplier_id', 'is_active']);

        return response()->json([
            'data' => [
                'products' => $products->map(function (Product $product) {
                    return [
                        'id' => $product->id,
                        'name' => $product->name,
                        'stock' => (int) $product->stock,
                        'is_active' => (bool) $product->is_active,
                        'primary_supplier_id' => $product->primary_supplier_id,
                        'primary_supplier_name' => $product->primarySupplier?->name,
                        'primary_supplier_code' => $product->primarySupplier?->code,
                        'variants' => $product->allVariants->map(fn (ProductVariant $variant) => [
                            'id' => $variant->id,
                            'product_id' => $variant->product_id,
                            'shade_name' => $variant->shade_name,
                            'sku' => $variant->sku,
                            'stock' => (int) $variant->stock,
                            'is_active' => (bool) $variant->is_active,
                            'primary_supplier_id' => $variant->primary_supplier_id,
                            'primary_supplier_name' => $variant->primarySupplier?->name,
                            'primary_supplier_code' => $variant->primarySupplier?->code,
                        ])->values(),
                    ];
                })->values(),
                'suppliers' => Supplier::query()
                    ->where('is_active', true)
                    ->orderBy('name')
                    ->get(['id', 'name', 'code']),
                'statuses' => ['draft', 'applied'],
            ],
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validatedPayload($request);

        $stockOpname = DB::transaction(function () use ($data, $request) {
            $stockOpname = StockOpname::query()->create([
                'opname_number' => $this->generateOpnameNumber(),
                'status' => 'draft',
                'notes' => $this->normalizeOptionalText($data['notes'] ?? null),
                'started_at' => now(),
                'created_by_user_id' => $request->user()?->id,
                'updated_by_user_id' => $request->user()?->id,
            ]);

            $stockOpname->items()->createMany($this->mapItemsForPersistence($data['items']));

            return $stockOpname->fresh([
                'creator:id,name',
                'updater:id,name',
                'applier:id,name',
                'items.supplier:id,name,code',
            ]);
        });

        return response()->json([
            'data' => $this->serializeStockOpname($stockOpname),
        ], 201);
    }

    public function update(Request $request, StockOpname $stockOpname)
    {
        if ($stockOpname->status !== 'draft') {
            throw ValidationException::withMessages([
                'stock_opname' => 'Stock opname yang sudah diaplikasikan tidak bisa diubah lagi.',
            ]);
        }

        $data = $this->validatedPayload($request);

        $stockOpname = DB::transaction(function () use ($stockOpname, $data, $request) {
            $stockOpname = StockOpname::query()
                ->with('items')
                ->lockForUpdate()
                ->findOrFail($stockOpname->id);

            $stockOpname->forceFill([
                'notes' => $this->normalizeOptionalText($data['notes'] ?? null),
                'updated_by_user_id' => $request->user()?->id,
            ])->save();

            $stockOpname->items()->delete();
            $stockOpname->items()->createMany($this->mapItemsForPersistence($data['items']));

            return $stockOpname->fresh([
                'creator:id,name',
                'updater:id,name',
                'applier:id,name',
                'items.supplier:id,name,code',
            ]);
        });

        return response()->json([
            'data' => $this->serializeStockOpname($stockOpname),
        ]);
    }

    public function apply(Request $request, StockOpname $stockOpname)
    {
        if ($stockOpname->status !== 'draft') {
            throw ValidationException::withMessages([
                'stock_opname' => 'Stock opname ini sudah pernah diaplikasikan.',
            ]);
        }

        $stockOpname = DB::transaction(function () use ($stockOpname, $request) {
            $stockOpname = StockOpname::query()
                ->with(['items', 'creator:id,name', 'updater:id,name', 'applier:id,name'])
                ->lockForUpdate()
                ->findOrFail($stockOpname->id);

            foreach ($stockOpname->items as $item) {
                $target = $item->product_variant_id
                    ? ProductVariant::query()->lockForUpdate()->findOrFail($item->product_variant_id)
                    : Product::query()->lockForUpdate()->findOrFail($item->product_id);

                $before = (int) $target->stock;

                if ($before !== (int) $item->system_stock) {
                    throw ValidationException::withMessages([
                        'stock_opname' => "Stok sistem untuk {$this->itemLabel($item)} sudah berubah sejak draft opname dibuat. Simpan ulang draft opname ini sebelum apply.",
                    ]);
                }

                $after = (int) $item->counted_stock;

                if ($after !== $before) {
                    $target->forceFill([
                        'stock' => $after,
                    ])->save();

                    $this->inventoryMovementService->applyStockOpnameItem(
                        $stockOpname,
                        $item,
                        $target,
                        $before,
                        $after,
                        $request->user()
                    );
                }
            }

            $stockOpname->forceFill([
                'status' => 'applied',
                'applied_at' => now(),
                'applied_by_user_id' => $request->user()?->id,
                'updated_by_user_id' => $request->user()?->id,
            ])->save();

            return $stockOpname->fresh([
                'creator:id,name',
                'updater:id,name',
                'applier:id,name',
                'items.supplier:id,name,code',
            ]);
        });

        return response()->json([
            'data' => $this->serializeStockOpname($stockOpname),
        ]);
    }

    private function validatedPayload(Request $request): array
    {
        $data = $request->validate([
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.target_type' => ['required', Rule::in(['product', 'variant'])],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'items.*.counted_stock' => ['required', 'integer', 'min:0'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $keys = collect($data['items'])
            ->map(function (array $item) {
                $targetType = $item['target_type'] ?? 'product';

                return $targetType === 'variant'
                    ? 'variant-' . (int) ($item['variant_id'] ?? 0)
                    : 'product-' . (int) ($item['product_id'] ?? 0);
            });

        if ($keys->duplicates()->isNotEmpty()) {
            throw ValidationException::withMessages([
                'items' => 'Satu item produk atau variant tidak boleh muncul dua kali dalam satu sesi stock opname.',
            ]);
        }

        return $data;
    }

    private function mapItemsForPersistence(array $items): array
    {
        return collect($items)
            ->map(fn (array $item) => $this->mapSingleItemForPersistence($item))
            ->all();
    }

    private function mapSingleItemForPersistence(array $item): array
    {
        $product = Product::query()->findOrFail((int) $item['product_id']);
        $variant = null;
        $targetType = $item['target_type'] ?? 'product';

        if ($targetType === 'variant') {
            if (empty($item['variant_id'])) {
                throw ValidationException::withMessages([
                    'items' => 'Variant wajib dipilih untuk item stock opname bertipe variant.',
                ]);
            }

            $variant = ProductVariant::query()->findOrFail((int) $item['variant_id']);

            if ((int) $variant->product_id !== (int) $product->id) {
                throw ValidationException::withMessages([
                    'items' => 'Variant tidak sesuai dengan produk yang dipilih untuk stock opname.',
                ]);
            }
        }

        $supplier = $variant?->primarySupplier ?: $product->primarySupplier;
        $systemStock = (int) ($variant?->stock ?? $product->stock);
        $countedStock = (int) $item['counted_stock'];

        return [
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'supplier_id' => $supplier?->id,
            'target_type' => $variant ? 'variant' : 'product',
            'product_name' => $product->name,
            'variant_name' => $variant?->shade_name,
            'sku' => $variant?->sku,
            'system_stock' => $systemStock,
            'counted_stock' => $countedStock,
            'difference' => $countedStock - $systemStock,
            'notes' => $this->normalizeOptionalText($item['notes'] ?? null),
        ];
    }

    private function serializeStockOpname(StockOpname $stockOpname): array
    {
        $totalSystem = (int) $stockOpname->items->sum('system_stock');
        $totalCounted = (int) $stockOpname->items->sum('counted_stock');
        $delta = (int) $stockOpname->items->sum('difference');

        return [
            'id' => $stockOpname->id,
            'opname_number' => $stockOpname->opname_number,
            'status' => $stockOpname->status,
            'notes' => $stockOpname->notes,
            'started_at' => $stockOpname->started_at,
            'applied_at' => $stockOpname->applied_at,
            'created_at' => $stockOpname->created_at,
            'updated_at' => $stockOpname->updated_at,
            'created_by_name' => $stockOpname->creator?->name,
            'updated_by_name' => $stockOpname->updater?->name,
            'applied_by_name' => $stockOpname->applier?->name,
            'items_count' => $stockOpname->items->count(),
            'total_system_stock' => $totalSystem,
            'total_counted_stock' => $totalCounted,
            'total_difference' => $delta,
            'items' => $stockOpname->items->map(fn (StockOpnameItem $item) => [
                'id' => $item->id,
                'target_type' => $item->target_type,
                'product_id' => $item->product_id,
                'variant_id' => $item->product_variant_id,
                'product_name' => $item->product_name,
                'variant_name' => $item->variant_name,
                'sku' => $item->sku,
                'target_label' => $this->itemLabel($item),
                'supplier_id' => $item->supplier_id,
                'supplier_name' => $item->supplier?->name,
                'supplier_code' => $item->supplier?->code,
                'system_stock' => (int) $item->system_stock,
                'counted_stock' => (int) $item->counted_stock,
                'difference' => (int) $item->difference,
                'notes' => $item->notes,
            ])->values(),
        ];
    }

    private function itemLabel(StockOpnameItem $item): string
    {
        return $item->variant_name
            ? $item->product_name . ' - ' . $item->variant_name
            : $item->product_name;
    }

    private function generateOpnameNumber(): string
    {
        $datePrefix = now()->format('Ymd');
        $sequence = 1;

        do {
            $number = sprintf('SO-GLS-%s-%03d', $datePrefix, $sequence);
            $sequence++;
        } while (StockOpname::query()->where('opname_number', $number)->exists());

        return $number;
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

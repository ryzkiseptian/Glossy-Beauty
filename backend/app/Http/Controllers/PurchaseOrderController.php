<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\Supplier;
use App\Services\InventoryMovementService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PurchaseOrderController extends Controller
{
    public function __construct(
        private readonly InventoryMovementService $inventoryMovementService,
    ) {
    }

    public function index(Request $request)
    {
        $query = PurchaseOrder::query()
            ->with([
                'supplier:id,name,code',
                'creator:id,name',
                'updater:id,name',
                'items',
            ]);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->value());
        }

        if ($request->filled('supplier_id')) {
            $query->where('supplier_id', (int) $request->input('supplier_id'));
        }

        $search = trim((string) ($request->input('search') ?: $request->input('q') ?: ''));

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('po_number', 'like', '%' . $search . '%')
                    ->orWhereHas('supplier', function ($supplierQuery) use ($search) {
                        $supplierQuery
                            ->where('name', 'like', '%' . $search . '%')
                            ->orWhere('code', 'like', '%' . $search . '%');
                    });
            });
        }

        $perPage = max(1, min((int) $request->input('per_page', 10), 30));

        return response()->json(
            $query
                ->latest()
                ->paginate($perPage)
                ->through(fn (PurchaseOrder $purchaseOrder) => $this->serializePurchaseOrder($purchaseOrder))
        );
    }

    public function analytics(Request $request)
    {
        $supplierId = $request->filled('supplier_id') ? (int) $request->input('supplier_id') : null;

        $query = PurchaseOrder::query()
            ->with(['items', 'supplier:id,name,code'])
            ->whereIn('status', ['partially_received', 'received']);

        if ($supplierId) {
            $query->where('supplier_id', $supplierId);
        }

        $purchaseOrders = $query->get();
        $items = $purchaseOrders->flatMap->items;

        $totalSpend = $items->sum(fn (PurchaseOrderItem $item) => (int) $item->qty_received * (float) $item->unit_cost);
        $totalUnits = (int) $items->sum('qty_received');

        $topItems = $items
            ->groupBy(fn (PurchaseOrderItem $item) => $item->product_variant_id ? 'variant-' . $item->product_variant_id : 'product-' . $item->product_id)
            ->map(function ($group) {
                /** @var PurchaseOrderItem $sample */
                $sample = $group->first();
                $receivedUnits = (int) $group->sum('qty_received');
                $avgUnitCost = $receivedUnits > 0
                    ? $group->sum(fn (PurchaseOrderItem $item) => (int) $item->qty_received * (float) $item->unit_cost) / $receivedUnits
                    : 0;

                return [
                    'type' => $sample->product_variant_id ? 'variant' : 'product',
                    'product_id' => $sample->product_id,
                    'variant_id' => $sample->product_variant_id,
                    'label' => $sample->variant_name
                        ? $sample->product_name . ' - ' . $sample->variant_name
                        : $sample->product_name,
                    'sku' => $sample->sku,
                    'received_units' => $receivedUnits,
                    'avg_unit_cost' => round($avgUnitCost, 2),
                    'last_unit_cost' => (float) $sample->unit_cost,
                ];
            })
            ->sortByDesc('received_units')
            ->take(8)
            ->values();

        $supplierBreakdown = $purchaseOrders
            ->groupBy('supplier_id')
            ->map(function ($group) {
                /** @var PurchaseOrder $sample */
                $sample = $group->first();
                $items = $group->flatMap->items;

                return [
                    'supplier_id' => $sample->supplier_id,
                    'supplier_name' => $sample->supplier?->name,
                    'supplier_code' => $sample->supplier?->code,
                    'purchase_orders' => $group->count(),
                    'received_units' => (int) $items->sum('qty_received'),
                    'spend' => round($items->sum(fn (PurchaseOrderItem $item) => (int) $item->qty_received * (float) $item->unit_cost), 2),
                ];
            })
            ->sortByDesc('spend')
            ->values();

        return response()->json([
            'data' => [
                'total_purchase_orders' => $purchaseOrders->count(),
                'total_received_units' => $totalUnits,
                'total_spend' => round($totalSpend, 2),
                'active_suppliers' => $purchaseOrders->pluck('supplier_id')->filter()->unique()->count(),
                'average_unit_cost' => $totalUnits > 0 ? round($totalSpend / $totalUnits, 2) : 0,
                'top_items' => $topItems,
                'supplier_breakdown' => $supplierBreakdown,
            ],
        ]);
    }

    public function options()
    {
        $products = Product::query()
            ->with(['allVariants:id,product_id,primary_supplier_id,shade_name,sku,stock,is_active'])
            ->orderBy('name')
            ->get(['id', 'name', 'stock', 'primary_supplier_id', 'is_active']);

        return response()->json([
            'data' => [
                'suppliers' => Supplier::query()
                    ->where('is_active', true)
                    ->orderBy('name')
                    ->get(['id', 'name', 'code', 'contact_person', 'city', 'province']),
                'products' => $products->map(fn (Product $product) => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'stock' => (int) $product->stock,
                    'primary_supplier_id' => $product->primary_supplier_id,
                    'variants' => $product->allVariants->map(fn (ProductVariant $variant) => [
                        'id' => $variant->id,
                        'product_id' => $variant->product_id,
                        'shade_name' => $variant->shade_name,
                        'sku' => $variant->sku,
                        'stock' => (int) $variant->stock,
                        'primary_supplier_id' => $variant->primary_supplier_id,
                        'is_active' => (bool) $variant->is_active,
                    ])->values(),
                ])->values(),
                'statuses' => ['draft', 'submitted', 'partially_received', 'received', 'cancelled'],
            ],
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validatedPayload($request);

        $purchaseOrder = DB::transaction(function () use ($data, $request) {
            $purchaseOrder = PurchaseOrder::query()->create([
                'po_number' => $this->generatePurchaseOrderNumber(),
                'supplier_id' => (int) $data['supplier_id'],
                'status' => $data['status'] ?? 'submitted',
                'ordered_at' => $data['ordered_at'] ?? now()->toDateString(),
                'expected_at' => $data['expected_at'] ?? null,
                'notes' => $this->normalizeOptionalText($data['notes'] ?? null),
                'created_by_user_id' => $request->user()?->id,
                'updated_by_user_id' => $request->user()?->id,
            ]);

            $purchaseOrder->items()->createMany($this->mapItemsForPersistence($data['items']));

            return $purchaseOrder->fresh(['supplier:id,name,code', 'creator:id,name', 'updater:id,name', 'items']);
        });

        return response()->json([
            'data' => $this->serializePurchaseOrder($purchaseOrder),
        ], 201);
    }

    public function update(Request $request, PurchaseOrder $purchaseOrder)
    {
        if ($purchaseOrder->status === 'received') {
            throw ValidationException::withMessages([
                'purchase_order' => 'PO yang sudah selesai diterima tidak bisa diubah lagi.',
            ]);
        }

        $data = $this->validatedPayload($request, true);

        $purchaseOrder = DB::transaction(function () use ($purchaseOrder, $data, $request) {
            $purchaseOrder = PurchaseOrder::query()
                ->with('items')
                ->lockForUpdate()
                ->findOrFail($purchaseOrder->id);

            $hasReceivedItems = $purchaseOrder->items->contains(fn (PurchaseOrderItem $item) => (int) $item->qty_received > 0);

            if ($hasReceivedItems && (int) $purchaseOrder->supplier_id !== (int) $data['supplier_id']) {
                throw ValidationException::withMessages([
                    'supplier_id' => 'Supplier PO tidak boleh diubah setelah ada item yang sudah diterima.',
                ]);
            }

            if ($hasReceivedItems && ($data['status'] ?? null) === 'cancelled') {
                throw ValidationException::withMessages([
                    'status' => 'PO yang sudah menerima barang tidak boleh diubah menjadi dibatalkan.',
                ]);
            }

            $purchaseOrder->update([
                'supplier_id' => (int) $data['supplier_id'],
                'status' => $data['status'] ?? $purchaseOrder->status,
                'ordered_at' => $data['ordered_at'] ?? $purchaseOrder->ordered_at,
                'expected_at' => $data['expected_at'] ?? null,
                'notes' => $this->normalizeOptionalText($data['notes'] ?? null),
                'updated_by_user_id' => $request->user()?->id,
            ]);

            $existingItems = $purchaseOrder->items()->get()->keyBy('id');
            $nextItems = collect($data['items']);

            $retainedIds = $nextItems
                ->pluck('id')
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->all();

            $existingItems
                ->filter(fn (PurchaseOrderItem $item) => ! in_array($item->id, $retainedIds, true))
                ->each(function (PurchaseOrderItem $item) {
                    if ((int) $item->qty_received > 0) {
                        throw ValidationException::withMessages([
                            'items' => "Item {$item->product_name} yang sudah pernah diterima tidak boleh dihapus dari PO.",
                        ]);
                    }

                    $item->delete();
                });

            $nextItems->each(function (array $item) use ($purchaseOrder, $existingItems) {
                $payload = $this->mapSingleItemForPersistence($item);

                if (! empty($item['id'])) {
                    /** @var PurchaseOrderItem|null $existingItem */
                    $existingItem = $existingItems->get((int) $item['id']);

                    if (! $existingItem) {
                        throw ValidationException::withMessages([
                            'items' => 'Item PO yang ingin diubah tidak ditemukan.',
                        ]);
                    }

                    if ((int) $existingItem->qty_received > 0) {
                        if ((int) $existingItem->product_id !== (int) $payload['product_id']
                            || (int) ($existingItem->product_variant_id ?? 0) !== (int) ($payload['product_variant_id'] ?? 0)) {
                            throw ValidationException::withMessages([
                                'items' => "Item {$existingItem->product_name} yang sudah diterima tidak boleh diganti target produknya.",
                            ]);
                        }

                        if ((int) $payload['qty_ordered'] < (int) $existingItem->qty_received) {
                            throw ValidationException::withMessages([
                                'items' => "Qty order item {$existingItem->product_name} tidak boleh kurang dari qty yang sudah diterima.",
                            ]);
                        }
                    }

                    $purchaseOrder->items()->whereKey((int) $item['id'])->update($payload);
                    return;
                }

                $purchaseOrder->items()->create($payload);
            });

            return $purchaseOrder->fresh(['supplier:id,name,code', 'creator:id,name', 'updater:id,name', 'items']);
        });

        return response()->json([
            'data' => $this->serializePurchaseOrder($purchaseOrder),
        ]);
    }

    public function receive(Request $request, PurchaseOrder $purchaseOrder)
    {
        if ($purchaseOrder->status === 'cancelled') {
            throw ValidationException::withMessages([
                'purchase_order' => 'PO yang dibatalkan tidak bisa diterima barangnya.',
            ]);
        }

        $data = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.id' => ['required', 'integer', 'exists:purchase_order_items,id'],
            'items.*.qty_received' => ['required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $purchaseOrder = DB::transaction(function () use ($purchaseOrder, $data, $request) {
            $purchaseOrder = PurchaseOrder::query()
                ->with(['items', 'supplier:id,name,code', 'creator:id,name', 'updater:id,name'])
                ->lockForUpdate()
                ->findOrFail($purchaseOrder->id);

            $itemPayloads = collect($data['items'])->keyBy(fn (array $item) => (int) $item['id']);

            $purchaseOrder->items->each(function (PurchaseOrderItem $item) use ($itemPayloads, $purchaseOrder, $request) {
                $payload = $itemPayloads->get($item->id);

                if (! $payload) {
                    return;
                }

                $qtyReceived = (int) $payload['qty_received'];
                $remaining = max(0, (int) $item->qty_ordered - (int) $item->qty_received);

                if ($qtyReceived > $remaining) {
                    throw ValidationException::withMessages([
                        'items' => "Qty terima untuk {$item->product_name} melebihi sisa PO.",
                    ]);
                }

                $target = $item->product_variant_id
                    ? ProductVariant::query()->lockForUpdate()->findOrFail($item->product_variant_id)
                    : Product::query()->lockForUpdate()->findOrFail($item->product_id);

                $before = (int) $target->stock;
                $after = $before + $qtyReceived;

                $target->forceFill([
                    'stock' => $after,
                ])->save();

                $item->forceFill([
                    'qty_received' => (int) $item->qty_received + $qtyReceived,
                ])->save();

                $this->inventoryMovementService->receivePurchaseOrderItem(
                    $purchaseOrder,
                    $item,
                    $target,
                    $qtyReceived,
                    $before,
                    $after,
                    $request->user()
                );
            });

            $purchaseOrder->refresh();

            $totalOrdered = (int) $purchaseOrder->items->sum('qty_ordered');
            $totalReceived = (int) $purchaseOrder->items->sum('qty_received');

            $purchaseOrder->forceFill([
                'status' => $totalReceived >= $totalOrdered ? 'received' : 'partially_received',
                'received_at' => now(),
                'notes' => $this->mergeNotes($purchaseOrder->notes, $data['notes'] ?? null),
                'updated_by_user_id' => $request->user()?->id,
            ])->save();

            return $purchaseOrder->fresh(['supplier:id,name,code', 'creator:id,name', 'updater:id,name', 'items']);
        });

        return response()->json([
            'data' => $this->serializePurchaseOrder($purchaseOrder),
        ]);
    }

    private function validatedPayload(Request $request, bool $allowExistingItems = false): array
    {
        return $request->validate([
            'supplier_id' => ['required', 'exists:suppliers,id'],
            'status' => ['nullable', Rule::in(['draft', 'submitted', 'partially_received', 'received', 'cancelled'])],
            'ordered_at' => ['nullable', 'date'],
            'expected_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.id' => [$allowExistingItems ? 'nullable' : 'prohibited', 'integer'],
            'items.*.target_type' => ['required', Rule::in(['product', 'variant'])],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'items.*.qty_ordered' => ['required', 'integer', 'min:1'],
            'items.*.unit_cost' => ['nullable', 'numeric', 'min:0'],
        ]);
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

        if (($item['target_type'] ?? 'product') === 'variant') {
            $variant = ProductVariant::query()->findOrFail((int) $item['variant_id']);

            if ((int) $variant->product_id !== (int) $product->id) {
                throw ValidationException::withMessages([
                    'items' => 'Variant tidak sesuai dengan produk yang dipilih.',
                ]);
            }
        }

        return [
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'product_name' => $product->name,
            'variant_name' => $variant?->shade_name,
            'sku' => $variant?->sku,
            'qty_ordered' => (int) $item['qty_ordered'],
            'unit_cost' => $item['unit_cost'] ?? 0,
        ];
    }

    private function serializePurchaseOrder(PurchaseOrder $purchaseOrder): array
    {
        $totalOrdered = (int) $purchaseOrder->items->sum('qty_ordered');
        $totalReceived = (int) $purchaseOrder->items->sum('qty_received');
        $hasReceivedItems = $purchaseOrder->items->contains(fn (PurchaseOrderItem $item) => (int) $item->qty_received > 0);

        return [
            'id' => $purchaseOrder->id,
            'po_number' => $purchaseOrder->po_number,
            'supplier_id' => $purchaseOrder->supplier_id,
            'supplier_name' => $purchaseOrder->supplier?->name,
            'supplier_code' => $purchaseOrder->supplier?->code,
            'status' => $purchaseOrder->status,
            'ordered_at' => $purchaseOrder->ordered_at,
            'expected_at' => $purchaseOrder->expected_at,
            'received_at' => $purchaseOrder->received_at,
            'notes' => $purchaseOrder->notes,
            'created_at' => $purchaseOrder->created_at,
            'updated_at' => $purchaseOrder->updated_at,
            'created_by_name' => $purchaseOrder->creator?->name,
            'updated_by_name' => $purchaseOrder->updater?->name,
            'total_ordered' => $totalOrdered,
            'total_received' => $totalReceived,
            'has_received_items' => $hasReceivedItems,
            'items' => $purchaseOrder->items->map(fn (PurchaseOrderItem $item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'variant_id' => $item->product_variant_id,
                'product_name' => $item->product_name,
                'variant_name' => $item->variant_name,
                'sku' => $item->sku,
                'target_label' => $item->variant_name
                    ? $item->product_name . ' - ' . $item->variant_name
                    : $item->product_name,
                'qty_ordered' => (int) $item->qty_ordered,
                'qty_received' => (int) $item->qty_received,
                'qty_remaining' => max(0, (int) $item->qty_ordered - (int) $item->qty_received),
                'unit_cost' => (float) $item->unit_cost,
            ])->values(),
        ];
    }

    private function generatePurchaseOrderNumber(): string
    {
        $datePrefix = now()->format('Ymd');
        $sequence = 1;

        do {
            $number = sprintf('PO-GLS-%s-%03d', $datePrefix, $sequence);
            $sequence++;
        } while (PurchaseOrder::query()->where('po_number', $number)->exists());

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

    private function mergeNotes(?string $existing, mixed $new): ?string
    {
        $newText = $this->normalizeOptionalText($new);

        if (! $newText) {
            return $existing;
        }

        if (! $existing) {
            return $newText;
        }

        return trim($existing . PHP_EOL . '[Receiving] ' . $newText);
    }
}

<?php

namespace App\Services;

use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockOpname;
use App\Models\StockOpnameItem;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryMovementService
{
    public function applyManualMovement(array $data, ?User $actor = null): InventoryMovement
    {
        return DB::transaction(function () use ($data, $actor) {
            $targetType = (string) $data['target_type'];
            $supplierId = isset($data['supplier_id']) && $data['supplier_id'] !== null
                ? (int) $data['supplier_id']
                : null;

            $supplier = $supplierId ? Supplier::query()->findOrFail($supplierId) : null;
            $target = $this->resolveLockedTarget($targetType, (int) $data['target_id']);
            $before = (int) $target->stock;
            $operation = (string) $data['operation'];

            if ($operation === 'adjustment') {
                $after = (int) $data['target_stock'];

                if ($after === $before) {
                    throw ValidationException::withMessages([
                        'target_stock' => 'Stok baru sama dengan stok saat ini, belum ada perubahan yang perlu dicatat.',
                    ]);
                }
            } else {
                $quantity = (int) $data['quantity'];

                if ($operation === 'stock_in') {
                    $after = $before + $quantity;
                } else {
                    if ($quantity > $before) {
                        throw ValidationException::withMessages([
                            'quantity' => 'Stok keluar melebihi stok yang tersedia.',
                        ]);
                    }

                    $after = $before - $quantity;
                }
            }

            $target->forceFill([
                'stock' => $after,
            ])->save();

            return $this->recordMovement([
                'target' => $target,
                'type' => $operation,
                'quantity' => abs($after - $before),
                'stock_before' => $before,
                'stock_after' => $after,
                'supplier_id' => $supplier?->id,
                'created_by_user_id' => $actor?->id,
                'reference_type' => 'manual',
                'reference_id' => null,
                'notes' => $this->normalizeOptionalText($data['notes'] ?? null),
                'metadata' => [
                    'target_type' => $targetType,
                    'supplier_code' => $supplier?->code,
                ],
            ]);
        });
    }

    public function recordOrderReservation(Order $order, Product|ProductVariant $target, int $quantity, int $before, int $after): InventoryMovement
    {
        return $this->recordOrderMovement('reserved', $order, $target, $quantity, $before, $after);
    }

    public function recordOrderCommit(Order $order, Product|ProductVariant $target, int $quantity): InventoryMovement
    {
        $currentStock = (int) $target->stock;

        return $this->recordOrderMovement('committed', $order, $target, $quantity, $currentStock, $currentStock);
    }

    public function recordOrderRelease(Order $order, Product|ProductVariant $target, int $quantity, int $before, int $after): InventoryMovement
    {
        return $this->recordOrderMovement('released', $order, $target, $quantity, $before, $after);
    }

    public function receivePurchaseOrderItem(
        PurchaseOrder $purchaseOrder,
        PurchaseOrderItem $item,
        Product|ProductVariant $target,
        int $quantity,
        int $before,
        int $after,
        ?User $actor = null
    ): InventoryMovement {
        return $this->recordMovement([
            'target' => $target,
            'type' => 'stock_in',
            'quantity' => $quantity,
            'stock_before' => $before,
            'stock_after' => $after,
            'supplier_id' => $purchaseOrder->supplier_id,
            'created_by_user_id' => $actor?->id ?: $purchaseOrder->updated_by_user_id ?: $purchaseOrder->created_by_user_id,
            'reference_type' => 'purchase_order',
            'reference_id' => $purchaseOrder->id,
            'notes' => 'Receiving PO #' . $purchaseOrder->po_number,
            'metadata' => [
                'po_number' => $purchaseOrder->po_number,
                'purchase_order_item_id' => $item->id,
                'qty_ordered' => (int) $item->qty_ordered,
                'qty_received_total' => (int) $item->qty_received,
            ],
        ]);
    }

    public function applyStockOpnameItem(
        StockOpname $stockOpname,
        StockOpnameItem $item,
        Product|ProductVariant $target,
        int $before,
        int $after,
        ?User $actor = null
    ): InventoryMovement {
        return $this->recordMovement([
            'target' => $target,
            'type' => 'adjustment',
            'quantity' => abs($after - $before),
            'stock_before' => $before,
            'stock_after' => $after,
            'supplier_id' => $item->supplier_id,
            'created_by_user_id' => $actor?->id ?: $stockOpname->updated_by_user_id ?: $stockOpname->created_by_user_id,
            'reference_type' => 'stock_opname',
            'reference_id' => $stockOpname->id,
            'notes' => 'Stock opname #' . $stockOpname->opname_number,
            'metadata' => [
                'stock_opname_number' => $stockOpname->opname_number,
                'stock_opname_item_id' => $item->id,
                'counted_stock' => (int) $item->counted_stock,
                'system_stock_snapshot' => (int) $item->system_stock,
                'difference' => (int) $item->difference,
            ],
        ]);
    }

    private function recordOrderMovement(
        string $type,
        Order $order,
        Product|ProductVariant $target,
        int $quantity,
        int $before,
        int $after
    ): InventoryMovement {
        return $this->recordMovement([
            'target' => $target,
            'type' => $type,
            'quantity' => $quantity,
            'stock_before' => $before,
            'stock_after' => $after,
            'supplier_id' => null,
            'created_by_user_id' => $order->updated_by_user_id ?: $order->created_by_user_id ?: $order->user_id,
            'reference_type' => 'order',
            'reference_id' => $order->id,
            'notes' => 'Order #' . $order->order_number,
            'metadata' => [
                'order_number' => $order->order_number,
                'payment_status' => $order->payment_status,
                'order_status' => $order->status,
            ],
        ]);
    }

    private function recordMovement(array $payload): InventoryMovement
    {
        /** @var Product|ProductVariant $target */
        $target = $payload['target'];
        $before = max(0, (int) $payload['stock_before']);
        $after = max(0, (int) $payload['stock_after']);

        return InventoryMovement::query()->create([
            'product_id' => $target instanceof ProductVariant ? $target->product_id : $target->id,
            'product_variant_id' => $target instanceof ProductVariant ? $target->id : null,
            'supplier_id' => $payload['supplier_id'],
            'created_by_user_id' => $payload['created_by_user_id'],
            'type' => $payload['type'],
            'direction' => $after > $before ? 'in' : ($after < $before ? 'out' : 'neutral'),
            'quantity' => max(0, (int) $payload['quantity']),
            'stock_before' => $before,
            'stock_after' => $after,
            'reference_type' => $payload['reference_type'],
            'reference_id' => $payload['reference_id'],
            'notes' => $payload['notes'],
            'metadata' => $payload['metadata'] ?? null,
        ]);
    }

    private function resolveLockedTarget(string $targetType, int $targetId): Product|ProductVariant
    {
        return match ($targetType) {
            'variant' => ProductVariant::query()->lockForUpdate()->findOrFail($targetId),
            default => Product::query()->lockForUpdate()->findOrFail($targetId),
        };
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

<?php

namespace App\Services;

use App\Models\OrderItem;
use App\Models\PurchaseOrderItem;
use Illuminate\Support\Collection;

class InventoryCostingService
{
    public function resolveAverageCostsForOrderItems(Collection $items, mixed $snapshotAt): array
    {
        $variantIds = $items->pluck('product_variant_id')->filter()->map(fn ($id) => (int) $id)->unique()->values();
        $productIds = $items
            ->filter(fn (OrderItem $item) => ! $item->product_variant_id)
            ->pluck('product_id')
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values();

        $costs = [];

        if ($variantIds->isNotEmpty()) {
            PurchaseOrderItem::query()
                ->join('purchase_orders', 'purchase_orders.id', '=', 'purchase_order_items.purchase_order_id')
                ->whereIn('purchase_order_items.product_variant_id', $variantIds)
                ->whereIn('purchase_orders.status', ['partially_received', 'received'])
                ->whereNotNull('purchase_orders.received_at')
                ->where('purchase_orders.received_at', '<=', $snapshotAt)
                ->where('purchase_order_items.qty_received', '>', 0)
                ->groupBy('purchase_order_items.product_variant_id')
                ->selectRaw('purchase_order_items.product_variant_id as target_id, SUM(purchase_order_items.qty_received) as received_units, SUM(purchase_order_items.qty_received * purchase_order_items.unit_cost) as total_cost')
                ->get()
                ->each(function ($row) use (&$costs) {
                    $receivedUnits = (int) ($row->received_units ?? 0);

                    if ($receivedUnits <= 0) {
                        return;
                    }

                    $costs['variant-' . (int) $row->target_id] = round(((float) ($row->total_cost ?? 0)) / $receivedUnits, 2);
                });
        }

        if ($productIds->isNotEmpty()) {
            PurchaseOrderItem::query()
                ->join('purchase_orders', 'purchase_orders.id', '=', 'purchase_order_items.purchase_order_id')
                ->whereIn('purchase_order_items.product_id', $productIds)
                ->whereNull('purchase_order_items.product_variant_id')
                ->whereIn('purchase_orders.status', ['partially_received', 'received'])
                ->whereNotNull('purchase_orders.received_at')
                ->where('purchase_orders.received_at', '<=', $snapshotAt)
                ->where('purchase_order_items.qty_received', '>', 0)
                ->groupBy('purchase_order_items.product_id')
                ->selectRaw('purchase_order_items.product_id as target_id, SUM(purchase_order_items.qty_received) as received_units, SUM(purchase_order_items.qty_received * purchase_order_items.unit_cost) as total_cost')
                ->get()
                ->each(function ($row) use (&$costs) {
                    $receivedUnits = (int) ($row->received_units ?? 0);

                    if ($receivedUnits <= 0) {
                        return;
                    }

                    $costs['product-' . (int) $row->target_id] = round(((float) ($row->total_cost ?? 0)) / $receivedUnits, 2);
                });
        }

        return $costs;
    }
}

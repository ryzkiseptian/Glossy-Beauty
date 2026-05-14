<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class OrderStockService
{
    public function __construct(
        private readonly InventoryMovementService $inventoryMovementService,
        private readonly InventoryCostingService $inventoryCostingService,
    ) {
    }

    public function reserveForOrder(Order $order, Collection $itemInputs): Collection
    {
        $productIds = $itemInputs->pluck('product_id')->unique()->values();
        $variantIds = $itemInputs->pluck('variant_id')->filter()->unique()->values();

        $products = Product::query()
            ->withCount('allVariants')
            ->whereIn('id', $productIds)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $variants = ProductVariant::query()
            ->with('product')
            ->whereIn('id', $variantIds)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $items = $itemInputs->map(function (array $item) use ($order, $products, $variants) {
            $product = $products->get($item['product_id']);

            if (! $product) {
                throw ValidationException::withMessages([
                    'items' => 'Salah satu produk pada pesanan tidak ditemukan.',
                ]);
            }

            $quantity = (int) $item['quantity'];
            $variantId = isset($item['variant_id']) ? (int) $item['variant_id'] : null;
            $productHasVariants = (int) ($product->all_variants_count ?? 0) > 0;

            if ($productHasVariants && ! $variantId) {
                throw ValidationException::withMessages([
                    'items' => "Produk {$product->name} wajib memilih shade yang tersedia.",
                ]);
            }

            if ($variantId) {
                $variant = $variants->get($variantId);

                if (! $variant || (int) $variant->product_id !== (int) $product->id || ! $variant->is_active) {
                    throw ValidationException::withMessages([
                        'items' => "Shade untuk produk {$product->name} tidak valid atau sudah tidak aktif.",
                    ]);
                }

                if ((int) $variant->stock < $quantity) {
                    throw ValidationException::withMessages([
                        'items' => "Stok shade {$variant->shade_name} untuk produk {$product->name} tidak mencukupi.",
                    ]);
                }

                $stockBefore = (int) $variant->stock;
                $variant->decrement('stock', $quantity);
                $stockAfter = max(0, $stockBefore - $quantity);
                $variant->forceFill(['stock' => $stockAfter]);
                $this->inventoryMovementService->recordOrderReservation($order, $variant, $quantity, $stockBefore, $stockAfter);
                $price = (float) $variant->effective_price;

                return [
                    'product_id' => $product->id,
                    'product_variant_id' => $variant->id,
                    'product_name' => $product->name,
                    'shade_name' => $variant->shade_name,
                    'price' => $price,
                    'quantity' => $quantity,
                    'reserved_quantity' => $quantity,
                    'stock_status' => 'reserved',
                    'reserved_at' => now(),
                    'subtotal' => $price * $quantity,
                ];
            }

            if ((int) $product->stock < $quantity) {
                throw ValidationException::withMessages([
                    'items' => "Stok produk {$product->name} tidak mencukupi.",
                ]);
            }

            $stockBefore = (int) $product->stock;
            $product->decrement('stock', $quantity);
            $stockAfter = max(0, $stockBefore - $quantity);
            $product->forceFill(['stock' => $stockAfter]);
            $this->inventoryMovementService->recordOrderReservation($order, $product, $quantity, $stockBefore, $stockAfter);
            $price = (float) $product->price;

            return [
                'product_id' => $product->id,
                'product_variant_id' => null,
                'product_name' => $product->name,
                'shade_name' => $item['shade_name'] ?? null,
                'price' => $price,
                'quantity' => $quantity,
                'reserved_quantity' => $quantity,
                'stock_status' => 'reserved',
                'reserved_at' => now(),
                'subtotal' => $price * $quantity,
            ];
        });

        $order->items()->createMany($items->all());

        return $order->items()->get();
    }

    public function commitReservation(Order $order): void
    {
        $commitTimestamp = now();
        $items = $order->items()
            ->where('stock_status', 'reserved')
            ->get();

        $averageCosts = $this->inventoryCostingService->resolveAverageCostsForOrderItems($items, $commitTimestamp);

        $items->each(function (OrderItem $item) use ($order, $commitTimestamp, $averageCosts) {
                $target = $item->product_variant_id
                    ? ProductVariant::withTrashed()->find($item->product_variant_id)
                    : Product::withTrashed()->find($item->product_id);

                $costKey = $item->product_variant_id
                    ? 'variant-' . (int) $item->product_variant_id
                    : 'product-' . (int) $item->product_id;
                $costBasisUnit = $averageCosts[$costKey] ?? null;

                $item->forceFill([
                    'stock_status' => 'committed',
                    'committed_at' => $commitTimestamp,
                    'cost_basis_unit' => $costBasisUnit,
                    'cost_basis_total' => $costBasisUnit !== null
                        ? round((float) $costBasisUnit * (int) $item->quantity, 2)
                        : null,
                    'cost_basis_source' => $costBasisUnit !== null ? 'weighted_average_po' : 'unavailable',
                    'cost_snapshotted_at' => $costBasisUnit !== null ? $commitTimestamp : null,
                ])->save();

                if ($target) {
                    $this->inventoryMovementService->recordOrderCommit(
                        $order,
                        $target,
                        (int) ($item->reserved_quantity ?: $item->quantity)
                    );
                }
            });
    }

    public function validateRetryReservationAvailability(Order $order): void
    {
        $items = $order->items()
            ->where('stock_status', 'released')
            ->get();

        if ($items->isEmpty()) {
            return;
        }

        $productIds = $items->pluck('product_id')->unique()->values();
        $variantIds = $items->pluck('product_variant_id')->filter()->unique()->values();

        $products = Product::withTrashed()
            ->whereIn('id', $productIds)
            ->get()
            ->keyBy('id');

        $variants = ProductVariant::withTrashed()
            ->whereIn('id', $variantIds)
            ->get()
            ->keyBy('id');

        $items->each(function (OrderItem $item) use ($products, $variants) {
            $quantity = (int) ($item->reserved_quantity ?: $item->quantity);

            if ($item->product_variant_id) {
                $variant = $variants->get($item->product_variant_id);

                if (! $variant || (int) $variant->stock < $quantity) {
                    throw ValidationException::withMessages([
                        'order_id' => "Stok shade {$item->shade_name} untuk {$item->product_name} tidak lagi cukup untuk melanjutkan pembayaran.",
                    ]);
                }

                return;
            }

            $product = $products->get($item->product_id);

            if (! $product || (int) $product->stock < $quantity) {
                throw ValidationException::withMessages([
                    'order_id' => "Stok produk {$item->product_name} tidak lagi cukup untuk melanjutkan pembayaran.",
                ]);
            }
        });
    }

    public function restoreReleasedReservation(Order $order): void
    {
        $items = $order->items()
            ->where('stock_status', 'released')
            ->lockForUpdate()
            ->get();

        if ($items->isEmpty()) {
            return;
        }

        $productIds = $items->pluck('product_id')->unique()->values();
        $variantIds = $items->pluck('product_variant_id')->filter()->unique()->values();

        $products = Product::withTrashed()
            ->whereIn('id', $productIds)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $variants = ProductVariant::withTrashed()
            ->whereIn('id', $variantIds)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $restoredAt = now();

        $items->each(function (OrderItem $item) use ($order, $products, $variants, $restoredAt) {
            $quantity = (int) ($item->reserved_quantity ?: $item->quantity);

            if ($item->product_variant_id) {
                $variant = $variants->get($item->product_variant_id);

                if (! $variant || (int) $variant->stock < $quantity) {
                    throw ValidationException::withMessages([
                        'order_id' => "Stok shade {$item->shade_name} untuk {$item->product_name} tidak lagi cukup untuk melanjutkan pembayaran.",
                    ]);
                }

                $stockBefore = (int) $variant->stock;
                $variant->decrement('stock', $quantity);
                $stockAfter = max(0, $stockBefore - $quantity);
                $variant->forceFill(['stock' => $stockAfter]);
                $this->inventoryMovementService->recordOrderReservation($order, $variant, $quantity, $stockBefore, $stockAfter);
            } else {
                $product = $products->get($item->product_id);

                if (! $product || (int) $product->stock < $quantity) {
                    throw ValidationException::withMessages([
                        'order_id' => "Stok produk {$item->product_name} tidak lagi cukup untuk melanjutkan pembayaran.",
                    ]);
                }

                $stockBefore = (int) $product->stock;
                $product->decrement('stock', $quantity);
                $stockAfter = max(0, $stockBefore - $quantity);
                $product->forceFill(['stock' => $stockAfter]);
                $this->inventoryMovementService->recordOrderReservation($order, $product, $quantity, $stockBefore, $stockAfter);
            }

            $item->forceFill([
                'stock_status' => 'reserved',
                'reserved_at' => $restoredAt,
                'released_at' => null,
                'committed_at' => null,
            ])->save();
        });
    }

    public function releaseReservation(Order $order): void
    {
        $items = $order->items()
            ->where('stock_status', 'reserved')
            ->lockForUpdate()
            ->get();

        if ($items->isEmpty()) {
            return;
        }

        $productIds = $items->pluck('product_id')->unique()->values();
        $variantIds = $items->pluck('product_variant_id')->filter()->unique()->values();

        $products = Product::withTrashed()
            ->whereIn('id', $productIds)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $variants = ProductVariant::withTrashed()
            ->whereIn('id', $variantIds)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $items->each(function (OrderItem $item) use ($order, $products, $variants) {
            $quantity = (int) ($item->reserved_quantity ?: $item->quantity);

            if ($item->product_variant_id) {
                $variant = $variants->get($item->product_variant_id);

                if ($variant) {
                    $stockBefore = (int) $variant->stock;
                    $variant->increment('stock', $quantity);
                    $stockAfter = $stockBefore + $quantity;
                    $variant->forceFill(['stock' => $stockAfter]);
                    $this->inventoryMovementService->recordOrderRelease($order, $variant, $quantity, $stockBefore, $stockAfter);
                }
            } else {
                $product = $products->get($item->product_id);

                if ($product) {
                    $stockBefore = (int) $product->stock;
                    $product->increment('stock', $quantity);
                    $stockAfter = $stockBefore + $quantity;
                    $product->forceFill(['stock' => $stockAfter]);
                    $this->inventoryMovementService->recordOrderRelease($order, $product, $quantity, $stockBefore, $stockAfter);
                }
            }

            $item->forceFill([
                'stock_status' => 'released',
                'released_at' => now(),
            ])->save();
        });
    }
}

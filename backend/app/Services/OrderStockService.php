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

        $items = $itemInputs->map(function (array $item) use ($products, $variants) {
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

                $variant->decrement('stock', $quantity);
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

            $product->decrement('stock', $quantity);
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
        $order->items()
            ->where('stock_status', 'reserved')
            ->each(function (OrderItem $item) {
                $item->forceFill([
                    'stock_status' => 'committed',
                    'committed_at' => now(),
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

        $items->each(function (OrderItem $item) use ($products, $variants) {
            $quantity = (int) ($item->reserved_quantity ?: $item->quantity);

            if ($item->product_variant_id) {
                $variant = $variants->get($item->product_variant_id);

                if ($variant) {
                    $variant->increment('stock', $quantity);
                }
            } else {
                $product = $products->get($item->product_id);

                if ($product) {
                    $product->increment('stock', $quantity);
                }
            }

            $item->forceFill([
                'stock_status' => 'released',
                'released_at' => now(),
            ])->save();
        });
    }
}

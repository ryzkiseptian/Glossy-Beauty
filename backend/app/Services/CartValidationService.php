<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Collection;

class CartValidationService
{
    public function validate(array $items): array
    {
        $normalizedInputs = collect($items)
            ->filter(fn ($item) => is_array($item))
            ->map(fn (array $item) => [
                'product_id' => isset($item['product_id']) ? (int) $item['product_id'] : null,
                'variant_id' => isset($item['variant_id']) && $item['variant_id'] !== null ? (int) $item['variant_id'] : null,
                'quantity' => max(1, (int) ($item['quantity'] ?? 1)),
            ])
            ->filter(fn (array $item) => $item['product_id'])
            ->values();

        if ($normalizedInputs->isEmpty()) {
            return [
                'items' => [],
                'issues' => [],
                'changed' => false,
                'can_checkout' => true,
            ];
        }

        $products = Product::query()
            ->withCount('allVariants')
            ->whereIn('id', $normalizedInputs->pluck('product_id')->unique()->all())
            ->get()
            ->keyBy('id');

        $variants = ProductVariant::query()
            ->with('product')
            ->whereIn('id', $normalizedInputs->pluck('variant_id')->filter()->unique()->all())
            ->get()
            ->keyBy('id');

        $validatedItems = [];
        $issues = [];
        $changed = false;

        foreach ($normalizedInputs as $item) {
            $result = $this->validateItem($item, $products, $variants);

            if ($result['item']) {
                $validatedItems[] = $result['item'];
            }

            if ($result['issue']) {
                $issues[] = $result['issue'];
            }

            $changed = $changed || $result['changed'];
        }

        return [
            'items' => $validatedItems,
            'issues' => $issues,
            'changed' => $changed,
            'can_checkout' => $issues === [],
        ];
    }

    private function validateItem(array $item, Collection $products, Collection $variants): array
    {
        $product = $products->get($item['product_id']);

        if (! $product || ! $product->is_active) {
            return [
                'item' => null,
                'issue' => $this->issue($item, 'removed', 'Produk sudah tidak tersedia.'),
                'changed' => true,
            ];
        }

        $variantId = $item['variant_id'];
        $hasVariants = (int) ($product->all_variants_count ?? 0) > 0;

        if ($hasVariants && ! $variantId) {
            return [
                'item' => null,
                'issue' => $this->issue($item, 'removed', "Produk {$product->name} wajib memilih shade yang tersedia."),
                'changed' => true,
            ];
        }

        if ($variantId) {
            $variant = $variants->get($variantId);

            if (! $variant || (int) $variant->product_id !== (int) $product->id || ! $variant->is_active) {
                return [
                    'item' => null,
                    'issue' => $this->issue($item, 'removed', "Shade untuk produk {$product->name} sudah tidak aktif atau tidak valid."),
                    'changed' => true,
                ];
            }

            $availableStock = max(0, (int) $variant->stock);

            if ($availableStock <= 0) {
                return [
                    'item' => null,
                    'issue' => $this->issue($item, 'removed', "Shade {$variant->shade_name} untuk produk {$product->name} sedang habis."),
                    'changed' => true,
                ];
            }

            $validatedQuantity = min($item['quantity'], $availableStock);
            $price = (float) $variant->effective_price;

            return [
                'item' => [
                    'id_produk' => $product->id,
                    'nama_produk' => $product->name,
                    'harga' => $price,
                    'harga_coret' => null,
                    'foto' => $variant->image_url ?: $product->image_url,
                    'slug' => $product->slug,
                    'id_shade' => $variant->id,
                    'nama_shade' => $variant->shade_name,
                    'stok_tersedia' => $availableStock,
                    'jumlah' => $validatedQuantity,
                ],
                'issue' => $validatedQuantity !== $item['quantity']
                    ? $this->issue($item, 'adjusted', "Jumlah {$product->name} - {$variant->shade_name} disesuaikan ke stok tersedia.")
                    : null,
                'changed' => $validatedQuantity !== $item['quantity'],
            ];
        }

        $availableStock = max(0, (int) $product->stock);

        if ($availableStock <= 0) {
            return [
                'item' => null,
                'issue' => $this->issue($item, 'removed', "Produk {$product->name} sedang habis."),
                'changed' => true,
            ];
        }

        $validatedQuantity = min($item['quantity'], $availableStock);
        $price = (float) $product->price;

        return [
            'item' => [
                'id_produk' => $product->id,
                'nama_produk' => $product->name,
                'harga' => $price,
                'harga_coret' => null,
                'foto' => $product->image_url,
                'slug' => $product->slug,
                'id_shade' => null,
                'nama_shade' => null,
                'stok_tersedia' => $availableStock,
                'jumlah' => $validatedQuantity,
            ],
            'issue' => $validatedQuantity !== $item['quantity']
                ? $this->issue($item, 'adjusted', "Jumlah {$product->name} disesuaikan ke stok tersedia.")
                : null,
            'changed' => $validatedQuantity !== $item['quantity'],
        ];
    }

    private function issue(array $item, string $type, string $message): array
    {
        return [
            'product_id' => $item['product_id'],
            'variant_id' => $item['variant_id'],
            'type' => $type,
            'message' => $message,
        ];
    }
}

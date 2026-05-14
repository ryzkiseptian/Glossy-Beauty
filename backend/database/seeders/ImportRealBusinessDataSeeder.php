<?php

namespace Database\Seeders;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\StockOpname;
use App\Models\Supplier;
use App\Models\User;
use App\Services\InventoryMovementService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class ImportRealBusinessDataSeeder extends Seeder
{
    private const DEFAULT_PRIVATE_IMPORT_PATH = 'storage/app/private/imports/real-business-data.json';

    private array $productActivationMap = [];

    private array $variantActivationMap = [];

    public function __construct(
        private readonly InventoryMovementService $inventoryMovementService,
    ) {
    }

    public function run(): void
    {
        $this->importFrom($this->resolveImportPath());
    }

    public function importFrom(string $path): void
    {
        if (! is_file($path)) {
            throw new RuntimeException(
                "File import data asli tidak ditemukan di [{$path}]. " .
                'Simpan data asli di storage/app/private/imports/real-business-data.json ' .
                'atau atur REAL_BUSINESS_DATA_PATH pada environment aplikasi. ' .
                'Gunakan database/seeders/data/real-business-data.template.json sebagai template acuan.'
            );
        }

        $payload = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        $defaultActorId = $this->resolveActorId(Arr::get($payload, 'meta.default_actor_email'));

        DB::transaction(function () use ($payload, $defaultActorId) {
            $this->productActivationMap = [];
            $this->variantActivationMap = [];

            $this->importCategories((array) ($payload['categories'] ?? []), $defaultActorId);
            $this->importBrands((array) ($payload['brands'] ?? []), $defaultActorId);
            $this->importSuppliers((array) ($payload['suppliers'] ?? []), $defaultActorId);
            $this->importProducts((array) ($payload['products'] ?? []), $defaultActorId);
            $this->importVariants((array) ($payload['variants'] ?? []), $defaultActorId);
            $this->importPurchaseOrders((array) ($payload['purchase_orders'] ?? []), $defaultActorId);
            $this->importStockOpnames((array) ($payload['stock_opnames'] ?? []), $defaultActorId);
            $this->finalizeActivationStates();
        });
    }

    private function resolveImportPath(): string
    {
        $configuredPath = trim((string) env('REAL_BUSINESS_DATA_PATH', ''));

        if ($configuredPath !== '') {
            return $this->normalizeImportPath($configuredPath);
        }

        $privatePath = base_path(self::DEFAULT_PRIVATE_IMPORT_PATH);

        if (is_file($privatePath)) {
            return $privatePath;
        }

        return database_path('seeders/data/real-business-data.json');
    }

    private function normalizeImportPath(string $path): string
    {
        if ($this->isAbsolutePath($path)) {
            return $path;
        }

        return base_path(str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $path));
    }

    private function isAbsolutePath(string $path): bool
    {
        return str_starts_with($path, DIRECTORY_SEPARATOR)
            || preg_match('/^[A-Za-z]:[\\\\\\/]/', $path) === 1;
    }

    private function importCategories(array $categories, ?int $defaultActorId): void
    {
        foreach ($categories as $categoryData) {
            $name = $this->requiredString($categoryData, 'name');
            $slug = $this->normalizeSlug((string) ($categoryData['slug'] ?? $name), 'category.slug');
            $actorId = $this->resolveActorId($categoryData['actor_email'] ?? null, $defaultActorId);

            $this->upsertModel(Category::class, ['slug' => $slug], [
                'name' => $name,
                'slug' => $slug,
                'description' => $this->optionalString($categoryData['description'] ?? null),
                'created_by_user_id' => $actorId,
                'updated_by_user_id' => $actorId,
            ]);
        }
    }

    private function importBrands(array $brands, ?int $defaultActorId): void
    {
        foreach ($brands as $brandData) {
            $name = $this->requiredString($brandData, 'name');
            $slug = $this->normalizeSlug((string) ($brandData['slug'] ?? $name), 'brand.slug');
            $actorId = $this->resolveActorId($brandData['actor_email'] ?? null, $defaultActorId);

            $this->upsertModel(Brand::class, ['slug' => $slug], [
                'name' => $name,
                'slug' => $slug,
                'description' => $this->optionalString($brandData['description'] ?? null),
                'logo' => $this->optionalString($brandData['logo'] ?? null),
                'created_by_user_id' => $actorId,
                'updated_by_user_id' => $actorId,
            ]);
        }
    }

    private function importSuppliers(array $suppliers, ?int $defaultActorId): void
    {
        foreach ($suppliers as $supplierData) {
            $code = $this->requiredString($supplierData, 'code');
            $actorId = $this->resolveActorId($supplierData['actor_email'] ?? null, $defaultActorId);

            $this->upsertModel(Supplier::class, ['code' => $code], [
                'name' => $this->requiredString($supplierData, 'name'),
                'code' => $code,
                'contact_person' => $this->optionalString($supplierData['contact_person'] ?? null),
                'email' => $this->optionalString($supplierData['email'] ?? null),
                'phone' => $this->optionalString($supplierData['phone'] ?? null),
                'province' => $this->optionalString($supplierData['province'] ?? null),
                'city' => $this->optionalString($supplierData['city'] ?? null),
                'address' => $this->optionalString($supplierData['address'] ?? null),
                'notes' => $this->optionalString($supplierData['notes'] ?? null),
                'is_active' => (bool) ($supplierData['is_active'] ?? true),
                'created_by_user_id' => $actorId,
                'updated_by_user_id' => $actorId,
            ]);
        }
    }

    private function importProducts(array $products, ?int $defaultActorId): void
    {
        foreach ($products as $productData) {
            $name = $this->requiredString($productData, 'name');
            $slug = $this->normalizeSlug((string) ($productData['slug'] ?? $name), 'product.slug');
            $actorId = $this->resolveActorId($productData['actor_email'] ?? null, $defaultActorId);
            $category = $this->resolveCategory($productData);
            $brand = $this->resolveBrand($productData);
            $supplier = $this->resolveSupplierByCode($productData['primary_supplier_code'] ?? null, false);
            $existingProduct = Product::query()->withTrashed()->where('slug', $slug)->first();

            $this->upsertModel(Product::class, ['slug' => $slug], [
                'name' => $name,
                'slug' => $slug,
                'description' => $this->optionalString($productData['description'] ?? null),
                'category_id' => $category->id,
                'brand_id' => $brand->id,
                'primary_supplier_id' => $supplier?->id,
                'price' => $this->requiredNonNegativeNumber($productData, 'price'),
                'stock' => $existingProduct?->stock ?? 0,
                'weight_grams' => $this->optionalInteger($productData['weight_grams'] ?? null),
                'length_cm' => $this->optionalNumber($productData['length_cm'] ?? null),
                'width_cm' => $this->optionalNumber($productData['width_cm'] ?? null),
                'height_cm' => $this->optionalNumber($productData['height_cm'] ?? null),
                'image' => $this->optionalString($productData['image'] ?? null),
                'is_active' => false,
                'created_by_user_id' => $actorId,
                'updated_by_user_id' => $actorId,
            ]);

            $this->productActivationMap[$slug] = (bool) ($productData['is_active'] ?? false);
        }
    }

    private function importVariants(array $variants, ?int $defaultActorId): void
    {
        foreach ($variants as $variantData) {
            $product = $this->findProductBySlug($this->requiredString($variantData, 'product_slug'));
            $shadeName = $this->requiredString($variantData, 'shade_name');
            $slug = $this->normalizeSlug((string) ($variantData['slug'] ?? $shadeName), 'variant.slug');
            $sku = $this->optionalString($variantData['sku'] ?? null);
            $actorId = $this->resolveActorId($variantData['actor_email'] ?? null, $defaultActorId);
            $supplier = $this->resolveSupplierByCode($variantData['primary_supplier_code'] ?? null, false);

            $variant = $this->findOrNewVariant($product->id, $sku, $slug);

            if ($variant->exists && method_exists($variant, 'trashed') && $variant->trashed()) {
                $variant->restore();
            }

            $variant->fill([
                'product_id' => $product->id,
                'primary_supplier_id' => $supplier?->id,
                'shade_name' => $shadeName,
                'shade_code' => $this->optionalString($variantData['shade_code'] ?? null),
                'sku' => $sku,
                'name' => $this->optionalString($variantData['name'] ?? null) ?: $shadeName,
                'slug' => $slug,
                'image' => $this->optionalString($variantData['image'] ?? null),
                'price' => $this->optionalNumber($variantData['price'] ?? null),
                'stock' => $variant->exists ? (int) $variant->stock : 0,
                'weight_grams' => $this->optionalInteger($variantData['weight_grams'] ?? null),
                'length_cm' => $this->optionalNumber($variantData['length_cm'] ?? null),
                'width_cm' => $this->optionalNumber($variantData['width_cm'] ?? null),
                'height_cm' => $this->optionalNumber($variantData['height_cm'] ?? null),
                'sort_order' => max(0, (int) ($variantData['sort_order'] ?? 0)),
                'is_active' => false,
            ]);
            $variant->save();

            $variantKey = $sku ?: 'product:' . $product->slug . '::slug:' . $slug;
            $this->variantActivationMap[$variantKey] = (bool) ($variantData['is_active'] ?? false);
        }
    }

    private function importPurchaseOrders(array $purchaseOrders, ?int $defaultActorId): void
    {
        foreach ($purchaseOrders as $purchaseOrderData) {
            $poNumber = $this->requiredString($purchaseOrderData, 'po_number');
            $supplier = $this->resolveSupplierByCode($this->requiredString($purchaseOrderData, 'supplier_code'));
            $actorId = $this->resolveActorId($purchaseOrderData['actor_email'] ?? null, $defaultActorId);
            $itemsData = (array) ($purchaseOrderData['items'] ?? []);

            if ($itemsData === []) {
                throw new RuntimeException("Purchase order [{$poNumber}] wajib punya minimal satu item.");
            }

            /** @var PurchaseOrder $purchaseOrder */
            $purchaseOrder = $this->upsertModel(PurchaseOrder::class, ['po_number' => $poNumber], [
                'po_number' => $poNumber,
                'supplier_id' => $supplier->id,
                'status' => 'draft',
                'ordered_at' => $purchaseOrderData['ordered_at'] ?? now()->toDateString(),
                'expected_at' => $purchaseOrderData['expected_at'] ?? null,
                'notes' => $this->optionalString($purchaseOrderData['notes'] ?? null),
                'created_by_user_id' => $actorId,
                'updated_by_user_id' => $actorId,
            ]);

            $purchaseOrder->load('items');
            $existingItems = $purchaseOrder->items->keyBy(fn (PurchaseOrderItem $item) => $this->purchaseOrderItemKey(
                (int) $item->product_id,
                $item->product_variant_id ? (int) $item->product_variant_id : null
            ));

            $desiredKeys = [];

            foreach ($itemsData as $itemData) {
                [$product, $variant] = $this->resolvePurchaseOrderTarget($itemData);
                $itemKey = $this->purchaseOrderItemKey($product->id, $variant?->id);

                if (in_array($itemKey, $desiredKeys, true)) {
                    throw new RuntimeException("Purchase order [{$poNumber}] memiliki item duplikat untuk target [{$itemKey}].");
                }

                $desiredKeys[] = $itemKey;

                $desiredQtyOrdered = $this->requiredPositiveInteger($itemData, 'qty_ordered');
                $desiredQtyReceived = (int) ($itemData['qty_received'] ?? 0);

                if ($desiredQtyReceived > $desiredQtyOrdered) {
                    throw new RuntimeException("Qty received pada PO [{$poNumber}] melebihi qty ordered untuk target [{$itemKey}].");
                }

                $purchaseOrderItem = $existingItems->get($itemKey) ?? new PurchaseOrderItem([
                    'purchase_order_id' => $purchaseOrder->id,
                    'qty_received' => 0,
                ]);

                $purchaseOrderItem->fill([
                    'purchase_order_id' => $purchaseOrder->id,
                    'product_id' => $product->id,
                    'product_variant_id' => $variant?->id,
                    'product_name' => $product->name,
                    'variant_name' => $variant?->shade_name,
                    'sku' => $variant?->sku,
                    'qty_ordered' => $desiredQtyOrdered,
                    'unit_cost' => $this->requiredNonNegativeNumber($itemData, 'unit_cost'),
                ]);
                $purchaseOrderItem->save();

                $deltaReceived = $desiredQtyReceived - (int) $purchaseOrderItem->qty_received;

                if ($deltaReceived < 0) {
                    throw new RuntimeException("Import PO [{$poNumber}] tidak boleh menurunkan qty received yang sudah tercatat untuk target [{$itemKey}].");
                }

                if ($deltaReceived > 0) {
                    $target = $variant
                        ? ProductVariant::query()->lockForUpdate()->findOrFail($variant->id)
                        : Product::query()->lockForUpdate()->findOrFail($product->id);

                    $before = (int) $target->stock;
                    $after = $before + $deltaReceived;

                    $target->forceFill([
                        'stock' => $after,
                    ])->save();

                    $purchaseOrderItem->forceFill([
                        'qty_received' => (int) $purchaseOrderItem->qty_received + $deltaReceived,
                    ])->save();

                    $this->inventoryMovementService->receivePurchaseOrderItem(
                        $purchaseOrder,
                        $purchaseOrderItem->fresh(),
                        $target,
                        $deltaReceived,
                        $before,
                        $after,
                        $this->resolveActor($actorId)
                    );
                }
            }

            $purchaseOrder->items()
                ->get()
                ->filter(fn (PurchaseOrderItem $item) => ! in_array(
                    $this->purchaseOrderItemKey((int) $item->product_id, $item->product_variant_id ? (int) $item->product_variant_id : null),
                    $desiredKeys,
                    true
                ))
                ->each(function (PurchaseOrderItem $item) use ($poNumber) {
                    if ((int) $item->qty_received > 0) {
                        throw new RuntimeException("Import PO [{$poNumber}] tidak boleh menghapus item yang sudah pernah diterima.");
                    }

                    $item->delete();
                });

            $purchaseOrder->refresh();

            $totalOrdered = (int) $purchaseOrder->items->sum('qty_ordered');
            $totalReceived = (int) $purchaseOrder->items->sum('qty_received');
            $requestedStatus = (string) ($purchaseOrderData['status'] ?? 'submitted');
            $finalStatus = $this->resolvePurchaseOrderStatus($requestedStatus, $totalOrdered, $totalReceived);

            $purchaseOrder->forceFill([
                'status' => $finalStatus,
                'received_at' => $totalReceived > 0
                    ? ($purchaseOrderData['received_at'] ?? $purchaseOrder->received_at ?? now())
                    : null,
                'updated_by_user_id' => $actorId,
            ])->save();
        }
    }

    private function importStockOpnames(array $stockOpnames, ?int $defaultActorId): void
    {
        foreach ($stockOpnames as $stockOpnameData) {
            $opnameNumber = $this->requiredString($stockOpnameData, 'opname_number');
            $actorId = $this->resolveActorId($stockOpnameData['actor_email'] ?? null, $defaultActorId);
            $itemsData = (array) ($stockOpnameData['items'] ?? []);

            if ($itemsData === []) {
                throw new RuntimeException("Stock opname [{$opnameNumber}] wajib punya minimal satu item.");
            }

            $existingAppliedOpname = StockOpname::query()
                ->where('opname_number', $opnameNumber)
                ->where('status', 'applied')
                ->first();

            if ($existingAppliedOpname) {
                continue;
            }

            /** @var StockOpname $stockOpname */
            $stockOpname = $this->upsertModel(StockOpname::class, ['opname_number' => $opnameNumber], [
                'opname_number' => $opnameNumber,
                'status' => 'draft',
                'notes' => $this->optionalString($stockOpnameData['notes'] ?? null),
                'started_at' => $stockOpnameData['started_at'] ?? now(),
                'created_by_user_id' => $actorId,
                'updated_by_user_id' => $actorId,
            ]);

            $stockOpname->items()->delete();

            foreach ($itemsData as $itemData) {
                [$product, $variant] = $this->resolveStockOpnameTarget($itemData);
                $target = $variant ?: $product;
                $supplier = $variant?->primarySupplier ?: $product->primarySupplier;
                $countedStock = $this->requiredNonNegativeInteger($itemData, 'counted_stock');
                $systemStock = (int) $target->stock;

                $stockOpname->items()->create([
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
                    'notes' => $this->optionalString($itemData['notes'] ?? null),
                ]);
            }

            $requestedStatus = (string) ($stockOpnameData['status'] ?? 'draft');

            if ($requestedStatus !== 'applied') {
                continue;
            }

            $stockOpname->refresh();

            foreach ($stockOpname->items as $item) {
                $target = $item->product_variant_id
                    ? ProductVariant::query()->lockForUpdate()->findOrFail($item->product_variant_id)
                    : Product::query()->lockForUpdate()->findOrFail($item->product_id);

                $before = (int) $target->stock;
                $after = (int) $item->counted_stock;
                $itemLabel = $item->sku ?: $item->product_name;

                if ($before !== (int) $item->system_stock) {
                    throw new RuntimeException("Stock opname [{$opnameNumber}] stale untuk target [{$itemLabel}]. Jalankan ulang import setelah stok distabilkan.");
                }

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
                        $this->resolveActor($actorId)
                    );
                }
            }

            $stockOpname->forceFill([
                'status' => 'applied',
                'applied_at' => $stockOpnameData['applied_at'] ?? now(),
                'applied_by_user_id' => $actorId,
                'updated_by_user_id' => $actorId,
            ])->save();
        }
    }

    private function finalizeActivationStates(): void
    {
        foreach ($this->productActivationMap as $slug => $shouldBeActive) {
            $product = Product::query()
                ->with(['allVariants:id,product_id,primary_supplier_id,price'])
                ->where('slug', $slug)
                ->first();

            if (! $product) {
                continue;
            }

            if (! $shouldBeActive) {
                $product->forceFill(['is_active' => false])->save();
                continue;
            }

            if (! $product->primary_supplier_id && ! $product->allVariants->contains(fn (ProductVariant $variant) => $variant->primary_supplier_id)) {
                throw new RuntimeException("Produk [{$product->name}] tidak bisa diaktifkan karena belum punya supplier efektif.");
            }

            if (! $this->productHasReceivedPurchaseHistory($product)) {
                throw new RuntimeException("Produk [{$product->name}] tidak bisa diaktifkan karena belum punya histori purchase order yang diterima.");
            }

            $product->forceFill(['is_active' => true])->save();
        }

        foreach ($this->variantActivationMap as $variantKey => $shouldBeActive) {
            $variant = $this->findVariantByActivationKey($variantKey);

            if (! $variant) {
                continue;
            }

            if (! $shouldBeActive) {
                $variant->forceFill(['is_active' => false])->save();
                continue;
            }

            $product = $variant->relationLoaded('product') ? $variant->product : $variant->product()->first();
            $hasEffectiveSupplier = (bool) ($variant->primary_supplier_id ?: $product?->primary_supplier_id);
            $effectivePrice = $variant->price ?? $product?->price;

            if (! $hasEffectiveSupplier) {
                throw new RuntimeException("Variant [{$variant->shade_name}] tidak bisa diaktifkan karena belum punya supplier efektif.");
            }

            if ((float) $effectivePrice <= 0) {
                throw new RuntimeException("Variant [{$variant->shade_name}] tidak bisa diaktifkan karena harga efektif belum valid.");
            }

            $variant->forceFill(['is_active' => true])->save();
        }
    }

    private function upsertModel(string $modelClass, array $uniqueAttributes, array $fillAttributes): Model
    {
        /** @var Model $prototype */
        $prototype = new $modelClass();

        $query = $modelClass::query();

        if (in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive($prototype), true)) {
            $query = $query->withTrashed();
        }

        /** @var Model $instance */
        $instance = $query->firstOrNew($uniqueAttributes);

        if ($instance->exists && method_exists($instance, 'trashed') && $instance->trashed()) {
            $instance->restore();
        }

        $instance->fill($fillAttributes);
        $instance->save();

        return $instance;
    }

    private function resolveCategory(array $productData): Category
    {
        $slug = $this->optionalString($productData['category_slug'] ?? null)
            ?: $this->normalizeSlug($this->requiredString($productData, 'category'), 'product.category');

        $category = Category::query()->where('slug', $slug)->first();

        if (! $category) {
            throw new RuntimeException("Category [{$slug}] untuk produk tidak ditemukan.");
        }

        return $category;
    }

    private function resolveBrand(array $productData): Brand
    {
        $slug = $this->optionalString($productData['brand_slug'] ?? null)
            ?: $this->normalizeSlug($this->requiredString($productData, 'brand'), 'product.brand');

        $brand = Brand::query()->where('slug', $slug)->first();

        if (! $brand) {
            throw new RuntimeException("Brand [{$slug}] untuk produk tidak ditemukan.");
        }

        return $brand;
    }

    private function resolveSupplierByCode(mixed $supplierCode, bool $required = true): ?Supplier
    {
        $normalizedCode = $this->optionalString($supplierCode);

        if (! $normalizedCode) {
            if ($required) {
                throw new RuntimeException('primary_supplier_code atau supplier_code wajib diisi.');
            }

            return null;
        }

        $supplier = Supplier::query()->where('code', $normalizedCode)->first();

        if (! $supplier && $required) {
            throw new RuntimeException("Supplier dengan kode [{$normalizedCode}] tidak ditemukan.");
        }

        return $supplier;
    }

    private function findProductBySlug(string $slug): Product
    {
        $product = Product::query()->where('slug', $slug)->first();

        if (! $product) {
            throw new RuntimeException("Produk dengan slug [{$slug}] tidak ditemukan.");
        }

        return $product;
    }

    private function findOrNewVariant(int $productId, ?string $sku, string $slug): ProductVariant
    {
        if ($sku) {
            $existingBySku = ProductVariant::query()->withTrashed()->where('sku', $sku)->first();

            if ($existingBySku) {
                return $existingBySku;
            }
        }

        return ProductVariant::query()
            ->withTrashed()
            ->firstOrNew([
                'product_id' => $productId,
                'slug' => $slug,
            ]);
    }

    private function resolvePurchaseOrderTarget(array $itemData): array
    {
        $product = $this->findProductBySlug($this->requiredString($itemData, 'product_slug'));
        $variantSku = $this->optionalString($itemData['variant_sku'] ?? null);

        if (! $variantSku) {
            return [$product, null];
        }

        $variant = ProductVariant::query()
            ->where('product_id', $product->id)
            ->where('sku', $variantSku)
            ->first();

        if (! $variant) {
            throw new RuntimeException("Variant SKU [{$variantSku}] untuk produk [{$product->slug}] tidak ditemukan.");
        }

        return [$product, $variant];
    }

    private function resolveStockOpnameTarget(array $itemData): array
    {
        $targetType = (string) ($itemData['target_type'] ?? 'product');
        $product = $this->findProductBySlug($this->requiredString($itemData, 'product_slug'));

        if ($targetType !== 'variant') {
            return [$product, null];
        }

        $variantSku = $this->requiredString($itemData, 'variant_sku');

        $variant = ProductVariant::query()
            ->where('product_id', $product->id)
            ->where('sku', $variantSku)
            ->first();

        if (! $variant) {
            throw new RuntimeException("Variant SKU [{$variantSku}] untuk stock opname [{$product->slug}] tidak ditemukan.");
        }

        return [$product, $variant];
    }

    private function resolvePurchaseOrderStatus(string $requestedStatus, int $totalOrdered, int $totalReceived): string
    {
        if ($requestedStatus === 'cancelled' && $totalReceived === 0) {
            return 'cancelled';
        }

        if ($totalReceived <= 0) {
            return in_array($requestedStatus, ['draft', 'submitted', 'cancelled'], true)
                ? $requestedStatus
                : 'submitted';
        }

        return $totalReceived >= $totalOrdered ? 'received' : 'partially_received';
    }

    private function productHasReceivedPurchaseHistory(Product $product): bool
    {
        return PurchaseOrderItem::query()
            ->join('purchase_orders', 'purchase_orders.id', '=', 'purchase_order_items.purchase_order_id')
            ->whereIn('purchase_orders.status', ['partially_received', 'received'])
            ->where('purchase_order_items.qty_received', '>', 0)
            ->where(function ($query) use ($product) {
                $query
                    ->where(function ($productQuery) use ($product) {
                        $productQuery
                            ->where('purchase_order_items.product_id', $product->id)
                            ->whereNull('purchase_order_items.product_variant_id');
                    })
                    ->orWhereIn('purchase_order_items.product_variant_id', $product->allVariants->pluck('id'));
            })
            ->exists();
    }

    private function findVariantByActivationKey(string $key): ?ProductVariant
    {
        if (! str_contains($key, 'product:')) {
            return ProductVariant::query()->with('product:id,price,primary_supplier_id')->where('sku', $key)->first();
        }

        [, $rest] = explode('product:', $key, 2);
        [$productSlug, $slug] = explode('::slug:', $rest, 2);

        $product = Product::query()->where('slug', $productSlug)->first();

        if (! $product) {
            return null;
        }

        return ProductVariant::query()
            ->with('product:id,price,primary_supplier_id')
            ->where('product_id', $product->id)
            ->where('slug', $slug)
            ->first();
    }

    private function purchaseOrderItemKey(int $productId, ?int $variantId): string
    {
        return 'product:' . $productId . '|variant:' . ($variantId ?? 0);
    }

    private function resolveActorId(mixed $email, ?int $fallbackId = null): ?int
    {
        $normalizedEmail = $this->optionalString($email);

        if (! $normalizedEmail) {
            return $fallbackId;
        }

        return User::query()->where('email', $normalizedEmail)->value('id') ?: $fallbackId;
    }

    private function resolveActor(?int $actorId): ?User
    {
        return $actorId ? User::query()->find($actorId) : null;
    }

    private function requiredString(array $source, string $key): string
    {
        $value = $this->optionalString($source[$key] ?? null);

        if ($value === null) {
            throw new RuntimeException("Field [{$key}] wajib diisi pada file import data asli.");
        }

        return $value;
    }

    private function optionalString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $normalized = trim((string) $value);

        return $normalized !== '' ? $normalized : null;
    }

    private function normalizeSlug(string $value, string $fieldName): string
    {
        $slug = Str::slug(trim($value));

        if ($slug === '') {
            throw new RuntimeException("Field [{$fieldName}] menghasilkan slug kosong.");
        }

        return $slug;
    }

    private function requiredNonNegativeNumber(array $source, string $key): float
    {
        if (! array_key_exists($key, $source) || ! is_numeric($source[$key])) {
            throw new RuntimeException("Field [{$key}] wajib berupa angka.");
        }

        $value = (float) $source[$key];

        if ($value < 0) {
            throw new RuntimeException("Field [{$key}] tidak boleh negatif.");
        }

        return $value;
    }

    private function optionalNumber(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        if (! is_numeric($value)) {
            throw new RuntimeException('Field numerik opsional berisi nilai yang bukan angka.');
        }

        return (float) $value;
    }

    private function optionalInteger(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        if (! is_numeric($value)) {
            throw new RuntimeException('Field integer opsional berisi nilai yang bukan angka.');
        }

        return (int) $value;
    }

    private function requiredPositiveInteger(array $source, string $key): int
    {
        if (! array_key_exists($key, $source) || ! is_numeric($source[$key])) {
            throw new RuntimeException("Field [{$key}] wajib berupa integer.");
        }

        $value = (int) $source[$key];

        if ($value <= 0) {
            throw new RuntimeException("Field [{$key}] wajib lebih besar dari 0.");
        }

        return $value;
    }

    private function requiredNonNegativeInteger(array $source, string $key): int
    {
        if (! array_key_exists($key, $source) || ! is_numeric($source[$key])) {
            throw new RuntimeException("Field [{$key}] wajib berupa integer.");
        }

        $value = (int) $source[$key];

        if ($value < 0) {
            throw new RuntimeException("Field [{$key}] tidak boleh negatif.");
        }

        return $value;
    }
}

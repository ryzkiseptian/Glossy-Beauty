<?php

namespace App\Http\Controllers;

use App\Models\OrderItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\StockOpname;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    private function collectDashboardProductHistoryFlags(Collection $products): array
    {
        $productIds = $products->pluck('id')->filter()->map(fn ($id) => (int) $id)->values();

        if ($productIds->isEmpty()) {
            return [
                'purchase_product_ids' => [],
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

        return [
            'purchase_product_ids' => $directPurchaseProductIds
                ->merge($variantPurchaseProductIds)
                ->unique()
                ->values()
                ->all(),
        ];
    }

    private function summarizeDashboardCatalogHealth(Collection $products): array
    {
        $historyFlags = $this->collectDashboardProductHistoryFlags($products);

        return $products->reduce(function (array $carry, Product $product) use ($historyFlags) {
            $allVariantsCount = (int) ($product->all_variants_count ?? 0);
            $variantsWithSupplierCount = (int) ($product->all_variants_with_supplier_count ?? 0);
            $hasDirectSupplier = ! empty($product->primary_supplier_id);
            $hasEffectiveSupplierAssignment = $hasDirectSupplier || $variantsWithSupplierCount > 0;
            $hasPurchaseHistory = in_array((int) $product->id, $historyFlags['purchase_product_ids'] ?? [], true);
            $isReadyForOperations = $product->is_active && $hasEffectiveSupplierAssignment && $hasPurchaseHistory;

            $carry['products_ready'] += $isReadyForOperations ? 1 : 0;
            $carry['products_needing_supplier'] += ($product->is_active && ! $hasEffectiveSupplierAssignment) ? 1 : 0;
            $carry['products_needing_purchase_history'] += ($product->is_active && $hasEffectiveSupplierAssignment && ! $hasPurchaseHistory) ? 1 : 0;
            $carry['variants_missing_supplier'] += max(0, $allVariantsCount - ($hasDirectSupplier ? $allVariantsCount : $variantsWithSupplierCount));

            return $carry;
        }, [
            'products_ready' => 0,
            'products_needing_supplier' => 0,
            'products_needing_purchase_history' => 0,
            'variants_missing_supplier' => 0,
        ]);
    }

    private function buildDashboardSupplierCatalogSummary(Collection $suppliers): array
    {
        $supplierIds = $suppliers->pluck('id')->filter()->map(fn ($id) => (int) $id)->values();

        if ($supplierIds->isEmpty()) {
            return [];
        }

        $directProducts = Product::query()
            ->get(['id', 'brand_id', 'primary_supplier_id']);

        $directVariants = ProductVariant::query()
            ->with('product:id,brand_id,primary_supplier_id')
            ->whereIn('primary_supplier_id', $supplierIds)
            ->get(['id', 'product_id', 'primary_supplier_id']);

        $inheritedVariants = ProductVariant::query()
            ->with('product:id,brand_id,primary_supplier_id')
            ->whereNull('primary_supplier_id')
            ->whereHas('product', fn ($query) => $query->whereIn('primary_supplier_id', $supplierIds))
            ->get(['id', 'product_id', 'primary_supplier_id']);

        return $supplierIds
            ->mapWithKeys(function (int $supplierId) use ($directProducts, $directVariants, $inheritedVariants) {
                $supplierProducts = $directProducts->where('primary_supplier_id', $supplierId)->values();
                $supplierDirectVariants = $directVariants->where('primary_supplier_id', $supplierId)->values();
                $supplierInheritedVariants = $inheritedVariants
                    ->filter(fn (ProductVariant $variant) => (int) ($variant->product?->primary_supplier_id ?? 0) === $supplierId)
                    ->values();

                $linkedProductIds = $supplierProducts
                    ->pluck('id')
                    ->merge($supplierDirectVariants->pluck('product_id'))
                    ->merge($supplierInheritedVariants->pluck('product_id'))
                    ->filter()
                    ->unique()
                    ->values();

                $linkedBrandIds = $supplierProducts
                    ->pluck('brand_id')
                    ->merge($supplierDirectVariants->map(fn (ProductVariant $variant) => $variant->product?->brand_id))
                    ->merge($supplierInheritedVariants->map(fn (ProductVariant $variant) => $variant->product?->brand_id))
                    ->filter()
                    ->unique()
                    ->values();

                $linkedVariantIds = $supplierDirectVariants
                    ->pluck('id')
                    ->merge($supplierInheritedVariants->pluck('id'))
                    ->filter()
                    ->unique()
                    ->values();

                return [
                    $supplierId => [
                        'linked_brands_count' => $linkedBrandIds->count(),
                        'linked_products_count' => $linkedProductIds->count(),
                        'linked_variants_count' => $linkedVariantIds->count(),
                        'direct_products_count' => $supplierProducts->count(),
                        'direct_variants_count' => $supplierDirectVariants->count(),
                        'inherited_variants_count' => $supplierInheritedVariants->count(),
                    ],
                ];
            })
            ->all();
    }

    private function collectDashboardSalesMetrics(): array
    {
        $paidOrderItemsByOrder = OrderItem::query()
            ->with('order:id,payment_status,subtotal,discount_amount,shipping_cost,total')
            ->whereHas('order', fn ($query) => $query->where('payment_status', 'paid'))
            ->get()
            ->groupBy('order_id');

        $topSelling = collect();
        $grossMerchandiseRevenue = 0.0;
        $allocatedDiscountTotal = 0.0;
        $netMerchandiseRevenue = 0.0;
        $shippingRevenueCollected = 0.0;
        $customerPaidTotal = 0.0;

        $paidOrderItemsByOrder->each(function (Collection $orderItems) use (&$topSelling, &$grossMerchandiseRevenue, &$allocatedDiscountTotal, &$netMerchandiseRevenue, &$shippingRevenueCollected, &$customerPaidTotal) {
            /** @var OrderItem $first */
            $first = $orderItems->first();
            $order = $first->order;
            $orderSubtotal = max(0.0, (float) ($order?->subtotal ?? $orderItems->sum('subtotal')));
            $orderDiscount = max(0.0, (float) ($order?->discount_amount ?? 0));

            $grossMerchandiseRevenue += $orderSubtotal;
            $allocatedDiscountTotal += $orderDiscount;
            $netMerchandiseRevenue += max(0.0, $orderSubtotal - $orderDiscount);
            $shippingRevenueCollected += max(0.0, (float) ($order?->shipping_cost ?? 0));
            $customerPaidTotal += max(0.0, (float) ($order?->total ?? 0));

            $runningAllocatedDiscount = 0.0;
            $lastIndex = $orderItems->count() - 1;

            $orderItems->values()->each(function (OrderItem $item, int $index) use (&$topSelling, $orderSubtotal, $orderDiscount, &$runningAllocatedDiscount, $lastIndex) {
                $key = ($item->product_variant_id ? 'variant-' . $item->product_variant_id : 'product-' . $item->product_id);
                $lineGrossRevenue = round((float) $item->subtotal, 2);

                if ($orderDiscount <= 0 || $orderSubtotal <= 0) {
                    $allocatedDiscount = 0.0;
                } elseif ($index === $lastIndex) {
                    $allocatedDiscount = round(max(0.0, $orderDiscount - $runningAllocatedDiscount), 2);
                } else {
                    $allocatedDiscount = round($orderDiscount * ($lineGrossRevenue / $orderSubtotal), 2);
                    $runningAllocatedDiscount += $allocatedDiscount;
                }

                $lineNetRevenue = round(max(0.0, $lineGrossRevenue - $allocatedDiscount), 2);

                $existing = $topSelling->get($key, [
                    'product_id' => $item->product_id,
                    'variant_id' => $item->product_variant_id,
                    'product_slug' => null,
                    'sku' => $item->sku,
                    'label' => $item->shade_name
                        ? $item->product_name . ' - ' . $item->shade_name
                        : $item->product_name,
                    'sold_units' => 0,
                    'gross_merchandise_revenue' => 0.0,
                    'allocated_discount' => 0.0,
                    'net_merchandise_revenue' => 0.0,
                ]);

                $existing['sold_units'] += (int) $item->quantity;
                $existing['gross_merchandise_revenue'] = round((float) $existing['gross_merchandise_revenue'] + $lineGrossRevenue, 2);
                $existing['allocated_discount'] = round((float) $existing['allocated_discount'] + $allocatedDiscount, 2);
                $existing['net_merchandise_revenue'] = round((float) $existing['net_merchandise_revenue'] + $lineNetRevenue, 2);

                $topSelling->put($key, $existing);
            });
        });

        $productSlugs = Product::query()
            ->whereIn('id', $topSelling->pluck('product_id')->filter()->unique())
            ->pluck('slug', 'id');

        $variantSkus = ProductVariant::query()
            ->whereIn('id', $topSelling->pluck('variant_id')->filter()->unique())
            ->pluck('sku', 'id');

        $topSellingProducts = $topSelling
            ->map(function (array $row) use ($productSlugs, $variantSkus) {
                $row['product_slug'] = $productSlugs[(int) $row['product_id']] ?? null;
                $row['sku'] = $row['variant_id']
                    ? ($variantSkus[(int) $row['variant_id']] ?? $row['sku'])
                    : $row['sku'];
                $row['paid_revenue'] = $row['net_merchandise_revenue'];

                return $row;
            })
            ->sort(function (array $left, array $right) {
                $soldComparison = $right['sold_units'] <=> $left['sold_units'];

                if ($soldComparison !== 0) {
                    return $soldComparison;
                }

                return $right['net_merchandise_revenue'] <=> $left['net_merchandise_revenue'];
            })
            ->values()
            ->take(5)
            ->values()
            ->all();

        return [
            'summary' => [
                'gross_merchandise_revenue' => round($grossMerchandiseRevenue, 2),
                'allocated_discount' => round($allocatedDiscountTotal, 2),
                'net_merchandise_revenue' => round($netMerchandiseRevenue, 2),
                'shipping_revenue_collected' => round($shippingRevenueCollected, 2),
                'customer_paid_total' => round($customerPaidTotal, 2),
            ],
            'top_selling_products' => $topSellingProducts,
        ];
    }

    private function serializeUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'created_at' => $user->created_at,
            'updated_at' => $user->updated_at,
            'created_by_name' => $user->creator?->name,
            'updated_by_name' => $user->updater?->name,
        ];
    }

    public function dashboard()
    {
        $dashboardProducts = Product::query()
            ->withCount([
                'allVariants as all_variants_count',
                'allVariants as all_variants_with_supplier_count' => fn ($query) => $query->whereNotNull('primary_supplier_id'),
            ])
            ->get(['id', 'is_active', 'primary_supplier_id']);

        $catalogHealthSummary = $this->summarizeDashboardCatalogHealth($dashboardProducts);

        $lowStockVariantCount = ProductVariant::query()
            ->where('is_active', true)
            ->where('stock', '<=', 5)
            ->count();

        $outstandingReservedUnits = (int) OrderItem::query()
            ->where('stock_status', 'reserved')
            ->whereNull('released_at')
            ->whereNull('committed_at')
            ->sum('reserved_quantity');

        $pendingPaymentCount = Order::query()
            ->whereIn('payment_status', ['pending', 'unpaid'])
            ->count();

        $paidOrderCount = Order::query()
            ->where('payment_status', 'paid')
            ->count();

        $salesMetrics = $this->collectDashboardSalesMetrics();
        $salesSummary = $salesMetrics['summary'];

        $recentOrders = Order::query()
            ->with(['creator:id,name', 'updater:id,name'])
            ->latest()
            ->take(6)
            ->get(['id', 'order_number', 'customer_name', 'status', 'payment_status', 'total', 'created_at', 'updated_at', 'created_by_user_id', 'updated_by_user_id']);
        $topSellingProducts = $salesMetrics['top_selling_products'];

        $supplierPurchaseSummary = PurchaseOrderItem::query()
            ->join('purchase_orders', 'purchase_orders.id', '=', 'purchase_order_items.purchase_order_id')
            ->whereIn('purchase_orders.status', ['partially_received', 'received'])
            ->groupBy('purchase_orders.supplier_id')
            ->get([
                'purchase_orders.supplier_id',
                \Illuminate\Support\Facades\DB::raw('COUNT(DISTINCT purchase_orders.id) as received_purchase_orders_count'),
                \Illuminate\Support\Facades\DB::raw('SUM(purchase_order_items.qty_received) as received_units'),
            ])
            ->keyBy('supplier_id');

        $activeSuppliers = Supplier::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get();

        $supplierCatalogSummary = $this->buildDashboardSupplierCatalogSummary($activeSuppliers);

        $supplierSummary = $activeSuppliers
            ->map(function (Supplier $supplier) use ($supplierPurchaseSummary, $supplierCatalogSummary) {
                $summary = $supplierPurchaseSummary->get($supplier->id);
                $catalogSummary = $supplierCatalogSummary[(int) $supplier->id] ?? [];

                return [
                    'id' => $supplier->id,
                    'name' => $supplier->name,
                    'code' => $supplier->code,
                    'brands_count' => (int) ($catalogSummary['linked_brands_count'] ?? 0),
                    'products_count' => (int) ($catalogSummary['linked_products_count'] ?? 0),
                    'variants_count' => (int) ($catalogSummary['linked_variants_count'] ?? 0),
                    'direct_products_count' => (int) ($catalogSummary['direct_products_count'] ?? 0),
                    'direct_variants_count' => (int) ($catalogSummary['direct_variants_count'] ?? 0),
                    'inherited_variants_count' => (int) ($catalogSummary['inherited_variants_count'] ?? 0),
                    'received_purchase_orders_count' => (int) ($summary->received_purchase_orders_count ?? 0),
                    'received_units' => (int) ($summary->received_units ?? 0),
                    'city' => $supplier->city,
                    'province' => $supplier->province,
                    'contact_person' => $supplier->contact_person,
                ];
            })
            ->sortByDesc('received_units')
            ->values()
            ->take(6)
            ->values();

        $stockAlerts = ProductVariant::query()
            ->with([
                'product:id,name,slug,primary_supplier_id',
                'product.primarySupplier:id,name,code',
                'primarySupplier:id,name,code',
            ])
            ->where('is_active', true)
            ->where('stock', '<=', 5)
            ->orderBy('stock')
            ->orderBy('id')
            ->limit(8)
            ->get()
            ->map(function (ProductVariant $variant) {
                $effectiveSupplier = $variant->primarySupplier ?: $variant->product?->primarySupplier;

                return [
                    'variant_id' => $variant->id,
                    'product_id' => $variant->product_id,
                    'product_name' => $variant->product?->name,
                    'product_slug' => $variant->product?->slug,
                    'variant_name' => $variant->shade_name,
                    'sku' => $variant->sku,
                    'stock' => (int) $variant->stock,
                    'threshold' => 5,
                    'supplier_name' => $effectiveSupplier?->name,
                    'supplier_code' => $effectiveSupplier?->code,
                ];
            })
            ->values();

        $recentActivities = $this->buildRecentActivities(
            $recentOrders,
            PurchaseOrder::query()
                ->with('supplier:id,name,code')
                ->latest('updated_at')
                ->take(5)
                ->get(['id', 'po_number', 'supplier_id', 'status', 'received_at', 'updated_at']),
            StockOpname::query()
                ->latest('updated_at')
                ->take(5)
                ->get(['id', 'opname_number', 'status', 'applied_at', 'updated_at'])
        );

        return response()->json([
            'overview' => [
                'total_orders' => Order::count(),
                'pending_payment_orders' => $pendingPaymentCount,
                'paid_orders' => $paidOrderCount,
                'paid_revenue' => round((float) ($salesSummary['customer_paid_total'] ?? 0), 2),
                'customer_paid_total' => round((float) ($salesSummary['customer_paid_total'] ?? 0), 2),
                'gross_merchandise_revenue' => round((float) ($salesSummary['gross_merchandise_revenue'] ?? 0), 2),
                'allocated_discount' => round((float) ($salesSummary['allocated_discount'] ?? 0), 2),
                'net_merchandise_revenue' => round((float) ($salesSummary['net_merchandise_revenue'] ?? 0), 2),
                'shipping_revenue_collected' => round((float) ($salesSummary['shipping_revenue_collected'] ?? 0), 2),
                'low_stock_variants' => $lowStockVariantCount,
            ],
            'catalog_health' => [
                'suppliers' => Supplier::where('is_active', true)->count(),
                'received_purchase_orders' => PurchaseOrder::where('status', 'received')->count(),
                'products_ready' => $catalogHealthSummary['products_ready'],
                'products_needing_supplier' => $catalogHealthSummary['products_needing_supplier'],
                'products_needing_purchase_history' => $catalogHealthSummary['products_needing_purchase_history'],
                'low_stock_variants' => $lowStockVariantCount,
                'outstanding_reserved_units' => $outstandingReservedUnits,
                'variants_missing_supplier' => $catalogHealthSummary['variants_missing_supplier'],
            ],
            'recent_orders' => $recentOrders,
            'top_selling_products' => $topSellingProducts,
            'recent_activity' => $recentActivities,
            'supplier_summary' => $supplierSummary,
            'stock_alerts' => $stockAlerts,
        ]);
    }

    private function buildRecentActivities(Collection $recentOrders, Collection $recentPurchaseOrders, Collection $recentStockOpnames): array
    {
        $orderActivities = $recentOrders->map(fn (Order $order) => [
            'type' => 'order',
            'label' => $order->order_number,
            'description' => $order->customer_name,
            'status' => $order->payment_status,
            'meta' => 'Order baru / update order',
            'created_at' => $order->updated_at ?? $order->created_at,
        ]);

        $purchaseOrderActivities = $recentPurchaseOrders->map(fn (PurchaseOrder $purchaseOrder) => [
            'type' => 'purchase_order',
            'label' => $purchaseOrder->po_number,
            'description' => $purchaseOrder->supplier?->name,
            'status' => $purchaseOrder->status,
            'meta' => $purchaseOrder->status === 'received'
                ? 'Barang masuk dari supplier'
                : 'Update purchase order',
            'created_at' => $purchaseOrder->updated_at ?? $purchaseOrder->received_at,
        ]);

        $stockOpnameActivities = $recentStockOpnames->map(fn (StockOpname $stockOpname) => [
            'type' => 'stock_opname',
            'label' => $stockOpname->opname_number,
            'description' => $stockOpname->notes ?: 'Stock opname',
            'status' => $stockOpname->status,
            'meta' => $stockOpname->status === 'applied'
                ? 'Sinkron stok gudang'
                : 'Draft stock opname',
            'created_at' => $stockOpname->updated_at ?? $stockOpname->applied_at ?? $stockOpname->created_at,
        ]);

        return collect($orderActivities->all())
            ->merge($purchaseOrderActivities)
            ->merge($stockOpnameActivities)
            ->sortByDesc(fn (array $activity) => $activity['created_at'])
            ->take(8)
            ->values()
            ->all();
    }

    public function users(Request $request)
    {
        $query = User::query()
            ->with(['creator:id,name', 'updater:id,name'])
            ->select(['id', 'name', 'email', 'role', 'created_at', 'updated_at', 'created_by_user_id', 'updated_by_user_id'])
            ->latest();

        if ($request->filled('role')) {
            $query->where('role', $request->string('role')->value());
        }

        $search = $request->string('search')->value() ?: $request->string('q')->value();

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('email', 'like', '%' . $search . '%');
            });
        }

        return response()->json(
            $query
                ->paginate($request->integer('per_page', 10))
                ->through(fn (User $user) => $this->serializeUser($user))
        );
    }

    public function orders(Request $request)
    {
        $baseQuery = Order::query();

        if ($request->filled('status')) {
            $baseQuery->where('status', $request->string('status')->value());
        }

        if ($request->filled('payment_status')) {
            $baseQuery->where('payment_status', $request->string('payment_status')->value());
        }

        $search = $request->string('search')->value() ?: $request->string('q')->value();

        if ($search !== '') {
            $baseQuery->where(function ($builder) use ($search) {
                $builder
                    ->where('order_number', 'like', '%' . $search . '%')
                    ->orWhere('customer_name', 'like', '%' . $search . '%')
                    ->orWhere('customer_email', 'like', '%' . $search . '%');
            });
        }

        $totalMatchingOrders = (clone $baseQuery)->count();
        $pendingPaymentCount = (clone $baseQuery)
            ->whereIn('payment_status', ['pending', 'unpaid'])
            ->count();
        $paidCount = (clone $baseQuery)
            ->where('payment_status', 'paid')
            ->count();

        $paginator = (clone $baseQuery)
            ->with([
                'items.product:id,name,image',
                'items.variant:id,product_id,shade_name,shade_code,sku,name,slug,image,price,stock,is_active',
                'latestPayment',
                'creator:id,name',
                'updater:id,name',
            ])
            ->latest()
            ->paginate($request->integer('per_page', 10));

        $payload = $paginator->toArray();
        $payload['summary'] = [
            'total_orders' => $totalMatchingOrders,
            'pending_payment_orders' => $pendingPaymentCount,
            'paid_orders' => $paidCount,
        ];

        return response()->json($payload);
    }

    public function storeUser(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'role' => ['required', Rule::in(['admin', 'user'])],
            'password' => 'required|string|min:8|max:255',
        ]);

        $user = User::query()->create([
            'name' => trim($data['name']),
            'email' => mb_strtolower(trim($data['email'])),
            'role' => $data['role'],
            'password' => Hash::make($data['password']),
            'email_verified_at' => now(),
            'created_by_user_id' => $request->user()?->id,
            'updated_by_user_id' => $request->user()?->id,
        ])->fresh(['creator:id,name', 'updater:id,name']);

        return response()->json([
            'message' => 'User berhasil dibuat.',
            'data' => $this->serializeUser($user),
        ], 201);
    }

    public function updateUser(Request $request, User $user)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::in(['admin', 'user'])],
            'password' => 'nullable|string|min:8|max:255',
        ]);

        $this->guardProtectedAdminChanges($request->user(), $user, $data['role']);

        $payload = [
            'name' => trim($data['name']),
            'email' => mb_strtolower(trim($data['email'])),
            'role' => $data['role'],
            'updated_by_user_id' => $request->user()?->id,
        ];

        if (! blank($data['password'] ?? null)) {
            $payload['password'] = Hash::make($data['password']);
        }

        $user->update($payload);

        return response()->json([
            'message' => 'User berhasil diperbarui.',
            'data' => $this->serializeUser($user->fresh(['creator:id,name', 'updater:id,name'])),
        ]);
    }

    public function destroyUser(Request $request, User $user)
    {
        $this->guardProtectedAdminDeletion($request->user(), $user);

        $user->delete();

        return response()->json([
            'message' => 'User berhasil dihapus.',
        ]);
    }

    private function guardProtectedAdminChanges(User $actor, User $target, string $nextRole): void
    {
        if ($actor->id === $target->id && $target->isAdmin() && $nextRole !== 'admin') {
            throw ValidationException::withMessages([
                'role' => 'Admin tidak boleh menurunkan role akunnya sendiri.',
            ]);
        }

        if ($target->isAdmin() && $nextRole !== 'admin' && User::query()->where('role', 'admin')->count() <= 1) {
            throw ValidationException::withMessages([
                'role' => 'Sistem harus memiliki minimal satu admin aktif.',
            ]);
        }
    }

    private function guardProtectedAdminDeletion(User $actor, User $target): void
    {
        if ($actor->id === $target->id) {
            throw ValidationException::withMessages([
                'user' => 'Admin tidak boleh menghapus akunnya sendiri.',
            ]);
        }

        if ($target->isAdmin() && User::query()->where('role', 'admin')->count() <= 1) {
            throw ValidationException::withMessages([
                'user' => 'Admin terakhir tidak boleh dihapus.',
            ]);
        }
    }
}

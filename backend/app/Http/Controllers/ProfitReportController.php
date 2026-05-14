<?php

namespace App\Http\Controllers;

use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrderItem;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class ProfitReportController extends Controller
{
    public function index(Request $request)
    {
        $type = $request->string('type')->value();
        $supplierId = $request->filled('supplier_id') ? (int) $request->input('supplier_id') : null;
        $search = trim((string) ($request->input('search') ?: $request->input('q') ?: ''));

        $purchaseStats = $this->purchaseStats();
        $salesStats = $this->salesStats();
        $rows = $this->buildRows($purchaseStats, $salesStats['groups'], $supplierId, $search, $type);

        return response()->json([
            'data' => $rows->values(),
            'meta' => $this->buildSummary($rows, $salesStats['summary']),
        ]);
    }

    private function purchaseStats(): Collection
    {
        return PurchaseOrderItem::query()
            ->with([
                'purchaseOrder:id,supplier_id,status,updated_at',
                'product:id,name,stock,price,primary_supplier_id,is_active',
                'product.primarySupplier:id,name,code',
                'variant:id,product_id,shade_name,sku,stock,price,primary_supplier_id,is_active',
                'variant.primarySupplier:id,name,code',
                'variant.product:id,name,price,primary_supplier_id',
                'variant.product.primarySupplier:id,name,code',
            ])
            ->where('qty_received', '>', 0)
            ->whereHas('purchaseOrder', fn ($query) => $query->whereIn('status', ['partially_received', 'received']))
            ->get()
            ->groupBy(fn (PurchaseOrderItem $item) => $item->product_variant_id ? 'variant-' . $item->product_variant_id : 'product-' . $item->product_id)
            ->map(function (Collection $items) {
                /** @var PurchaseOrderItem $latest */
                $latest = $items->sortByDesc(fn (PurchaseOrderItem $item) => $item->purchaseOrder?->updated_at?->timestamp ?? $item->updated_at?->timestamp ?? 0)->first();
                /** @var PurchaseOrderItem $sample */
                $sample = $items->first();
                $receivedUnits = (int) $items->sum('qty_received');
                $totalCost = (float) $items->sum(fn (PurchaseOrderItem $item) => (int) $item->qty_received * (float) $item->unit_cost);
                $product = $sample->product;
                $variant = $sample->variant;
                $supplier = $variant?->primarySupplier ?: $product?->primarySupplier ?: $variant?->product?->primarySupplier;
                $sellingPrice = $variant
                    ? (float) ($variant->price ?? $variant->product?->price ?? 0)
                    : (float) ($product?->price ?? 0);
                $currentStock = $variant ? (int) $variant->stock : (int) ($product?->stock ?? 0);
                $targetLabel = $variant
                    ? trim(($variant->product?->name ?: $sample->product_name) . ' - ' . ($variant->shade_name ?: $sample->variant_name))
                    : ($product?->name ?: $sample->product_name);

                return [
                    'key' => $sample->product_variant_id ? 'variant-' . $sample->product_variant_id : 'product-' . $sample->product_id,
                    'type' => $sample->product_variant_id ? 'variant' : 'product',
                    'product_id' => $sample->product_id,
                    'variant_id' => $sample->product_variant_id,
                    'label' => $targetLabel,
                    'sku' => $variant?->sku ?: $sample->sku,
                    'supplier_id' => $supplier?->id,
                    'supplier_name' => $supplier?->name,
                    'supplier_code' => $supplier?->code,
                    'is_active' => $sample->product_variant_id ? (bool) ($variant?->is_active ?? true) : (bool) ($product?->is_active ?? true),
                    'selling_price' => round($sellingPrice, 2),
                    'current_stock' => max(0, $currentStock),
                    'received_units' => $receivedUnits,
                    'total_purchase_cost' => round($totalCost, 2),
                    'avg_purchase_cost' => $receivedUnits > 0 ? round($totalCost / $receivedUnits, 2) : 0,
                    'last_purchase_cost' => round((float) ($latest?->unit_cost ?? 0), 2),
                ];
            });
    }

    private function salesStats(): Collection
    {
        $items = OrderItem::query()
            ->with('order:id,payment_status,subtotal,discount_amount,shipping_cost,total,payment_gateway_fee,shipping_subsidy_cost,packaging_cost,other_operational_cost')
            ->whereHas('order', fn ($query) => $query->where('payment_status', 'paid'))
            ->get()
            ->groupBy('order_id');

        $grouped = collect();
        $grossMerchandiseRevenue = 0.0;
        $allocatedDiscountTotal = 0.0;
        $netMerchandiseRevenue = 0.0;
        $shippingRevenueCollected = 0.0;
        $customerPaidTotal = 0.0;
        $paymentGatewayFeeTotal = 0.0;
        $shippingSubsidyCostTotal = 0.0;
        $packagingCostTotal = 0.0;
        $otherOperationalCostTotal = 0.0;

        $items->each(function (Collection $orderItems) use (&$grouped, &$grossMerchandiseRevenue, &$allocatedDiscountTotal, &$netMerchandiseRevenue, &$shippingRevenueCollected, &$customerPaidTotal, &$paymentGatewayFeeTotal, &$shippingSubsidyCostTotal, &$packagingCostTotal, &$otherOperationalCostTotal) {
            /** @var OrderItem $first */
            $first = $orderItems->first();
            $order = $first->order;
            $orderSubtotal = max(0.0, (float) ($order?->subtotal ?? $orderItems->sum('subtotal')));
            $orderDiscount = max(0.0, (float) ($order?->discount_amount ?? 0));
            $paymentGatewayFee = max(0.0, (float) ($order?->payment_gateway_fee ?? 0));
            $shippingSubsidyCost = max(0.0, (float) ($order?->shipping_subsidy_cost ?? 0));
            $packagingCost = max(0.0, (float) ($order?->packaging_cost ?? 0));
            $otherOperationalCost = max(0.0, (float) ($order?->other_operational_cost ?? 0));
            $operationalCostTotal = $paymentGatewayFee + $shippingSubsidyCost + $packagingCost + $otherOperationalCost;
            $runningAllocated = 0.0;
            $runningPaymentGatewayFeeAllocated = 0.0;
            $runningShippingSubsidyAllocated = 0.0;
            $runningPackagingAllocated = 0.0;
            $runningOtherOperationalAllocated = 0.0;
            $runningOperationalAllocated = 0.0;
            $lastIndex = $orderItems->count() - 1;

            $grossMerchandiseRevenue += $orderSubtotal;
            $allocatedDiscountTotal += $orderDiscount;
            $netMerchandiseRevenue += max(0.0, $orderSubtotal - $orderDiscount);
            $shippingRevenueCollected += max(0.0, (float) ($order?->shipping_cost ?? 0));
            $customerPaidTotal += max(0.0, (float) ($order?->total ?? 0));
            $paymentGatewayFeeTotal += $paymentGatewayFee;
            $shippingSubsidyCostTotal += $shippingSubsidyCost;
            $packagingCostTotal += $packagingCost;
            $otherOperationalCostTotal += $otherOperationalCost;

            $orderItems->values()->each(function (OrderItem $item, int $index) use (&$grouped, $orderItems, $orderSubtotal, $orderDiscount, $paymentGatewayFee, $shippingSubsidyCost, $packagingCost, $otherOperationalCost, $operationalCostTotal, &$runningAllocated, &$runningPaymentGatewayFeeAllocated, &$runningShippingSubsidyAllocated, &$runningPackagingAllocated, &$runningOtherOperationalAllocated, &$runningOperationalAllocated, $lastIndex) {
                $key = $item->product_variant_id ? 'variant-' . $item->product_variant_id : 'product-' . $item->product_id;
                $lineGrossRevenue = round((float) $item->subtotal, 2);

                if ($orderDiscount <= 0 || $orderSubtotal <= 0) {
                    $allocatedDiscount = 0.0;
                } elseif ($index === $lastIndex) {
                    $allocatedDiscount = round(max(0.0, $orderDiscount - $runningAllocated), 2);
                } else {
                    $ratio = $lineGrossRevenue / $orderSubtotal;
                    $allocatedDiscount = round($orderDiscount * $ratio, 2);
                    $runningAllocated += $allocatedDiscount;
                }

                $lineNetRevenue = round(max(0.0, $lineGrossRevenue - $allocatedDiscount), 2);
                $allocationBase = max(0.0, $orderSubtotal - $orderDiscount);

                if ($operationalCostTotal <= 0 || $allocationBase <= 0) {
                    $allocatedPaymentGatewayFee = 0.0;
                    $allocatedShippingSubsidyCost = 0.0;
                    $allocatedPackagingCost = 0.0;
                    $allocatedOtherOperationalCost = 0.0;
                    $allocatedOperationalCost = 0.0;
                } elseif ($index === $lastIndex) {
                    $allocatedPaymentGatewayFee = round(max(0.0, $paymentGatewayFee - $runningPaymentGatewayFeeAllocated), 2);
                    $allocatedShippingSubsidyCost = round(max(0.0, $shippingSubsidyCost - $runningShippingSubsidyAllocated), 2);
                    $allocatedPackagingCost = round(max(0.0, $packagingCost - $runningPackagingAllocated), 2);
                    $allocatedOtherOperationalCost = round(max(0.0, $otherOperationalCost - $runningOtherOperationalAllocated), 2);
                } else {
                    $ratio = $lineNetRevenue / $allocationBase;
                    $allocatedPaymentGatewayFee = round($paymentGatewayFee * $ratio, 2);
                    $allocatedShippingSubsidyCost = round($shippingSubsidyCost * $ratio, 2);
                    $allocatedPackagingCost = round($packagingCost * $ratio, 2);
                    $allocatedOtherOperationalCost = round($otherOperationalCost * $ratio, 2);
                    $runningPaymentGatewayFeeAllocated += $allocatedPaymentGatewayFee;
                    $runningShippingSubsidyAllocated += $allocatedShippingSubsidyCost;
                    $runningPackagingAllocated += $allocatedPackagingCost;
                    $runningOtherOperationalAllocated += $allocatedOtherOperationalCost;
                }

                $allocatedOperationalCost = round(
                    $allocatedPaymentGatewayFee
                    + $allocatedShippingSubsidyCost
                    + $allocatedPackagingCost
                    + $allocatedOtherOperationalCost,
                    2
                );
                $runningOperationalAllocated += $allocatedOperationalCost;

                $existing = $grouped->get($key, [
                    'sold_units' => 0,
                    'gross_merchandise_revenue' => 0.0,
                    'allocated_discount' => 0.0,
                    'net_merchandise_revenue' => 0.0,
                    'allocated_payment_gateway_fee' => 0.0,
                    'allocated_shipping_subsidy_cost' => 0.0,
                    'allocated_packaging_cost' => 0.0,
                    'allocated_other_operational_cost' => 0.0,
                    'allocated_operational_cost_total' => 0.0,
                    'snapshot_items' => collect(),
                    'fallback_items' => collect(),
                ]);

                $existing['sold_units'] += (int) $item->quantity;
                $existing['gross_merchandise_revenue'] = round((float) $existing['gross_merchandise_revenue'] + $lineGrossRevenue, 2);
                $existing['allocated_discount'] = round((float) $existing['allocated_discount'] + $allocatedDiscount, 2);
                $existing['net_merchandise_revenue'] = round((float) $existing['net_merchandise_revenue'] + $lineNetRevenue, 2);
                $existing['allocated_payment_gateway_fee'] = round((float) $existing['allocated_payment_gateway_fee'] + $allocatedPaymentGatewayFee, 2);
                $existing['allocated_shipping_subsidy_cost'] = round((float) $existing['allocated_shipping_subsidy_cost'] + $allocatedShippingSubsidyCost, 2);
                $existing['allocated_packaging_cost'] = round((float) $existing['allocated_packaging_cost'] + $allocatedPackagingCost, 2);
                $existing['allocated_other_operational_cost'] = round((float) $existing['allocated_other_operational_cost'] + $allocatedOtherOperationalCost, 2);
                $existing['allocated_operational_cost_total'] = round((float) $existing['allocated_operational_cost_total'] + $allocatedOperationalCost, 2);

                if ($item->cost_basis_unit !== null) {
                    $existing['snapshot_items']->push($item);
                } else {
                    $existing['fallback_items']->push($item);
                }

                $grouped->put($key, $existing);
            });
        });

        return collect([
            'groups' => $grouped,
            'summary' => [
                'gross_merchandise_revenue' => round($grossMerchandiseRevenue, 2),
                'allocated_discount' => round($allocatedDiscountTotal, 2),
                'net_merchandise_revenue' => round($netMerchandiseRevenue, 2),
                'shipping_revenue_collected' => round($shippingRevenueCollected, 2),
                'customer_paid_total' => round($customerPaidTotal, 2),
                'payment_gateway_fee_total' => round($paymentGatewayFeeTotal, 2),
                'shipping_subsidy_cost_total' => round($shippingSubsidyCostTotal, 2),
                'packaging_cost_total' => round($packagingCostTotal, 2),
                'other_operational_cost_total' => round($otherOperationalCostTotal, 2),
                'operational_cost_total' => round($paymentGatewayFeeTotal + $shippingSubsidyCostTotal + $packagingCostTotal + $otherOperationalCostTotal, 2),
            ],
        ]);
    }

    private function buildRows(Collection $purchaseStats, Collection $salesStats, ?int $supplierId, string $search, string $type): Collection
    {
        return $purchaseStats
            ->map(function (array $row, string $key) use ($salesStats) {
                $sales = $salesStats->get($key, [
                    'sold_units' => 0,
                    'gross_merchandise_revenue' => 0,
                    'allocated_discount' => 0,
                    'net_merchandise_revenue' => 0,
                    'allocated_payment_gateway_fee' => 0,
                    'allocated_shipping_subsidy_cost' => 0,
                    'allocated_packaging_cost' => 0,
                    'allocated_other_operational_cost' => 0,
                    'allocated_operational_cost_total' => 0,
                    'snapshot_items' => collect(),
                    'fallback_items' => collect(),
                ]);

                /** @var Collection<int, OrderItem> $snapshotItems */
                $snapshotItems = $sales['snapshot_items'];
                /** @var Collection<int, OrderItem> $fallbackItems */
                $fallbackItems = $sales['fallback_items'];
                $soldUnits = (int) ($sales['sold_units'] ?? 0);
                $grossMerchandiseRevenue = round((float) ($sales['gross_merchandise_revenue'] ?? 0), 2);
                $allocatedDiscount = round((float) ($sales['allocated_discount'] ?? 0), 2);
                $netMerchandiseRevenue = round((float) ($sales['net_merchandise_revenue'] ?? 0), 2);
                $allocatedPaymentGatewayFee = round((float) ($sales['allocated_payment_gateway_fee'] ?? 0), 2);
                $allocatedShippingSubsidyCost = round((float) ($sales['allocated_shipping_subsidy_cost'] ?? 0), 2);
                $allocatedPackagingCost = round((float) ($sales['allocated_packaging_cost'] ?? 0), 2);
                $allocatedOtherOperationalCost = round((float) ($sales['allocated_other_operational_cost'] ?? 0), 2);
                $allocatedOperationalCostTotal = round((float) ($sales['allocated_operational_cost_total'] ?? 0), 2);
                $snapshottedUnits = (int) $snapshotItems->sum('quantity');
                $fallbackUnits = (int) $fallbackItems->sum('quantity');
                $snapshottedCogs = (float) $snapshotItems->sum(fn (OrderItem $item) => (float) ($item->cost_basis_total ?? 0));
                $fallbackCogs = $fallbackUnits * (float) ($row['avg_purchase_cost'] ?? 0);
                $estimatedCogs = round($snapshottedCogs + $fallbackCogs, 2);
                $estimatedGrossProfit = $netMerchandiseRevenue - $estimatedCogs;
                $estimatedNetProfit = $estimatedGrossProfit - $allocatedOperationalCostTotal;
                $marginPerUnit = (float) ($row['selling_price'] ?? 0) - (float) ($row['avg_purchase_cost'] ?? 0);
                $marginPercent = (float) ($row['selling_price'] ?? 0) > 0
                    ? round(($marginPerUnit / (float) $row['selling_price']) * 100, 2)
                    : 0;

                return [
                    ...$row,
                    'sold_units_paid' => $soldUnits,
                    'sold_units_snapshotted' => $snapshottedUnits,
                    'sold_units_fallback_estimated' => $fallbackUnits,
                    'gross_merchandise_revenue' => $grossMerchandiseRevenue,
                    'allocated_discount' => $allocatedDiscount,
                    'net_merchandise_revenue' => $netMerchandiseRevenue,
                    'allocated_payment_gateway_fee' => $allocatedPaymentGatewayFee,
                    'allocated_shipping_subsidy_cost' => $allocatedShippingSubsidyCost,
                    'allocated_packaging_cost' => $allocatedPackagingCost,
                    'allocated_other_operational_cost' => $allocatedOtherOperationalCost,
                    'allocated_operational_cost_total' => $allocatedOperationalCostTotal,
                    'paid_revenue' => $netMerchandiseRevenue,
                    'estimated_cogs_paid' => $estimatedCogs,
                    'estimated_gross_profit_paid' => round($estimatedGrossProfit, 2),
                    'estimated_net_profit_paid' => round($estimatedNetProfit, 2),
                    'margin_per_unit' => round($marginPerUnit, 2),
                    'margin_percent' => $marginPercent,
                    'inventory_cost_estimate' => round((int) $row['current_stock'] * (float) $row['avg_purchase_cost'], 2),
                    'inventory_retail_value' => round((int) $row['current_stock'] * (float) $row['selling_price'], 2),
                    'inventory_margin_potential' => round((int) $row['current_stock'] * $marginPerUnit, 2),
                ];
            })
            ->filter(fn (array $row) => $supplierId ? (int) ($row['supplier_id'] ?? 0) === $supplierId : true)
            ->filter(fn (array $row) => $type === 'product' ? $row['type'] === 'product' : true)
            ->filter(fn (array $row) => $type === 'variant' ? $row['type'] === 'variant' : true)
            ->filter(function (array $row) use ($search) {
                if ($search === '') {
                    return true;
                }

                $haystack = mb_strtolower(implode(' ', [
                    $row['label'] ?? '',
                    $row['sku'] ?? '',
                    $row['supplier_name'] ?? '',
                    $row['supplier_code'] ?? '',
                ]));

                return str_contains($haystack, mb_strtolower($search));
            })
            ->sortByDesc('estimated_net_profit_paid')
            ->values();
    }

    private function buildSummary(Collection $rows, array $salesSummary): array
    {
        $trackedCount = $rows->count();
        $withCostCount = $rows->filter(fn (array $row) => (float) ($row['avg_purchase_cost'] ?? 0) > 0)->count();
        $soldUnits = (int) $rows->sum('sold_units_paid');
        $revenue = round((float) ($salesSummary['net_merchandise_revenue'] ?? $rows->sum('paid_revenue')), 2);
        $estimatedCogs = round((float) $rows->sum('estimated_cogs_paid'), 2);
        $estimatedProfit = round($revenue - $estimatedCogs, 2);
        $operationalCostTotal = round((float) ($salesSummary['operational_cost_total'] ?? 0), 2);
        $estimatedNetProfit = round($estimatedProfit - $operationalCostTotal, 2);

        return [
            'tracked_items' => $trackedCount,
            'items_with_cost_basis' => $withCostCount,
            'items_without_cost_basis' => max(0, $trackedCount - $withCostCount),
            'sold_units_paid' => $soldUnits,
            'sold_units_snapshotted' => (int) $rows->sum('sold_units_snapshotted'),
            'sold_units_fallback_estimated' => (int) $rows->sum('sold_units_fallback_estimated'),
            'gross_merchandise_revenue' => round((float) ($salesSummary['gross_merchandise_revenue'] ?? 0), 2),
            'allocated_discount' => round((float) ($salesSummary['allocated_discount'] ?? 0), 2),
            'net_merchandise_revenue' => round((float) ($salesSummary['net_merchandise_revenue'] ?? 0), 2),
            'shipping_revenue_collected' => round((float) ($salesSummary['shipping_revenue_collected'] ?? 0), 2),
            'customer_paid_total' => round((float) ($salesSummary['customer_paid_total'] ?? 0), 2),
            'payment_gateway_fee_total' => round((float) ($salesSummary['payment_gateway_fee_total'] ?? 0), 2),
            'shipping_subsidy_cost_total' => round((float) ($salesSummary['shipping_subsidy_cost_total'] ?? 0), 2),
            'packaging_cost_total' => round((float) ($salesSummary['packaging_cost_total'] ?? 0), 2),
            'other_operational_cost_total' => round((float) ($salesSummary['other_operational_cost_total'] ?? 0), 2),
            'operational_cost_total' => $operationalCostTotal,
            'paid_revenue' => $revenue,
            'estimated_cogs_paid' => $estimatedCogs,
            'estimated_gross_profit_paid' => $estimatedProfit,
            'estimated_net_profit_paid' => $estimatedNetProfit,
            'inventory_cost_estimate' => round((float) $rows->sum('inventory_cost_estimate'), 2),
            'inventory_retail_value' => round((float) $rows->sum('inventory_retail_value'), 2),
            'inventory_margin_potential' => round((float) $rows->sum('inventory_margin_potential'), 2),
            'average_margin_percent' => $trackedCount > 0
                ? round((float) $rows->avg('margin_percent'), 2)
                : 0,
        ];
    }
}

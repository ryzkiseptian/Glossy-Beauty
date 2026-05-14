<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->decimal('cost_basis_unit', 12, 2)->nullable()->after('subtotal');
            $table->decimal('cost_basis_total', 12, 2)->nullable()->after('cost_basis_unit');
            $table->string('cost_basis_source', 50)->nullable()->after('cost_basis_total');
            $table->timestamp('cost_snapshotted_at')->nullable()->after('cost_basis_source');
            $table->index(['product_id', 'product_variant_id', 'cost_basis_unit'], 'order_items_cost_basis_lookup_idx');
        });

        DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->select([
                'order_items.id',
                'order_items.product_id',
                'order_items.product_variant_id',
                'order_items.quantity',
                'order_items.committed_at',
                'order_items.created_at',
                'orders.payment_status',
                'orders.updated_at as order_updated_at',
                'orders.created_at as order_created_at',
            ])
            ->where(function ($query) {
                $query
                    ->where('order_items.stock_status', 'committed')
                    ->orWhere('orders.payment_status', 'paid');
            })
            ->orderBy('order_items.id')
            ->chunk(100, function ($rows) {
                foreach ($rows as $row) {
                    $snapshotAt = $row->committed_at ?: $row->order_updated_at ?: $row->order_created_at ?: $row->created_at;

                    $costQuery = DB::table('purchase_order_items')
                        ->join('purchase_orders', 'purchase_orders.id', '=', 'purchase_order_items.purchase_order_id')
                        ->whereIn('purchase_orders.status', ['partially_received', 'received'])
                        ->whereNotNull('purchase_orders.received_at')
                        ->where('purchase_orders.received_at', '<=', $snapshotAt)
                        ->where('purchase_order_items.qty_received', '>', 0);

                    if ($row->product_variant_id) {
                        $costQuery->where('purchase_order_items.product_variant_id', $row->product_variant_id);
                    } else {
                        $costQuery
                            ->where('purchase_order_items.product_id', $row->product_id)
                            ->whereNull('purchase_order_items.product_variant_id');
                    }

                    $stats = $costQuery
                        ->selectRaw('SUM(qty_received) as received_units, SUM(qty_received * unit_cost) as total_cost')
                        ->first();

                    $receivedUnits = (int) ($stats->received_units ?? 0);

                    if ($receivedUnits <= 0) {
                        continue;
                    }

                    $unitCost = round(((float) ($stats->total_cost ?? 0)) / $receivedUnits, 2);

                    DB::table('order_items')
                        ->where('id', $row->id)
                        ->update([
                            'cost_basis_unit' => $unitCost,
                            'cost_basis_total' => round($unitCost * (int) $row->quantity, 2),
                            'cost_basis_source' => 'weighted_average_po',
                            'cost_snapshotted_at' => $snapshotAt,
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropIndex('order_items_cost_basis_lookup_idx');
            $table->dropColumn([
                'cost_basis_unit',
                'cost_basis_total',
                'cost_basis_source',
                'cost_snapshotted_at',
            ]);
        });
    }
};

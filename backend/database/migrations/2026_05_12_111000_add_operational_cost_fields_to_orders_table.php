<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('payment_gateway_fee', 12, 2)->default(0)->after('discount_amount');
            $table->decimal('shipping_subsidy_cost', 12, 2)->default(0)->after('payment_gateway_fee');
            $table->decimal('packaging_cost', 12, 2)->default(0)->after('shipping_subsidy_cost');
            $table->decimal('other_operational_cost', 12, 2)->default(0)->after('packaging_cost');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'payment_gateway_fee',
                'shipping_subsidy_cost',
                'packaging_cost',
                'other_operational_cost',
            ]);
        });
    }
};

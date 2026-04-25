<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_method')->nullable()->after('shipping_address');
            $table->string('shipping_method')->nullable()->after('payment_method');
            $table->string('shipping_service')->nullable()->after('shipping_method');
            $table->string('promo_code')->nullable()->after('shipping_service');
            $table->text('notes')->nullable()->after('promo_code');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'payment_method',
                'shipping_method',
                'shipping_service',
                'promo_code',
                'notes',
            ]);
        });
    }
};

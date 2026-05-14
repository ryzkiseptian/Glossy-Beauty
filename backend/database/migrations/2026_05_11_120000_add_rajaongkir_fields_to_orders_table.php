<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('shipping_province')->nullable()->after('shipping_address');
            $table->unsignedBigInteger('shipping_destination_id')->nullable()->after('shipping_postal_code');
            $table->string('shipping_destination_type', 50)->nullable()->after('shipping_destination_id');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'shipping_province',
                'shipping_destination_id',
                'shipping_destination_type',
            ]);
        });
    }
};

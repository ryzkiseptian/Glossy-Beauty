<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->foreignId('product_variant_id')->nullable()->after('product_id')->constrained('product_variants')->nullOnDelete();
            $table->unsignedInteger('reserved_quantity')->default(0)->after('quantity');
            $table->string('stock_status', 30)->default('reserved')->after('reserved_quantity');
            $table->timestamp('reserved_at')->nullable()->after('stock_status');
            $table->timestamp('committed_at')->nullable()->after('reserved_at');
            $table->timestamp('released_at')->nullable()->after('committed_at');
            $table->index(['product_variant_id', 'stock_status']);
        });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('product_variant_id');
            $table->dropColumn([
                'reserved_quantity',
                'stock_status',
                'reserved_at',
                'committed_at',
                'released_at',
            ]);
        });
    }
};

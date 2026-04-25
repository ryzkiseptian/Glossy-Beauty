<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->string('shade_name')->nullable()->after('product_id');
            $table->string('shade_code', 20)->nullable()->after('shade_name');
            $table->string('sku')->nullable()->after('price');
        });

        $variants = DB::table('product_variants')
            ->select('id', 'product_id', 'name', 'shade_name')
            ->orderBy('product_id')
            ->orderBy('id')
            ->get();

        foreach ($variants as $variant) {
            $shadeName = $variant->shade_name ?: $variant->name ?: 'Shade';
            $sku = sprintf(
                'GB-%s-%s',
                str_pad((string) $variant->product_id, 4, '0', STR_PAD_LEFT),
                str_pad((string) $variant->id, 4, '0', STR_PAD_LEFT)
            );

            DB::table('product_variants')
                ->where('id', $variant->id)
                ->update([
                    'shade_name' => $shadeName,
                    'sku' => Str::upper($sku),
                ]);
        }

        Schema::table('product_variants', function (Blueprint $table) {
            $table->unique('sku');
        });
    }

    public function down(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropUnique(['sku']);
            $table->dropColumn(['shade_name', 'shade_code', 'sku']);
        });
    }
};

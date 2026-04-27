<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->unsignedInteger('weight_grams')->nullable()->after('stock');
            $table->decimal('length_cm', 8, 2)->nullable()->after('weight_grams');
            $table->decimal('width_cm', 8, 2)->nullable()->after('length_cm');
            $table->decimal('height_cm', 8, 2)->nullable()->after('width_cm');
        });

        Schema::table('product_variants', function (Blueprint $table) {
            $table->unsignedInteger('weight_grams')->nullable()->after('stock');
            $table->decimal('length_cm', 8, 2)->nullable()->after('weight_grams');
            $table->decimal('width_cm', 8, 2)->nullable()->after('length_cm');
            $table->decimal('height_cm', 8, 2)->nullable()->after('width_cm');
        });

        $categories = DB::table('categories')
            ->pluck('slug', 'id');

        DB::table('products')
            ->select('id', 'category_id')
            ->orderBy('id')
            ->get()
            ->each(function (object $product) use ($categories) {
                $metrics = $this->defaultMetricsForCategory((string) ($categories[$product->category_id] ?? ''));

                DB::table('products')
                    ->where('id', $product->id)
                    ->update($metrics);
            });
    }

    public function down(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn(['weight_grams', 'length_cm', 'width_cm', 'height_cm']);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['weight_grams', 'length_cm', 'width_cm', 'height_cm']);
        });
    }

    private function defaultMetricsForCategory(string $categorySlug): array
    {
        return match ($categorySlug) {
            'cushion' => [
                'weight_grams' => 350,
                'length_cm' => 14,
                'width_cm' => 14,
                'height_cm' => 7,
            ],
            'foundation' => [
                'weight_grams' => 280,
                'length_cm' => 7,
                'width_cm' => 7,
                'height_cm' => 18,
            ],
            'mascara' => [
                'weight_grams' => 120,
                'length_cm' => 4,
                'width_cm' => 4,
                'height_cm' => 17,
            ],
            'lip' => [
                'weight_grams' => 90,
                'length_cm' => 4,
                'width_cm' => 4,
                'height_cm' => 14,
            ],
            'setting-spray' => [
                'weight_grams' => 180,
                'length_cm' => 6,
                'width_cm' => 6,
                'height_cm' => 18,
            ],
            default => [
                'weight_grams' => 250,
                'length_cm' => 12,
                'width_cm' => 12,
                'height_cm' => 8,
            ],
        };
    }
};

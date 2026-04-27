<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $timestamp = now()->toDateTimeString();

        Schema::create('shipping_rates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shipping_method_id')->constrained()->cascadeOnDelete();
            $table->foreignId('shipping_zone_id')->constrained()->cascadeOnDelete();
            $table->decimal('price', 10, 2)->default(0);
            $table->unsignedSmallInteger('etd_min_days')->nullable();
            $table->unsignedSmallInteger('etd_max_days')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['shipping_method_id', 'shipping_zone_id']);
        });

        DB::statement("
            INSERT INTO shipping_rates (
                shipping_method_id,
                shipping_zone_id,
                price,
                etd_min_days,
                etd_max_days,
                is_active,
                created_at,
                updated_at
            )
            SELECT
                sm.id,
                sz.id,
                seeded.price,
                seeded.etd_min_days,
                seeded.etd_max_days,
                1,
                '{$timestamp}',
                '{$timestamp}'
            FROM (
                SELECT 'JNE' AS method_code, 'REG' AS service_code, 'JABODETABEK' AS zone_code, 16000 AS price, 2 AS etd_min_days, 3 AS etd_max_days
                UNION ALL SELECT 'JNE', 'REG', 'JAWA', 18000, 3, 4
                UNION ALL SELECT 'JNE', 'REG', 'NATIONAL', 25000, 4, 6
                UNION ALL SELECT 'JNE', 'OKE', 'JABODETABEK', 12000, 4, 5
                UNION ALL SELECT 'JNE', 'OKE', 'JAWA', 14000, 5, 7
                UNION ALL SELECT 'JNE', 'OKE', 'NATIONAL', 21000, 6, 9
                UNION ALL SELECT 'JT', 'EZ', 'JABODETABEK', 18000, 2, 3
                UNION ALL SELECT 'JT', 'EZ', 'JAWA', 20000, 3, 4
                UNION ALL SELECT 'JT', 'EZ', 'NATIONAL', 27000, 4, 6
                UNION ALL SELECT 'SICEPAT', 'REG', 'JABODETABEK', 15000, 2, 3
                UNION ALL SELECT 'SICEPAT', 'REG', 'JAWA', 17000, 3, 4
                UNION ALL SELECT 'SICEPAT', 'REG', 'NATIONAL', 24000, 4, 6
            ) AS seeded
            INNER JOIN shipping_methods sm
                ON sm.code = seeded.method_code
               AND sm.service_code = seeded.service_code
            INNER JOIN shipping_zones sz
                ON sz.code = seeded.zone_code
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_rates');
    }
};

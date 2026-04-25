<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipping_zones', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->json('match_keywords')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        DB::table('shipping_zones')->insert([
            [
                'code' => 'JABODETABEK',
                'name' => 'Jabodetabek',
                'match_keywords' => json_encode(['jakarta', 'bogor', 'depok', 'tangerang', 'bekasi']),
                'is_active' => true,
                'sort_order' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'code' => 'JAWA',
                'name' => 'Pulau Jawa',
                'match_keywords' => json_encode(['bandung', 'cimahi', 'cirebon', 'semarang', 'solo', 'surabaya', 'malang', 'yogyakarta', 'jogja', 'kediri', 'sidoarjo']),
                'is_active' => true,
                'sort_order' => 2,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'code' => 'NATIONAL',
                'name' => 'Luar Jawa / Nasional',
                'match_keywords' => json_encode([]),
                'is_active' => true,
                'sort_order' => 99,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_zones');
    }
};

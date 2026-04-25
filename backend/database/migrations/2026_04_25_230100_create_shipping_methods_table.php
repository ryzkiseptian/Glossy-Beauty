<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipping_methods', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50);
            $table->string('name');
            $table->string('service_code', 50);
            $table->string('service_name');
            $table->string('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->unique(['code', 'service_code']);
        });

        DB::table('shipping_methods')->insert([
            [
                'code' => 'JNE',
                'name' => 'JNE',
                'service_code' => 'REG',
                'service_name' => 'Reguler',
                'description' => 'Pilihan standar yang paling familiar untuk pengiriman reguler.',
                'is_active' => true,
                'sort_order' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'code' => 'JNE',
                'name' => 'JNE',
                'service_code' => 'OKE',
                'service_name' => 'Oke',
                'description' => 'Pilihan hemat untuk pengiriman non-prioritas.',
                'is_active' => true,
                'sort_order' => 2,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'code' => 'JT',
                'name' => 'J&T',
                'service_code' => 'EZ',
                'service_name' => 'Express',
                'description' => 'Opsi cepat untuk area dengan coverage kuat.',
                'is_active' => true,
                'sort_order' => 3,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'code' => 'SICEPAT',
                'name' => 'SiCepat',
                'service_code' => 'REG',
                'service_name' => 'Reguler',
                'description' => 'Alternatif reguler dengan estimasi stabil.',
                'is_active' => true,
                'sort_order' => 4,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_methods');
    }
};

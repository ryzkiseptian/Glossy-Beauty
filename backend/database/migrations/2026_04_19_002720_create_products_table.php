<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
    $table->id();
    $table->string('name');
    $table->text('description')->nullable();
    $table->string('category')->nullable();
    $table->string('brand')->nullable();

    $table->integer('price');
    $table->integer('original_price')->nullable();
    $table->integer('discount')->default(0);

    $table->integer('stock')->default(0);
    $table->string('image_path')->nullable();

    $table->float('rating')->default(0);
    $table->integer('reviews_count')->default(0);

    $table->boolean('is_flash_sale')->default(false);

    $table->timestamps();
});
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};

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
        Schema::create('product_variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->cascadeOnUpdate()->cascadeOnDelete();
            $table->string('name');
            $table->string('slug');
            $table->string('image')->nullable();
            $table->decimal('price', 12, 2)->nullable();
            $table->unsignedInteger('stock')->nullable();
            $table->unsignedTinyInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['product_id', 'slug']);
        });

        if ($this->shouldSeedBootstrapVariants()) {
            $this->seedInitialShades();
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('product_variants');
    }

    private function seedInitialShades(): void
    {
        $now = now();

        $shadeMap = [
            'Be Glow Cushion' => [
                'Be Glow Creme Beige Cushion',
                'Be Glow Pink Sand Cushion',
                'Be Glow Rose Vanilla Cushion',
            ],
            'Makeover Cushion' => [
                'MakeOver Ebony',
                'MakeOver Marble',
                'MakeOver Natural Beige',
            ],
            'Pixy Cushion' => [
                'Pixy Light Ivory Cushion',
                'Pixy Medium Warm Cushion',
                'Pixy Neutral Vanilla Cushion',
            ],
            'Skintific Cushion' => [
                'SKINTIFIC 01 Perfect Stay Velvet Matte Cushion',
                'SKINTIFIC Cover All Perfect Cushion 01 Vanilla',
                'SKINTIFIC Cover Glow Perfect Cushion 03 Petal',
            ],
            'Timephoria Cushion' => [
                'Time Phoria Cacao',
                'Time Phoria Creme',
                'Time Phoria Fawn',
            ],
            'Dear Me Beauty Foundation' => [
                'Dear Me Beauty Golden Beige',
                'Dear Me Beauty Golden Porcelain',
                'Dear Me Beauty Golden Sand',
            ],
            'Loreal Foundation' => [
                'LOreal 420 Foundation',
                'LOreal 430 Foundation',
                'LOreal 488 Foundation',
            ],
            'Makeover Foundation' => [
                'MakeOver Ivory Foundation',
                'MakeOver Pink Beige Foundation',
            ],
            'Maybelline Foundation' => [
                'Maybelline Fit Me Classic Ivory',
                'Maybelline Fit Me Soft Tan',
                'Maybelline Fit Me Natural Beige',
            ],
            'Wardah Foundation' => [
                'Wardah Light Ivory Foundation',
                'Wardah Pink Fair Foundation',
                'Wardah Warm Ivory Foundation',
            ],
            'Emina Glossy Lip' => [
                'Emina Glossy Stain 03',
                'Emina Glossy Stain 07 French Vanilla',
                'Emina Glossy Stain 08 Pouring Tea',
            ],
            'Hanasui Lipcream' => [
                'Hanasui Lip Cream 03',
                'Hanasui Lip Cream 09',
                'Hanasui Lip Cream 016',
            ],
            'Makeover Lip' => [
                'MakeOver Power Stay Transferproof Matte Lip Cream P14 Peach',
                'MakeOver Power Stay Transferproof Matte Lip Cream B1010 Pleasure',
                'MakeOver Stay 04',
            ],
            'Maybelline Superstay Lip' => [
                'Maybelline Superstay Vinyl Ink 130 Rouge',
                'Maybelline Superstay Vinyl Ink 135 Fearless',
                'Maybelline Superstay Vinyl Ink 55 Royal',
            ],
            'Wardah Glasting Lip' => [
                'Wardah Glasting Caramel Coat',
                'Wardah Glasting Rosewood Radiance',
                'Wardah Glasting Ruby Sparks',
            ],
            'Emina Mascara' => [
                'EMINA Squeeze Me Up Mascara',
            ],
            'Loreal Mascara' => [
                'LOreal Mascara Panorama',
            ],
            'Wardah Mascara' => [
                'Wardah EyeXpert Aqualash Mascara',
            ],
            'Maybelline Mascara' => [
                'Maybelline Sensational Mascara Full Fan Effect Black Pink',
            ],
            'Somethinc Mascara' => [
                'Somethinc Hangover Voluminous Lash Smudgeproof Mascara',
            ],
            'Dazzle Me Setting Spray' => [
                'Dazzle ME Setting Spray',
            ],
            'Elf Setting Mist' => [
                'Elf Setting Mist',
            ],
            'Luxcrime Glow Spray' => [
                'Luxcrime Glow Getter Dewy Setting Spray',
            ],
            'Maybelline Lasting Spray' => [
                'Maybelline Lasting Fix Makeup Setting Spray',
            ],
            'Makeover Setting Spray' => [
                'MakeOver Powerstay Fix & Matte Make Up Setting Spray',
            ],
        ];

        $products = DB::table('products')->select('id', 'name', 'price', 'stock')->get()->keyBy('name');
        $rows = [];

        foreach ($shadeMap as $productName => $shades) {
            $product = $products->get($productName);

            if (! $product) {
                continue;
            }

            foreach (array_slice($shades, 0, 3) as $index => $shadeName) {
                $rows[] = [
                    'product_id' => $product->id,
                    'name' => $shadeName,
                    'slug' => Str::slug($shadeName),
                    'image' => null,
                    'price' => $product->price,
                    'stock' => $product->stock,
                    'sort_order' => $index + 1,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        if ($rows !== []) {
            DB::table('product_variants')->insert($rows);
        }
    }

    private function shouldSeedBootstrapVariants(): bool
    {
        return app()->environment(['local', 'testing']);
    }
};

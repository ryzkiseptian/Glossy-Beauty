<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (! $this->shouldSeedBootstrapCatalog()) {
            return;
        }

        $now = now();

        $categories = [
            'Cushion',
            'Foundation',
            'Mascara',
            'Lip',
            'Setting Spray',
        ];

        $brands = [
            'Be Glow',
            'Makeover',
            'Pixy',
            'Skintific',
            'Timephoria',
            'Dear Me Beauty',
            'Loreal',
            'Maybelline',
            'Wardah',
            'Emina',
            'Somethinc',
            'Hanasui',
            'Dazzle Me',
            'Elf',
            'Luxcrime',
        ];

        $products = [
            ['name' => 'Be Glow Cushion', 'category' => 'Cushion', 'brand' => 'Be Glow'],
            ['name' => 'Makeover Cushion', 'category' => 'Cushion', 'brand' => 'Makeover'],
            ['name' => 'Pixy Cushion', 'category' => 'Cushion', 'brand' => 'Pixy'],
            ['name' => 'Skintific Cushion', 'category' => 'Cushion', 'brand' => 'Skintific'],
            ['name' => 'Timephoria Cushion', 'category' => 'Cushion', 'brand' => 'Timephoria'],
            ['name' => 'Dear Me Beauty Foundation', 'category' => 'Foundation', 'brand' => 'Dear Me Beauty'],
            ['name' => 'Loreal Foundation', 'category' => 'Foundation', 'brand' => 'Loreal'],
            ['name' => 'Makeover Foundation', 'category' => 'Foundation', 'brand' => 'Makeover'],
            ['name' => 'Maybelline Foundation', 'category' => 'Foundation', 'brand' => 'Maybelline'],
            ['name' => 'Wardah Foundation', 'category' => 'Foundation', 'brand' => 'Wardah'],
            ['name' => 'Emina Mascara', 'category' => 'Mascara', 'brand' => 'Emina'],
            ['name' => 'Loreal Mascara', 'category' => 'Mascara', 'brand' => 'Loreal'],
            ['name' => 'Wardah Mascara', 'category' => 'Mascara', 'brand' => 'Wardah'],
            ['name' => 'Maybelline Mascara', 'category' => 'Mascara', 'brand' => 'Maybelline'],
            ['name' => 'Somethinc Mascara', 'category' => 'Mascara', 'brand' => 'Somethinc'],
            ['name' => 'Emina Glossy Lip', 'category' => 'Lip', 'brand' => 'Emina'],
            ['name' => 'Hanasui Lipcream', 'category' => 'Lip', 'brand' => 'Hanasui'],
            ['name' => 'Makeover Lip', 'category' => 'Lip', 'brand' => 'Makeover'],
            ['name' => 'Maybelline Superstay Lip', 'category' => 'Lip', 'brand' => 'Maybelline'],
            ['name' => 'Wardah Glasting Lip', 'category' => 'Lip', 'brand' => 'Wardah'],
            ['name' => 'Dazzle Me Setting Spray', 'category' => 'Setting Spray', 'brand' => 'Dazzle Me'],
            ['name' => 'Elf Setting Mist', 'category' => 'Setting Spray', 'brand' => 'Elf'],
            ['name' => 'Luxcrime Glow Spray', 'category' => 'Setting Spray', 'brand' => 'Luxcrime'],
            ['name' => 'Maybelline Lasting Spray', 'category' => 'Setting Spray', 'brand' => 'Maybelline'],
            ['name' => 'Makeover Setting Spray', 'category' => 'Setting Spray', 'brand' => 'Makeover'],
        ];

        DB::table('categories')->insert(array_map(
            fn ($name) => [
                'name' => $name,
                'slug' => Str::slug($name),
                'description' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            $categories
        ));

        DB::table('brands')->insert(array_map(
            fn ($name) => [
                'name' => $name,
                'slug' => Str::slug($name),
                'description' => null,
                'logo' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            $brands
        ));

        $categoryMap = DB::table('categories')->pluck('id', 'slug')->all();
        $brandMap = DB::table('brands')->pluck('id', 'slug')->all();
        $catalogRows = [];

        foreach ($products as $index => $product) {
            $catalogRows[] = [
                'name' => $product['name'],
                'slug' => Str::slug($product['name']),
                'description' => 'Produk kosmetik berkualitas',
                'price' => 50000 + (($index * 13791) % 150001),
                'stock' => 10 + (($index * 17) % 91),
                'image' => null,
                'is_active' => true,
                'category_id' => $categoryMap[Str::slug($product['category'])],
                'brand_id' => $brandMap[Str::slug($product['brand'])],
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        DB::table('products')->insert($catalogRows);
    }

    public function down(): void
    {
        DB::table('products')->truncate();
        DB::table('brands')->truncate();
        DB::table('categories')->truncate();
    }

    private function shouldSeedBootstrapCatalog(): bool
    {
        return app()->environment(['local', 'testing']);
    }
};

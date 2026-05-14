<?php

namespace App\Http\Controllers;

use App\Models\Brand;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BrandController extends Controller
{
    private function serializeBrand(Brand $brand): array
    {
        return [
            'id' => $brand->id,
            'name' => $brand->name,
            'slug' => $brand->slug,
            'description' => $brand->description,
            'logo' => $brand->logo,
            'products_count' => (int) ($brand->products_count ?? 0),
            'created_at' => $brand->created_at,
            'updated_at' => $brand->updated_at,
            'created_by_name' => $brand->creator?->name,
            'updated_by_name' => $brand->updater?->name,
        ];
    }

    public function index()
    {
        $brands = Brand::query()
            ->withCount('products')
            ->orderBy('name')
            ->get()
            ->map(fn (Brand $brand) => [
                'id' => $brand->id,
                'name' => $brand->name,
                'slug' => $brand->slug,
                'logo' => $brand->logo,
                'products_count' => (int) $brand->products_count,
            ]);

        return response()->json([
            'data' => $brands,
        ]);
    }

    public function adminIndex(Request $request)
    {
        $query = Brand::query()
            ->withCount('products')
            ->with(['creator:id,name', 'updater:id,name']);

        $search = trim((string) ($request->input('search') ?: $request->input('q') ?: ''));

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('slug', 'like', '%' . $search . '%')
                    ->orWhere('description', 'like', '%' . $search . '%');
            });
        }

        $perPage = max(1, min((int) $request->input('per_page', 10), 25));

        return response()->json(
            $query
                ->orderBy('name')
                ->paginate($perPage)
                ->through(fn (Brand $brand) => $this->serializeBrand($brand))
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('brands', 'name')],
            'slug' => ['nullable', 'string', 'max:140', Rule::unique('brands', 'slug')],
            'description' => ['nullable', 'string', 'max:1000'],
            'logo' => ['nullable', 'string', 'max:255'],
        ]);

        $brand = Brand::query()->create([
            'name' => trim($data['name']),
            'slug' => Str::slug(($data['slug'] ?? null) ?: $data['name']),
            'description' => isset($data['description']) ? trim((string) $data['description']) : null,
            'logo' => isset($data['logo']) ? trim((string) $data['logo']) : null,
            'created_by_user_id' => $request->user()?->id,
            'updated_by_user_id' => $request->user()?->id,
        ]);

        $brand->loadCount('products')->load(['creator:id,name', 'updater:id,name']);

        return response()->json([
            'data' => $this->serializeBrand($brand),
        ], 201);
    }

    public function update(Request $request, Brand $brand)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('brands', 'name')->ignore($brand->id)],
            'slug' => ['nullable', 'string', 'max:140', Rule::unique('brands', 'slug')->ignore($brand->id)],
            'description' => ['nullable', 'string', 'max:1000'],
            'logo' => ['nullable', 'string', 'max:255'],
        ]);

        $brand->update([
            'name' => trim($data['name']),
            'slug' => Str::slug(($data['slug'] ?? null) ?: $data['name']),
            'description' => isset($data['description']) ? trim((string) $data['description']) : null,
            'logo' => isset($data['logo']) ? trim((string) $data['logo']) : null,
            'updated_by_user_id' => $request->user()?->id,
        ]);

        $brand->loadCount('products')->load(['creator:id,name', 'updater:id,name']);

        return response()->json([
            'data' => $this->serializeBrand($brand),
        ]);
    }

    public function destroy(Brand $brand)
    {
        if ($brand->products()->exists()) {
            throw ValidationException::withMessages([
                'brand' => 'Brand masih dipakai oleh produk aktif.',
            ]);
        }

        $brand->delete();

        return response()->json([
            'message' => 'Brand berhasil dihapus.',
        ]);
    }
}

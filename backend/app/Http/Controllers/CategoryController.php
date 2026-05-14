<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    private function serializeCategory(Category $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'slug' => $category->slug,
            'description' => $category->description,
            'products_count' => (int) ($category->products_count ?? 0),
            'created_at' => $category->created_at,
            'updated_at' => $category->updated_at,
            'created_by_name' => $category->creator?->name,
            'updated_by_name' => $category->updater?->name,
        ];
    }

    public function index()
    {
        $categories = Category::query()
            ->withCount('products')
            ->orderBy('name')
            ->get()
            ->map(fn (Category $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'products_count' => (int) $category->products_count,
            ]);

        return response()->json([
            'data' => $categories,
        ]);
    }

    public function adminIndex(Request $request)
    {
        $query = Category::query()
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
                ->through(fn (Category $category) => $this->serializeCategory($category))
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('categories', 'name')],
            'slug' => ['nullable', 'string', 'max:140', Rule::unique('categories', 'slug')],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $category = Category::query()->create([
            'name' => trim($data['name']),
            'slug' => Str::slug(($data['slug'] ?? null) ?: $data['name']),
            'description' => isset($data['description']) ? trim((string) $data['description']) : null,
            'created_by_user_id' => $request->user()?->id,
            'updated_by_user_id' => $request->user()?->id,
        ]);

        $category->loadCount('products')->load(['creator:id,name', 'updater:id,name']);

        return response()->json([
            'data' => $this->serializeCategory($category),
        ], 201);
    }

    public function update(Request $request, Category $category)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('categories', 'name')->ignore($category->id)],
            'slug' => ['nullable', 'string', 'max:140', Rule::unique('categories', 'slug')->ignore($category->id)],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $category->update([
            'name' => trim($data['name']),
            'slug' => Str::slug(($data['slug'] ?? null) ?: $data['name']),
            'description' => isset($data['description']) ? trim((string) $data['description']) : null,
            'updated_by_user_id' => $request->user()?->id,
        ]);

        $category->loadCount('products')->load(['creator:id,name', 'updater:id,name']);

        return response()->json([
            'data' => $this->serializeCategory($category),
        ]);
    }

    public function destroy(Category $category)
    {
        if ($category->products()->exists()) {
            throw ValidationException::withMessages([
                'category' => 'Kategori masih dipakai oleh produk aktif.',
            ]);
        }

        $category->delete();

        return response()->json([
            'message' => 'Kategori berhasil dihapus.',
        ]);
    }
}

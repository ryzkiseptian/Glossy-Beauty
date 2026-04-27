<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    public function dashboard()
    {
        return response()->json([
            'stats' => [
                'users' => User::count(),
                'admins' => User::where('role', 'admin')->count(),
                'products' => Product::where('is_active', true)->count(),
                'orders' => Order::count(),
            ],
            'recent_users' => User::latest()->take(5)->get(['id', 'name', 'email', 'role', 'created_at']),
            'recent_orders' => Order::latest()->take(5)->get(['id', 'order_number', 'customer_name', 'status', 'payment_status', 'total', 'created_at']),
        ]);
    }

    public function users(Request $request)
    {
        $query = User::query()
            ->select(['id', 'name', 'email', 'role', 'created_at'])
            ->latest();

        if ($request->filled('role')) {
            $query->where('role', $request->string('role')->value());
        }

        $search = $request->string('search')->value() ?: $request->string('q')->value();

        if ($search !== '') {
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('email', 'like', '%' . $search . '%');
            });
        }

        return response()->json($query->paginate($request->integer('per_page', 10)));
    }

    public function storeUser(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'role' => ['required', Rule::in(['admin', 'user'])],
            'password' => 'required|string|min:8|max:255',
        ]);

        $user = User::query()->create([
            'name' => trim($data['name']),
            'email' => mb_strtolower(trim($data['email'])),
            'role' => $data['role'],
            'password' => Hash::make($data['password']),
            'email_verified_at' => now(),
        ])->fresh();

        return response()->json([
            'message' => 'User berhasil dibuat.',
            'data' => $user->only(['id', 'name', 'email', 'role', 'created_at']),
        ], 201);
    }

    public function updateUser(Request $request, User $user)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::in(['admin', 'user'])],
            'password' => 'nullable|string|min:8|max:255',
        ]);

        $this->guardProtectedAdminChanges($request->user(), $user, $data['role']);

        $payload = [
            'name' => trim($data['name']),
            'email' => mb_strtolower(trim($data['email'])),
            'role' => $data['role'],
        ];

        if (! blank($data['password'] ?? null)) {
            $payload['password'] = Hash::make($data['password']);
        }

        $user->update($payload);

        return response()->json([
            'message' => 'User berhasil diperbarui.',
            'data' => $user->fresh()->only(['id', 'name', 'email', 'role', 'created_at']),
        ]);
    }

    public function destroyUser(Request $request, User $user)
    {
        $this->guardProtectedAdminDeletion($request->user(), $user);

        $user->delete();

        return response()->json([
            'message' => 'User berhasil dihapus.',
        ]);
    }

    private function guardProtectedAdminChanges(User $actor, User $target, string $nextRole): void
    {
        if ($actor->id === $target->id && $target->isAdmin() && $nextRole !== 'admin') {
            throw ValidationException::withMessages([
                'role' => 'Admin tidak boleh menurunkan role akunnya sendiri.',
            ]);
        }

        if ($target->isAdmin() && $nextRole !== 'admin' && User::query()->where('role', 'admin')->count() <= 1) {
            throw ValidationException::withMessages([
                'role' => 'Sistem harus memiliki minimal satu admin aktif.',
            ]);
        }
    }

    private function guardProtectedAdminDeletion(User $actor, User $target): void
    {
        if ($actor->id === $target->id) {
            throw ValidationException::withMessages([
                'user' => 'Admin tidak boleh menghapus akunnya sendiri.',
            ]);
        }

        if ($target->isAdmin() && User::query()->where('role', 'admin')->count() <= 1) {
            throw ValidationException::withMessages([
                'user' => 'Admin terakhir tidak boleh dihapus.',
            ]);
        }
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function dashboard()
    {
        return response()->json([
            'stats' => [
                'users' => User::count(),
                'admins' => User::where('role', 'admin')->count(),
                'products' => Product::count(),
                'orders' => Order::count(),
            ],
            'recent_users' => User::latest()->take(5)->get(['id', 'name', 'email', 'role', 'created_at']),
            'recent_orders' => Order::latest()->take(5)->get(['id', 'order_number', 'customer_name', 'status', 'payment_status', 'total', 'created_at']),
        ]);
    }

    public function users(Request $request)
    {
        return response()->json(
            User::query()
                ->select(['id', 'name', 'email', 'role', 'created_at'])
                ->latest()
                ->paginate($request->integer('per_page', 10))
        );
    }
}

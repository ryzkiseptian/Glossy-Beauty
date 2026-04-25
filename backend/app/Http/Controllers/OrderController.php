<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Order;
use App\Models\ShippingRate;
use App\Services\Payments\PaymentPreparationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderController extends Controller
{
    private const ORDER_RELATIONS = ['items.product:id,name,image', 'latestPayment'];

    public function __construct(
        private readonly PaymentPreparationService $paymentPreparationService
    ) {
    }

    // GET /api/orders
    public function index()
    {
        return response()->json(
            Order::with(self::ORDER_RELATIONS)
                ->latest()
                ->get()
        );
    }

    // GET /api/orders/{id|order_number}
    public function show($order)
    {
        return response()->json(
            $this->findOrder($order)
        );
    }

    // POST /api/orders
    public function store(Request $request)
    {
        $data = $request->validate([
            'customer_name' => 'required|string|max:255',
            'customer_email' => 'required|email|max:255',
            'customer_phone' => 'nullable|string|max:50',
            'shipping_address' => 'required|string',
            'payment_method' => 'nullable|string|max:100',
            'shipping_method' => 'nullable|string|max:100',
            'shipping_service' => 'nullable|string|max:100',
            'shipping_rate_id' => 'nullable|integer|exists:shipping_rates,id',
            'promo_code' => 'nullable|string|max:100',
            'notes' => 'nullable|string',
            'shipping_cost' => 'nullable|numeric|min:0',
            'discount_amount' => 'nullable|numeric|min:0',
            'status' => 'nullable|string|max:50',
            'payment_status' => 'nullable|string|max:50',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:products,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.shade_name' => 'nullable|string|max:100',
        ]);

        $itemInputs = collect($data['items']);
        $products = Product::query()
            ->whereIn('id', $itemInputs->pluck('product_id')->all())
            ->get()
            ->keyBy('id');

        $shippingRate = null;
        if (! empty($data['shipping_rate_id'])) {
            $shippingRate = ShippingRate::query()
                ->with('method')
                ->findOrFail($data['shipping_rate_id']);
        }

        $discountAmount = (float) ($data['discount_amount'] ?? 0);

        $order = DB::transaction(function () use ($data, $itemInputs, $products, $shippingRate, $discountAmount) {
            $items = $itemInputs->map(function (array $item) use ($products) {
                $product = $products->get($item['product_id']);

                if (! $product) {
                    abort(422, 'Salah satu produk pada pesanan tidak ditemukan.');
                }

                $quantity = (int) $item['quantity'];
                $price = (float) $product->price;

                return [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'shade_name' => $item['shade_name'] ?? null,
                    'price' => $price,
                    'quantity' => $quantity,
                    'subtotal' => $price * $quantity,
                ];
            });

            $subtotal = (float) $items->sum('subtotal');
            $shippingCost = $this->resolveShippingCost($shippingRate, $subtotal, (float) ($data['shipping_cost'] ?? 0));
            $total = max(0, $subtotal + $shippingCost - $discountAmount);

            $order = Order::create([
                'order_number' => $this->generateOrderNumber(),
                'customer_name' => $data['customer_name'],
                'customer_email' => $data['customer_email'],
                'customer_phone' => $data['customer_phone'] ?? null,
                'shipping_address' => $data['shipping_address'],
                'payment_method' => $data['payment_method'] ?? null,
                'shipping_method' => $shippingRate?->method?->code ?? ($data['shipping_method'] ?? null),
                'shipping_service' => $shippingRate?->method?->service_code ?? ($data['shipping_service'] ?? null),
                'promo_code' => $data['promo_code'] ?? null,
                'notes' => $data['notes'] ?? null,
                'subtotal' => $subtotal,
                'shipping_cost' => $shippingCost,
                'discount_amount' => $discountAmount,
                'total' => $total,
                'status' => $data['status'] ?? 'pending',
                'payment_status' => $data['payment_status'] ?? 'unpaid',
            ]);

            $order->items()->createMany($items->all());
            $this->paymentPreparationService->initialize($order);

            return $order->load(self::ORDER_RELATIONS);
        });

        return response()->json([
            'message' => 'Order berhasil dibuat',
            'data' => $order,
        ], 201);
    }

    // PATCH /api/orders/{id|order_number}/status
    public function updateStatus(Request $request, $order)
    {
        $data = $request->validate([
            'status' => 'nullable|string|max:50',
            'payment_status' => 'nullable|string|max:50',
        ]);

        $orderModel = $this->findOrder($order);

        if (array_key_exists('status', $data) && $data['status']) {
            $orderModel->status = $data['status'];
        }

        if (array_key_exists('payment_status', $data) && $data['payment_status']) {
            $orderModel->payment_status = $data['payment_status'];
        }

        $orderModel->save();

        return response()->json([
            'data' => $orderModel->fresh(self::ORDER_RELATIONS),
        ]);
    }

    private function findOrder(string $identifier): Order
    {
        return Order::with(self::ORDER_RELATIONS)
            ->where('order_number', $identifier)
            ->when(is_numeric($identifier), function ($query) use ($identifier) {
                $query->orWhere('id', (int) $identifier);
            })
            ->firstOrFail();
    }

    private function generateOrderNumber(): string
    {
        do {
            $orderNumber = 'ORD-' . strtoupper(Str::random(8));
        } while (Order::where('order_number', $orderNumber)->exists());

        return $orderNumber;
    }

    private function resolveShippingCost(?ShippingRate $shippingRate, float $subtotal, float $fallbackCost): float
    {
        if (! $shippingRate) {
            return $fallbackCost;
        }

        if ($subtotal >= 99000 && $shippingRate->method?->service_code === 'REG') {
            return 0;
        }

        return (float) $shippingRate->price;
    }
}

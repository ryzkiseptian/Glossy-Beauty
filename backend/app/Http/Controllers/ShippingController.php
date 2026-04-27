<?php

namespace App\Http\Controllers;

use App\Services\Shipping\InternalShippingService;
use Illuminate\Http\Request;

class ShippingController extends Controller
{
    public function __construct(
        private readonly InternalShippingService $shippingService
    ) {
    }

    public function quote(Request $request)
    {
        $data = $request->validate([
            'city' => 'required|string|max:255',
            'district' => 'required|string|max:255',
            'subdistrict' => 'required|string|max:255',
            'postal_code' => 'nullable|string|max:20',
            'subtotal' => 'nullable|numeric|min:0',
            'items' => 'nullable|array|min:1',
            'items.*.product_id' => 'required_with:items|integer|exists:products,id',
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.quantity' => 'required_with:items|integer|min:1',
        ]);

        return response()->json(
            $this->shippingService->quote(
                [
                    'city' => $data['city'],
                    'district' => $data['district'],
                    'subdistrict' => $data['subdistrict'],
                    'postal_code' => $data['postal_code'] ?? null,
                ],
                (float) ($data['subtotal'] ?? 0),
                $data['items'] ?? []
            )
        );
    }
}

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
            'subtotal' => 'nullable|numeric|min:0',
        ]);

        return response()->json(
            $this->shippingService->quote(
                $data['city'],
                (float) ($data['subtotal'] ?? 0)
            )
        );
    }
}

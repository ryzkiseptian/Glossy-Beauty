<?php

namespace App\Http\Controllers;

use App\Services\CartValidationService;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function __construct(
        private readonly CartValidationService $cartValidationService,
    ) {
    }

    public function validateItems(Request $request)
    {
        $data = $request->validate([
            'items' => 'required|array',
            'items.*.product_id' => 'required|integer',
            'items.*.variant_id' => 'nullable|integer',
            'items.*.quantity' => 'required|integer|min:1',
        ]);

        $result = $this->cartValidationService->validate($data['items']);

        return response()->json([
            'message' => 'Cart validated successfully.',
            'data' => $result,
        ]);
    }
}

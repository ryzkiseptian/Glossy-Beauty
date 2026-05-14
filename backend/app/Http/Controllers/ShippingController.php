<?php

namespace App\Http\Controllers;

use App\Services\Shipping\RajaOngkirService;
use Illuminate\Http\Request;

class ShippingController extends Controller
{
    public function __construct(
        private readonly RajaOngkirService $shippingService
    ) {
    }

    public function provinces()
    {
        return response()->json([
            'data' => $this->shippingService->provinces(),
        ]);
    }

    public function cities(int $provinceId)
    {
        return response()->json([
            'data' => $this->shippingService->cities($provinceId),
        ]);
    }

    public function districts(int $cityId)
    {
        return response()->json([
            'data' => $this->shippingService->districts($cityId),
        ]);
    }

    public function subdistricts(int $districtId)
    {
        return response()->json([
            'data' => $this->shippingService->subdistricts($districtId),
        ]);
    }

    public function quote(Request $request)
    {
        $data = $request->validate([
            'province_id' => 'required|integer|min:1',
            'province' => 'required|string|max:255',
            'city_id' => 'required|integer|min:1',
            'city' => 'required|string|max:255',
            'district_id' => 'required|integer|min:1',
            'district' => 'required|string|max:255',
            'subdistrict_id' => 'required|integer|min:1',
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
                    'province_id' => (int) $data['province_id'],
                    'province' => $data['province'],
                    'city_id' => (int) $data['city_id'],
                    'city' => $data['city'],
                    'district_id' => (int) $data['district_id'],
                    'district' => $data['district'],
                    'subdistrict_id' => (int) $data['subdistrict_id'],
                    'subdistrict' => $data['subdistrict'],
                    'postal_code' => $data['postal_code'] ?? null,
                ],
                (float) ($data['subtotal'] ?? 0),
                $data['items'] ?? []
            )
        );
    }
}

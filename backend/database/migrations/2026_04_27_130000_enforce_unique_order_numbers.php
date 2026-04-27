<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        $existing = [];

        DB::table('orders')
            ->select(['id', 'order_number'])
            ->orderBy('id')
            ->get()
            ->each(function (object $order) use (&$existing) {
                $current = trim((string) ($order->order_number ?? ''));

                if ($current === '' || isset($existing[$current])) {
                    $current = $this->generateOrderNumber($order->id, $existing);

                    DB::table('orders')
                        ->where('id', $order->id)
                        ->update(['order_number' => $current]);
                }

                $existing[$current] = true;
            });

        Schema::table('orders', function (Blueprint $table) {
            $table->unique('order_number');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['order_number']);
        });
    }

    private function generateOrderNumber(int $orderId, array $existing): string
    {
        do {
            $candidate = sprintf('ORD-%d-%s', $orderId, Str::upper(Str::random(6)));
        } while (
            isset($existing[$candidate])
            || DB::table('orders')->where('order_number', $candidate)->exists()
        );

        return $candidate;
    }
};

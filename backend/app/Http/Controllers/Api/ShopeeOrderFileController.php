<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ShopeeOrderFileController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = DB::connection('n8n')
            ->table('shopee_order_file')
            ->orderByDesc('created_at');

        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($qb) use ($s) {
                $qb->where('shop_name', 'ilike', "%{$s}%")
                   ->orWhere('shop_id', 'ilike', "%{$s}%");
            });
        }

        if ($request->filled('shop_name')) {
            $q->where('shop_name', $request->shop_name);
        }

        // ไฟล์เป็นช่วงวันที่ (range_from–range_to) → แสดงไฟล์ที่ช่วงวันที่ "ทับซ้อน" กับช่วงที่เลือก
        if ($start = $this->dateParam($request, 'start_date')) {
            $q->where('range_to', '>=', $start);
        }
        if ($end = $this->dateParam($request, 'end_date')) {
            $q->where('range_from', '<=', $end);
        }

        $perPage = max(1, min(200, $request->integer('per_page', 20)));

        return response()->json($q->paginate($perPage));
    }

    /** Y-m-d ที่ถูกต้องเท่านั้น (กัน Postgres cast error จากค่าวันที่ผิดรูปแบบ) */
    private function dateParam(Request $request, string $key): ?string
    {
        $v = (string) $request->query($key, '');
        if (! preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) || ! checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
            return null;
        }

        return $v;
    }
}

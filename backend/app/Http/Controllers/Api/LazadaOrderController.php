<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * รายงานคำสั่งซื้อ Lazada — lazada_orders (one row per order item) + lazada_order_files,
 * written by the n8n workflow "Lazada Export Orders (Cookies)".
 * raw_data is never returned: it holds buyer names, phones and addresses.
 */
class LazadaOrderController extends Controller
{
    private const ORDER_COLUMNS = [
        'o.id', 'o.file_id', 'o.short_code', 'o.shop_name', 'o.seller_id',
        'o.order_item_id', 'o.order_number', 'o.order_type', 'o.delivery_type', 'o.guarantee',
        'o.seller_sku', 'o.lazada_sku', 'o.item_name', 'o.variation', 'o.status',
        'o.create_time', 'o.update_time', 'o.rts_sla', 'o.tts_sla', 'o.delivered_date', 'o.promised_shipping_time',
        'o.pay_method', 'o.paid_price', 'o.unit_price', 'o.seller_discount_total', 'o.platform_discount_total',
        'o.shipping_fee', 'o.wallet_credit', 'o.bundle_discount', 'o.refund_amount',
        'o.shipping_provider', 'o.shipping_provider_type', 'o.shipment_type_name', 'o.tracking_code',
        'o.shipping_provider_fm', 'o.tracking_code_fm',
        'o.shipping_city', 'o.shipping_post_code', 'o.shipping_region', 'o.shipping_country',
        'o.invoice_required', 'o.invoice_number', 'o.premium', 'o.semi_managed', 'o.fulfillment_required',
        'o.bundle_id', 'o.buyer_failed_delivery_reason', 'o.seller_note', 'o.synced_at',
    ];

    private function db()
    {
        return DB::connection('n8n');
    }

    /** Y-m-d value of a query param, or null when missing / not a real date (avoids a 500 from the ::date cast). */
    private function dateParam(Request $request, string $key): ?string
    {
        $v = $request->string($key)->trim()->toString();
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) && checkdate((int) substr($v, 5, 2), (int) substr($v, 8, 2), (int) substr($v, 0, 4)) ? $v : null;
    }

    private function perPage(Request $request, int $default, int $max): int
    {
        return max(1, min($request->integer('per_page', $default), $max));
    }

    private function orderQuery(Request $request)
    {
        $q = $this->db()->table('lazada_orders as o')
            ->leftJoin('lazada_order_files as f', 'f.id', '=', 'o.file_id');

        if ($request->filled('search')) {
            $s = '%' . addcslashes($request->string('search')->trim()->toString(), '%_\\') . '%';
            $q->where(function ($qb) use ($s) {
                $qb->where('o.order_number', 'ilike', $s)
                   ->orWhere('o.order_item_id', 'ilike', $s)
                   ->orWhere('o.seller_sku', 'ilike', $s)
                   ->orWhere('o.lazada_sku', 'ilike', $s)
                   ->orWhere('o.item_name', 'ilike', $s)
                   ->orWhere('o.tracking_code', 'ilike', $s)
                   ->orWhere('o.invoice_number', 'ilike', $s);
            });
        }

        if ($request->filled('short_code')) {
            $q->where('o.short_code', $request->string('short_code')->toString());
        }
        if ($request->filled('status')) {
            $q->where('o.status', $request->string('status')->toString());
        }
        if ($request->filled('pay_method')) {
            $q->where('o.pay_method', $request->string('pay_method')->toString());
        }
        if ($request->filled('file_id')) {
            $q->where('o.file_id', $request->integer('file_id'));
        }
        // create_time is timestamptz — compare in Bangkok time so a date means a Thai calendar day
        if ($from = $this->dateParam($request, 'start_date')) {
            $q->whereRaw("(o.create_time AT TIME ZONE 'Asia/Bangkok')::date >= ?::date", [$from]);
        }
        if ($to = $this->dateParam($request, 'end_date')) {
            $q->whereRaw("(o.create_time AT TIME ZONE 'Asia/Bangkok')::date <= ?::date", [$to]);
        }

        return $q;
    }

    public function index(Request $request): JsonResponse
    {
        $q = $this->orderQuery($request);

        $summary = $q->clone()->selectRaw('
            COUNT(*)                              AS line_count,
            COUNT(DISTINCT o.order_number)        AS order_count,
            COALESCE(SUM(o.unit_price), 0)        AS unit_price,
            COALESCE(SUM(o.paid_price), 0)        AS paid_price,
            COALESCE(SUM(o.shipping_fee), 0)      AS shipping_fee,
            COALESCE(SUM(o.seller_discount_total), 0)   AS seller_discount,
            COALESCE(SUM(o.platform_discount_total), 0) AS platform_discount,
            COALESCE(SUM(o.refund_amount), 0)     AS refund_amount
        ')->first();

        $page = $q->select(array_merge(self::ORDER_COLUMNS, [
                'f.file_name', 'f.s3_url as file_url', 'f.start_date as file_start_date', 'f.end_date as file_end_date',
            ]))
            ->orderByDesc('o.create_time')
            ->orderBy('o.order_number')
            ->orderBy('o.order_item_id')
            ->paginate($this->perPage($request, 50, 500));

        $response = $page->toArray();
        $response['summary'] = $summary;

        return response()->json($response);
    }

    /** Dropdown values that actually occur in the data. */
    public function options(): JsonResponse
    {
        return response()->json([
            'shops' => $this->db()->table('lazada_orders')
                ->selectRaw('short_code, MAX(shop_name) AS shop_name')
                ->whereNotNull('short_code')
                ->groupBy('short_code')
                ->orderByRaw('MAX(shop_name)')
                ->get(),
            'statuses' => $this->db()->table('lazada_orders')->whereNotNull('status')->distinct()->orderBy('status')->pluck('status'),
            'pay_methods' => $this->db()->table('lazada_orders')->whereNotNull('pay_method')->distinct()->orderBy('pay_method')->pluck('pay_method'),
        ]);
    }

    public function files(Request $request): JsonResponse
    {
        $q = $this->db()->table('lazada_order_files as f')
            ->select('f.*')
            ->selectSub(
                $this->db()->table('lazada_orders as o')->selectRaw('COUNT(*)')->whereColumn('o.file_id', 'f.id'),
                'stored_line_count'
            )
            ->orderByDesc('f.created_at');

        if ($request->filled('search')) {
            $s = '%' . addcslashes($request->string('search')->trim()->toString(), '%_\\') . '%';
            $q->where(function ($qb) use ($s) {
                $qb->where('f.file_name', 'ilike', $s)
                   ->orWhere('f.shop_name', 'ilike', $s)
                   ->orWhere('f.short_code', 'ilike', $s);
            });
        }
        if ($request->filled('short_code')) {
            $q->where('f.short_code', $request->string('short_code')->toString());
        }
        if ($request->filled('status')) {
            $q->where('f.status', $request->string('status')->toString());
        }

        return response()->json($q->paginate($this->perPage($request, 20, 200)));
    }
}

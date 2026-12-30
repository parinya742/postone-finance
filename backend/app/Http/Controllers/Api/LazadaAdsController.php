<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * รายการ Ads Lazada — lazada_ads_transactions (ad wallet: charges, top-ups, vouchers) + lazada_ads_files,
 * written by the n8n workflow "Lazada Ads Transactions (Cookies)". amount < 0 = charge, amount > 0 = top-up / voucher received.
 * raw_data is not returned (duplicates the columns); detail is returned without topUpEmail.
 */
class LazadaAdsController extends Controller
{
    private const TX_COLUMNS = [
        't.id', 't.file_id', 't.short_code', 't.shop_name', 't.seller_id', 't.member_id', 't.transaction_id',
        't.deal_time', 't.wallet_type', 't.segmentation', 't.category', 't.sub_category', 't.sub_category_id',
        't.capital_flow', 't.capital_channel', 't.amount', 't.currency', 't.status', 't.action',
        't.voucher_name', 't.voucher_id', 't.synced_at',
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

    private function like(Request $request, string $key): string
    {
        return '%' . addcslashes($request->string($key)->trim()->toString(), '%_\\') . '%';
    }

    private function txQuery(Request $request)
    {
        $q = $this->db()->table('lazada_ads_transactions as t')
            ->leftJoin('lazada_ads_files as f', 'f.id', '=', 't.file_id');

        if ($request->filled('search')) {
            $s = $this->like($request, 'search');
            $q->where(function ($qb) use ($s) {
                $qb->where('t.transaction_id', 'ilike', $s)
                   ->orWhere('t.sub_category', 'ilike', $s)
                   ->orWhere('t.category', 'ilike', $s)
                   ->orWhere('t.voucher_name', 'ilike', $s)
                   ->orWhere('t.voucher_id', 'ilike', $s);
            });
        }
        foreach (['short_code', 'segmentation', 'sub_category', 'wallet_type'] as $col) {
            if ($request->filled($col)) {
                $q->where("t.{$col}", $request->string($col)->toString());
            }
        }
        if ($request->filled('file_id')) {
            $q->where('t.file_id', $request->integer('file_id'));
        }
        // deal_time is timestamptz — compare in Bangkok time so a date means a Thai calendar day
        if ($from = $this->dateParam($request, 'start_date')) {
            $q->whereRaw("(t.deal_time AT TIME ZONE 'Asia/Bangkok')::date >= ?::date", [$from]);
        }
        if ($to = $this->dateParam($request, 'end_date')) {
            $q->whereRaw("(t.deal_time AT TIME ZONE 'Asia/Bangkok')::date <= ?::date", [$to]);
        }

        return $q;
    }

    public function index(Request $request): JsonResponse
    {
        $q = $this->txQuery($request);

        $summary = $q->clone()->selectRaw('
            COUNT(*)                                                  AS tx_count,
            COALESCE(SUM(t.amount) FILTER (WHERE t.amount < 0), 0)    AS charged,
            COALESCE(SUM(t.amount) FILTER (WHERE t.amount > 0), 0)    AS received,
            COALESCE(SUM(t.amount), 0)                                AS net
        ')->first();

        // charges by ad product and by wallet the money came from
        $bySubCategory = $q->clone()->where('t.amount', '<', 0)
            ->selectRaw('t.sub_category AS name, COUNT(*) AS tx_count, SUM(t.amount) AS amount')
            ->groupBy('t.sub_category')->orderByRaw('SUM(t.amount)')->get();
        $byWallet = $q->clone()->where('t.amount', '<', 0)
            ->selectRaw('t.wallet_type AS name, COUNT(*) AS tx_count, SUM(t.amount) AS amount')
            ->groupBy('t.wallet_type')->orderByRaw('SUM(t.amount)')->get();

        $page = $q->select(array_merge(self::TX_COLUMNS, [
                // jsonb "-" throws on a scalar, so only strip the email from objects
                DB::raw("CASE WHEN jsonb_typeof(t.detail) = 'object' THEN t.detail - 'topUpEmail' END AS detail"),
                'f.file_name', 'f.s3_url as file_url',
            ]))
            ->orderByDesc('t.deal_time')
            ->orderByDesc('t.id')
            ->paginate($this->perPage($request, 50, 500));

        $response = $page->toArray();
        $response['data'] = array_map(function ($row) {
            $row->detail = $row->detail !== null ? json_decode($row->detail, true) : null;
            return $row;
        }, $response['data']);
        $response['summary'] = $summary;
        $response['by_sub_category'] = $bySubCategory;
        $response['by_wallet'] = $byWallet;

        return response()->json($response);
    }

    /** Dropdown values that actually occur in the data (shops also from files, so shops with only empty files show). */
    public function options(): JsonResponse
    {
        $distinct = fn (string $col) => $this->db()->table('lazada_ads_transactions')
            ->whereNotNull($col)->distinct()->orderBy($col)->pluck($col);

        return response()->json([
            'shops' => $this->db()->query()->fromSub(
                    $this->db()->table('lazada_ads_files')->select('short_code', 'shop_name')
                        ->union($this->db()->table('lazada_ads_transactions')->select('short_code', 'shop_name')),
                    'x'
                )
                ->selectRaw('short_code, MAX(shop_name) AS shop_name')
                ->whereNotNull('short_code')
                ->groupBy('short_code')
                ->orderByRaw('MAX(shop_name)')
                ->get(),
            'segmentations' => $distinct('segmentation'),
            'sub_categories' => $distinct('sub_category'),
            'wallet_types' => $distinct('wallet_type'),
        ]);
    }

    public function files(Request $request): JsonResponse
    {
        $q = $this->db()->table('lazada_ads_files as f')
            ->select('f.*')
            ->selectSub(
                $this->db()->table('lazada_ads_transactions as t')->selectRaw('COUNT(*)')->whereColumn('t.file_id', 'f.id'),
                'stored_row_count'
            )
            ->selectSub(
                $this->db()->table('lazada_ads_transactions as t')->selectRaw('COALESCE(SUM(t.amount) FILTER (WHERE t.amount < 0), 0)')->whereColumn('t.file_id', 'f.id'),
                'charged'
            )
            ->orderByDesc('f.created_at')
            ->orderByDesc('f.id');

        if ($request->filled('search')) {
            $s = $this->like($request, 'search');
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

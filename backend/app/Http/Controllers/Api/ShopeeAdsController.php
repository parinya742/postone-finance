<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Services\PdfExtractor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ShopeeAdsController extends Controller
{
    private function fileQuery()
    {
        return DB::connection('n8n')
            ->table('shopee_ads_billing_file as sab')
            ->leftJoin('shopee_transaction_tokens as stt', 'stt.shop_id', '=', 'sab.shop_id')
            ->select('sab.*', 'stt.shop_name');
    }

    public function index(Request $request): JsonResponse
    {
        $q = $this->fileQuery()
            ->orderByDesc('sab.range_to')
            ->orderByDesc('sab.created_at');

        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($qb) use ($s) {
                $qb->where('sab.file_name', 'ilike', "%{$s}%")
                   ->orWhere('stt.shop_name', 'ilike', "%{$s}%")
                   ->orWhere('sab.shop_id', 'ilike', "%{$s}%");
            });
        }

        if ($request->filled('shop_name')) {
            $q->where('stt.shop_name', $request->shop_name);
        }

        // ไฟล์บิลเป็นช่วงสัปดาห์ (range_from–range_to) → แสดงไฟล์ที่ช่วงวันที่ "ทับซ้อน" กับช่วงที่เลือก
        // (เดิมบังคับให้ไฟล์อยู่ในช่วงทั้งก้อน ทำให้เลือกวันกลางสัปดาห์แล้วไม่พบไฟล์)
        if ($start = $this->dateParam($request, 'start_date')) {
            $q->where('sab.range_to', '>=', $start);
        }

        if ($end = $this->dateParam($request, 'end_date')) {
            $q->where('sab.range_from', '<=', $end);
        }

        $perPage = max(1, min(200, $request->integer('per_page', 20)));

        return response()->json($q->paginate($perPage));
    }

    /**
     * GET /shopee/ads-files/{fileId}/download — ไฟล์ CSV ต้นฉบับจาก S3 พร้อม UTF-8 BOM
     * ไฟล์จาก Shopee เป็น UTF-8 ไม่มี BOM → Excel เปิดเป็น ANSI แล้วภาษาไทยเพี้ยน จึงเติม BOM ก่อนส่งให้ดาวน์โหลด
     */
    public function download(int $fileId)
    {
        $file = DB::connection('n8n')->table('shopee_ads_billing_file')
            ->where('id', $fileId)
            ->first(['id', 'file_name', 's3_bucket', 's3_key']);

        if (! $file || ! $file->s3_key) {
            return response()->json(['message' => 'ไม่พบไฟล์'], 404);
        }

        try {
            $content = PdfExtractor::disk($file->s3_bucket)->get($file->s3_key);
        } catch (\Throwable $e) {
            $content = null;
        }
        if ($content === null) {
            return response()->json(['message' => 'ดาวน์โหลดไฟล์จาก S3 ไม่สำเร็จ'], 502);
        }

        $bom = "\xEF\xBB\xBF";
        if (! str_starts_with($content, $bom)) {
            $content = $bom . $content;
        }

        $name = $file->file_name ?: basename($file->s3_key);

        AuditLog::record('download', 'shopee_ads_billing_file', $file->id, $name, ['s3_key' => $file->s3_key]);

        return response($content, 200, [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="' . addcslashes($name, '"\\') . '"',
        ]);
    }

    public function transactions(Request $request, int $fileId): JsonResponse
    {
        $q = DB::connection('n8n')
            ->table('shopee_ads_transaction')
            ->where('file_id', $fileId)
            ->orderBy('id');

        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($qb) use ($s) {
                $qb->where('txn_type', 'ilike', "%{$s}%")
                   ->orWhere('remark', 'ilike', "%{$s}%");
            });
        }

        return response()->json($q->get());
    }

    // รายการ "เอกสาร" — ธุรกรรมโฆษณาทั้งหมดของทุกไฟล์บิล รวมกันเป็นลิสต์เดียว พร้อมบริบทไฟล์/ร้านค้า
    // ใช้สำหรับหน้า all-documents ที่ค้นหา/กรองช่วงวันที่/Export ได้โดยไม่ต้องไล่เปิดทีละไฟล์
    public function allTransactions(Request $request): JsonResponse
    {
        $q = DB::connection('n8n')
            ->table('shopee_ads_transaction as sat')
            ->leftJoin('shopee_ads_billing_file as sab', 'sab.id', '=', 'sat.file_id')
            ->leftJoin('shopee_transaction_tokens as stt', 'stt.shop_id', '=', 'sat.shop_id')
            ->select(
                'sat.*',
                'sab.file_name',
                'sab.range_from as file_range_from',
                'sab.range_to as file_range_to',
                'stt.shop_name'
            )
            ->orderByDesc('sat.txn_date')
            ->orderByDesc('sat.id');

        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function ($qb) use ($s) {
                $qb->where('sat.txn_type', 'ilike', "%{$s}%")
                   ->orWhere('sat.remark', 'ilike', "%{$s}%")
                   ->orWhere('stt.shop_name', 'ilike', "%{$s}%")
                   ->orWhere('sat.shop_id', 'ilike', "%{$s}%");
            });
        }

        if ($request->filled('shop_name')) {
            $q->where('stt.shop_name', $request->shop_name);
        }

        if ($start = $this->dateParam($request, 'start_date')) {
            $q->where('sat.txn_date', '>=', $start);
        }

        if ($end = $this->dateParam($request, 'end_date')) {
            $q->where('sat.txn_date', '<=', $end);
        }

        $perPage = max(1, min(50000, $request->integer('per_page', 50)));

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

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\LineGroupFile;
use App\Models\ThailandPostAcceptance;
use App\Services\DepositDateOverride;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LineGroupFileController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // Rows of the file in รายการพัสดุไฟล์บริการ: count + current deposit-date range (shown in the "แก้วันที่รับฝาก" dialog)
        $rows = fn (string $agg) => ThailandPostAcceptance::selectRaw($agg)->whereColumn('parent_file_id', 'line_group_files.id');

        $query = LineGroupFile::select('line_group_files.*')
            ->withCount('extractedFiles')
            ->addSelect([
                'parcel_count'       => $rows('COUNT(*)'),
                'service_fee_total'  => $rows('COALESCE(SUM(service_fee), 0)::float'),
                'deposit_date_min'   => $rows('MIN(LEFT(deposit_datetime, 10))'),
                'deposit_date_max'   => $rows('MAX(LEFT(deposit_datetime, 10))'),
            ]);

        // ?id= — one file, linked from รายการพัสดุไฟล์บริการ (thailand_post_acceptance.parent_file_id)
        if ($request->filled('id')) {
            $query->where('id', $request->integer('id'));
        }

        if ($request->filled('search')) {
            $query->where(function ($q) use ($request) {
                $q->where('original_file_name', 'ilike', "%{$request->search}%")
                  ->orWhere('group_id', 'ilike', "%{$request->search}%")
                  ->orWhere('message_id', 'ilike', "%{$request->search}%");
            });
        }

        if ($request->filled('extension')) {
            $query->where('file_extension', $request->extension);
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->is_active, FILTER_VALIDATE_BOOLEAN));
        }

        $items = $query->orderByDesc('created_at')->paginate($request->integer('per_page', 20));

        return response()->json($items);
    }

    public function toggleActive(int $id): JsonResponse
    {
        $file = LineGroupFile::findOrFail($id);
        $before = $file->is_active;

        DB::connection('n8n')->transaction(function () use ($file, $id, $before) {
            $file->is_active = !$before;
            $file->save();

            AuditLog::record(
                $file->is_active ? 'activate' : 'deactivate',
                'line_group_files',
                $id,
                $file->original_file_name ?? $file->message_id,
                ['group_id' => $file->group_id, 'is_active' => ['before' => $before, 'after' => $file->is_active]]
            );
        });

        return response()->json(['id' => $file->id, 'is_active' => $file->is_active]);
    }

    /**
     * PUT /line-files/{id}/deposit-date — แก้วันที่รับฝากของทั้งไฟล์ + หมายเหตุ.
     * Saved on the file header and applied to its rows (date part only; each row keeps its time).
     * Re-extract / re-import applies it again (ThaipostImportController → DepositDateOverride).
     */
    public function updateDepositDate(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'deposit_date' => ['required', 'date_format:Y-m-d'],
            'note'         => ['nullable', 'string', 'max:500'],
        ]);

        $file = LineGroupFile::findOrFail($id);

        $updated = DB::connection('n8n')->transaction(function () use ($file, $data, $request) {
            $before = $this->depositState($file);

            $file->deposit_date            = $data['deposit_date'];
            $file->deposit_date_note       = filled($data['note'] ?? null) ? trim($data['note']) : null;
            $file->deposit_date_updated_by = $request->user()?->name;
            $file->deposit_date_updated_at = now();
            $file->save();

            $n = DepositDateOverride::apply($file->refresh());
            $this->logDepositChange('update_deposit_date', $file, $before, $n, $file->deposit_date_note);

            return $n;
        });

        return response()->json(['id' => $file->id, 'rows_updated' => $updated]);
    }

    /**
     * DELETE /line-files/{id}/deposit-date — คืนค่าวันที่เดิมจากไฟล์ (rollback every edit of this file).
     * Rows get deposit_datetime_original back; the file header's override is cleared so re-extract keeps the file's date.
     */
    public function resetDepositDate(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:500']]);
        $file = LineGroupFile::findOrFail($id);

        if (! $file->deposit_date) {
            return response()->json(['message' => 'ไฟล์นี้ยังไม่เคยแก้วันที่รับฝาก'], 422);
        }

        $restored = DB::connection('n8n')->transaction(function () use ($file, $data) {
            $before = $this->depositState($file);

            $n = DepositDateOverride::reset($file);
            $file->deposit_date            = null;
            $file->deposit_date_note       = null;
            $file->deposit_date_updated_by = request()->user()?->name;
            $file->deposit_date_updated_at = now();
            $file->save();

            $note = filled($data['note'] ?? null) ? trim($data['note']) : null;
            $this->logDepositChange('reset_deposit_date', $file, $before, $n, $note);

            return $n;
        });

        return response()->json(['id' => $file->id, 'rows_restored' => $restored]);
    }

    /**
     * GET /line-files/deposit-date-history — ประวัติการแก้วันที่รับฝาก (all files, or ?file_id=).
     * Read from audit_logs (update_deposit_date / reset_deposit_date).
     */
    public function depositDateHistory(Request $request): JsonResponse
    {
        $q = AuditLog::query()
            ->where('target_type', 'line_group_files')
            ->whereIn('action', ['update_deposit_date', 'reset_deposit_date'])
            ->orderByDesc('id');

        if ($request->filled('file_id')) {
            $q->where('target_id', $request->integer('file_id'));
        }
        if ($request->filled('search')) {
            $like = '%' . addcslashes(trim((string) $request->search), '%_\\') . '%';
            $q->where(fn ($w) => $w->where('target_name', 'ilike', $like)->orWhere('user_name', 'ilike', $like));
        }

        return response()->json($q->paginate(max(1, min($request->integer('per_page', 20), 100)), [
            'id', 'user_name', 'action', 'target_id', 'target_name', 'payload', 'created_at',
        ]));
    }

    /** File header + rows before a change. */
    private function depositState(LineGroupFile $file): array
    {
        return [
            'deposit_date' => $file->deposit_date?->format('Y-m-d'),
            'note'         => $file->deposit_date_note,
            'rows'         => DepositDateOverride::rowsSummary($file),
        ];
    }

    /** One audit_logs row per change: before/after state, rows touched, note. */
    private function logDepositChange(string $action, LineGroupFile $file, array $before, int $rows, ?string $note): void
    {
        AuditLog::record($action, 'line_group_files', $file->id, $file->original_file_name ?? $file->message_id ?? "file #{$file->id}", [
            'before'        => $before,
            'after'         => [
                'deposit_date' => $file->deposit_date?->format('Y-m-d'),
                'note'         => $file->deposit_date_note,
                'rows'         => DepositDateOverride::rowsSummary($file),
            ],
            'rows_affected' => $rows,
            'note'          => $note,
        ]);
    }
}

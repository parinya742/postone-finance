<?php

namespace App\Services;

use App\Models\LineGroupFile;
use Illuminate\Support\Facades\DB;

/**
 * แก้วันที่รับฝากของทั้งไฟล์บริการ (line_group_files.deposit_date) → ทุกแถวใน thailand_post_acceptance ของไฟล์นั้น.
 *
 * - Only the date part changes; each row keeps its own time of day ("2026-11-14T14:10:05" → "2026-11-20T14:10:05").
 * - The value read from the file is kept once in deposit_datetime_original (COALESCE), so updating again
 *   always starts from the original time, and the original can be traced.
 * - Called after an edit and after every (re-)import of the file, because import writes the file's date back.
 */
class DepositDateOverride
{
    /** @return int rows updated */
    public static function apply(LineGroupFile $file): int
    {
        if (! $file->deposit_date) {
            return 0;
        }

        $date = $file->deposit_date->format('Y-m-d');

        return DB::connection('n8n')->update(
            "UPDATE thailand_post_acceptance
                SET deposit_datetime_original = COALESCE(deposit_datetime_original, deposit_datetime),
                    deposit_datetime = ?::text || CASE
                        WHEN COALESCE(deposit_datetime_original, deposit_datetime) ~ '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}'
                        THEN substring(COALESCE(deposit_datetime_original, deposit_datetime) FROM 11)
                        ELSE 'T00:00:00'
                    END
              WHERE parent_file_id = ?",
            [$date, $file->id]
        );
    }

    /** คืนค่าวันที่เดิมจากไฟล์: rows go back to deposit_datetime_original. @return int rows restored */
    public static function reset(LineGroupFile $file): int
    {
        return DB::connection('n8n')->update(
            'UPDATE thailand_post_acceptance
                SET deposit_datetime = deposit_datetime_original, deposit_datetime_original = NULL
              WHERE parent_file_id = ? AND deposit_datetime_original IS NOT NULL',
            [$file->id]
        );
    }

    /** Current state of the file's rows, stored in the audit log before/after each change. */
    public static function rowsSummary(LineGroupFile $file): array
    {
        $r = DB::connection('n8n')->table('thailand_post_acceptance')
            ->where('parent_file_id', $file->id)
            ->selectRaw('COUNT(*) AS parcels, MIN(LEFT(deposit_datetime, 10)) AS date_min, MAX(LEFT(deposit_datetime, 10)) AS date_max, COALESCE(SUM(service_fee), 0)::float AS service_fee_total')
            ->first();

        return [
            'parcels'           => (int) $r->parcels,
            'date_min'          => $r->date_min,
            'date_max'          => $r->date_max,
            'service_fee_total' => round((float) $r->service_fee_total, 2),
        ];
    }
}

'use client'

import api from '@/lib/api'
import { DepositDateHistoryEntry, LineGroupFile, PaginatedResponse } from '@/lib/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Link from 'next/link'
import { CalendarClock, History, RotateCcw, X } from 'lucide-react'
import { ACTION_LABEL, fmtBaht, fmtDateTime, fmtDay, fmtDayRange } from './depositDate'

// Pages that show deposit dates of these rows — refreshed after any change
const AFFECTED_QUERIES = ['line-files', 'thaipost', 'shipment-acceptance', 'line-so', 'line-so-replication', 'deposit-date-history']

type ApiError = { response?: { data?: { message?: string } } }

/**
 * แก้วันที่รับฝากของทั้งไฟล์บริการ + หมายเหตุ.
 * Also: คืนค่าวันที่เดิมจากไฟล์ (rollback), and the file's recent history with "ใช้วันที่นี้" to go back to an earlier edit.
 */
export default function DepositDateModal({ file, onClose }: { file: LineGroupFile; onClose: () => void }) {
  const qc = useQueryClient()
  const [date, setDate] = useState(file.deposit_date ?? file.deposit_date_min ?? '')
  const [note, setNote] = useState(file.deposit_date_note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const { data: history } = useQuery<PaginatedResponse<DepositDateHistoryEntry>>({
    queryKey: ['deposit-date-history', { file_id: file.id, per_page: 5 }],
    queryFn: () => api.get('/line-files/deposit-date-history', { params: { file_id: file.id, per_page: 5 } }).then((r) => r.data),
  })

  const done = () => {
    for (const key of AFFECTED_QUERIES) qc.invalidateQueries({ queryKey: [key] })
    onClose()
  }
  const fail = (e: ApiError) => setError(e.response?.data?.message ?? 'บันทึกไม่สำเร็จ')

  const save = useMutation({
    mutationFn: () => api.put(`/line-files/${file.id}/deposit-date`, { deposit_date: date, note: note.trim() || null }),
    onSuccess: done,
    onError: fail,
  })
  const reset = useMutation({
    mutationFn: () => api.delete(`/line-files/${file.id}/deposit-date`, { data: { note: note.trim() || null } }),
    onSuccess: done,
    onError: fail,
  })
  const busy = save.isPending || reset.isPending

  // Go back to an earlier edit: fill the form, the user reviews and saves (the save is logged like any edit)
  const pickEntry = (h: DepositDateHistoryEntry) => {
    const d = h.payload?.after?.deposit_date
    if (!d) return
    setDate(d)
    setNote(`ย้อนกลับไปใช้วันที่ ${fmtDay(d)} (ประวัติ #${h.id})`)
    setConfirmReset(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-800 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-blue-600" />
            แก้วันที่รับฝาก
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4 text-sm overflow-y-auto">
          {/* File summary */}
          <div className="bg-slate-50 rounded-lg px-3.5 py-3 space-y-2">
            <p className="font-medium text-slate-800 truncate" title={file.original_file_name ?? ''}>
              {file.original_file_name ?? `ไฟล์ #${file.id}`}
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <p className="text-slate-400">รายการพัสดุ</p>
                <p className="font-semibold text-slate-700 tabular-nums">{(file.parcel_count ?? 0).toLocaleString('th-TH')}</p>
              </div>
              <div>
                <p className="text-slate-400">ค่าบริการรวม</p>
                <p className="font-semibold text-slate-700 tabular-nums">{fmtBaht(file.service_fee_total)}</p>
              </div>
              <div>
                <p className="text-slate-400">วันที่รับฝากปัจจุบัน</p>
                <p className={`font-semibold ${file.deposit_date ? 'text-amber-700' : 'text-slate-700'}`}>
                  {fmtDayRange(file.deposit_date_min, file.deposit_date_max)}
                </p>
              </div>
            </div>
            {file.deposit_date && (
              <p className="text-[11px] text-amber-700">
                แก้ไขแล้วโดย {file.deposit_date_updated_by ?? '—'} · {fmtDateTime(file.deposit_date_updated_at)}
              </p>
            )}
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-600">วันที่รับฝากใหม่</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-[11px] text-slate-400">เปลี่ยนเฉพาะวันที่ของทุกรายการในไฟล์นี้ เวลาของแต่ละรายการคงเดิม</span>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600">หมายเหตุ</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="เหตุผลที่แก้วันที่ เช่น ไปรษณีย์ลงวันที่ผิด"
              className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </label>

          {/* Recent history of this file */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-600 flex items-center gap-1">
                <History className="w-3.5 h-3.5" /> ประวัติ
              </span>
              {(history?.total ?? 0) > 0 && (
                <Link href={`/admin/line-files/deposit-date-history?file_id=${file.id}`} className="text-xs text-blue-600 hover:underline">
                  ดูทั้งหมด ({history?.total})
                </Link>
              )}
            </div>
            {!history ? (
              <p className="text-xs text-slate-400">กำลังโหลด...</p>
            ) : history.data.length === 0 ? (
              <p className="text-xs text-slate-400 italic">ยังไม่เคยแก้วันที่รับฝาก</p>
            ) : (
              <ul className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {history.data.map((h) => (
                  <li key={h.id} className="px-3 py-2 text-xs flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-700">
                        <span className={h.action === 'reset_deposit_date' ? 'text-slate-500' : 'text-amber-700'}>{ACTION_LABEL[h.action]}</span>{' '}
                        {fmtDayRange(h.payload?.before?.rows?.date_min, h.payload?.before?.rows?.date_max)} →{' '}
                        <span className="font-medium">{fmtDayRange(h.payload?.after?.rows?.date_min, h.payload?.after?.rows?.date_max)}</span>
                      </p>
                      <p className="text-slate-400 truncate" title={h.payload?.note ?? ''}>
                        {h.user_name} · {fmtDateTime(h.created_at)}{h.payload?.note ? ` · ${h.payload.note}` : ''}
                      </p>
                    </div>
                    {h.action === 'update_deposit_date' && h.payload?.after?.deposit_date && h.payload.after?.deposit_date !== file.deposit_date && (
                      <button onClick={() => pickEntry(h)} className="shrink-0 text-blue-600 hover:underline">
                        ใช้วันที่นี้
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex items-center gap-2 px-5 py-3 border-t border-slate-200">
          {file.deposit_date && (
            confirmReset ? (
              <span className="flex items-center gap-2 text-xs">
                <span className="text-slate-600">คืนค่าวันที่เดิมจากไฟล์?</span>
                <button
                  onClick={() => { setError(null); reset.mutate() }}
                  disabled={busy}
                  className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg font-medium"
                >
                  {reset.isPending ? 'กำลังคืนค่า...' : 'ยืนยัน'}
                </button>
                <button onClick={() => setConfirmReset(false)} className="text-slate-500 hover:underline">ไม่</button>
              </span>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                disabled={busy}
                title="ทุกรายการกลับไปใช้วันที่ตามไฟล์ต้นฉบับ"
                className="flex items-center gap-1.5 px-3 py-2 border border-amber-300 text-amber-700 hover:bg-amber-50 rounded-lg text-sm"
              >
                <RotateCcw className="w-4 h-4" />
                คืนค่าวันที่เดิม
              </button>
            )
          )}
          <div className="ml-auto flex gap-2">
            <button onClick={onClose} className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50">
              ยกเลิก
            </button>
            <button
              onClick={() => { setError(null); save.mutate() }}
              disabled={!date || busy}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
            >
              {save.isPending ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

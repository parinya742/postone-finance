'use client'

import api from '@/lib/api'
import { DepositDateHistoryEntry, PaginatedResponse } from '@/lib/types'
import { useAuth } from '@/context/AuthContext'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { ArrowLeft, History, Lock, Search, X } from 'lucide-react'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'
import { ACTION_LABEL, fmtBaht, fmtDateTime, fmtDayRange } from '@/components/line-files/depositDate'

type Row = DepositDateHistoryEntry
type Cell = ICellRendererParams<Row>

const columnDefs: ColDef<Row>[] = [
  { field: 'created_at', headerName: 'เวลา', width: 140, valueFormatter: (p) => fmtDateTime(p.value), cellClass: 'text-xs text-slate-500' },
  { field: 'user_name', headerName: 'ผู้แก้', width: 140, cellClass: 'text-xs text-slate-700' },
  {
    field: 'action', headerName: 'การทำงาน', width: 110,
    cellRenderer: ({ value }: Cell) => (
      <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${value === 'reset_deposit_date' ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-700'}`}>
        {ACTION_LABEL[value as Row['action']] ?? value}
      </span>
    ),
  },
  {
    field: 'target_name', headerName: 'ไฟล์', flex: 1, minWidth: 220, tooltipField: 'target_name',
    cellRenderer: ({ data }: Cell) => !data ? null : (
      <Link href={`/admin/line-files?file_id=${data.target_id}`} className="text-blue-600 hover:underline text-xs">
        <span className="font-mono text-slate-400 mr-1.5">#{data.target_id}</span>
        {data.target_name}
      </Link>
    ),
  },
  {
    colId: 'before', headerName: 'วันที่รับฝาก (ก่อน)', width: 150, cellClass: 'text-xs text-slate-500',
    valueGetter: (p) => fmtDayRange(p.data?.payload?.before?.rows?.date_min, p.data?.payload?.before?.rows?.date_max),
  },
  {
    colId: 'after', headerName: 'วันที่รับฝาก (หลัง)', width: 150, cellClass: 'text-xs font-medium text-slate-800',
    valueGetter: (p) => fmtDayRange(p.data?.payload?.after?.rows?.date_min, p.data?.payload?.after?.rows?.date_max),
  },
  {
    colId: 'rows', headerName: 'รายการ', width: 90, type: 'rightAligned', cellClass: 'text-xs tabular-nums',
    valueGetter: (p) => p.data?.payload?.rows_affected ?? null,
    valueFormatter: (p) => (p.value == null ? '—' : Number(p.value).toLocaleString('th-TH')),
  },
  {
    colId: 'fee', headerName: 'ค่าบริการรวม', width: 120, type: 'rightAligned', cellClass: 'text-xs tabular-nums',
    valueGetter: (p) => p.data?.payload?.after?.rows?.service_fee_total ?? null,
    valueFormatter: (p) => (p.value == null ? '—' : fmtBaht(p.value as number)),
  },
  {
    colId: 'note', headerName: 'หมายเหตุ', width: 240, cellClass: 'text-xs text-slate-600',
    valueGetter: (p) => p.data?.payload?.note ?? null,
    valueFormatter: (p) => p.value ?? '—',
    tooltipValueGetter: (p) => p.value,
  },
]

export default function DepositDateHistoryPage() {
  return (
    <Suspense>
      <DepositDateHistoryContent />
    </Suspense>
  )
}

function DepositDateHistoryContent() {
  const { can } = useAuth()
  const router = useRouter()
  // ?file_id= — from the "ดูทั้งหมด" link in the edit dialog
  const fileIdParam = useSearchParams().get('file_id')
  const fileId = fileIdParam && /^\d+$/.test(fileIdParam) ? fileIdParam : null
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)

  const params = { file_id: fileId ?? undefined, search: search || undefined, page, per_page: perPage }
  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<Row>>({
    queryKey: ['deposit-date-history', params],
    queryFn: () => api.get('/line-files/deposit-date-history', { params }).then((r) => r.data),
    enabled: can('line-files.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('line-files.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/line-files" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-blue-600">
          <ArrowLeft className="w-4 h-4" /> รายการไฟล์บริการ
        </Link>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2 mt-1">
          <History className="w-6 h-6 text-slate-500" />
          ประวัติการแก้วันที่รับฝาก
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          ทุกครั้งที่แก้หรือคืนค่าวันที่รับฝากของไฟล์บริการ · ทั้งหมด {(data?.total ?? 0).toLocaleString('th-TH')} รายการ
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="ชื่อไฟล์, ผู้แก้..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        {fileId && (
          <span className="inline-flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg text-sm">
            เฉพาะไฟล์ ID {fileId}
            <button
              onClick={() => { router.replace('/admin/line-files/deposit-date-history'); setPage(1) }}
              title="แสดงทุกไฟล์"
              className="text-blue-500 hover:text-red-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<Row>
          rowData={data?.data ?? []}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          getRowId={(p) => String(p.data.id)}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ยังไม่มีประวัติการแก้วันที่รับฝาก</span>'
        />
        <ServerPagination
          page={data?.current_page ?? 1}
          lastPage={data?.last_page ?? 1}
          total={data?.total ?? 0}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={(n) => { setPerPage(n); setPage(1) }}
        />
      </div>
    </div>
  )
}

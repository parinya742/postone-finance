'use client'

import api from '@/lib/api'
import { PostoneExportFile, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, ExternalLink } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

function fmtNum(n: number | null) {
  if (n == null) return '—'
  return n.toLocaleString('th-TH')
}

type RP = ICellRendererParams<PostoneExportFile>

function IdCell({ value }: ICellRendererParams<PostoneExportFile, number>) {
  return <span className="px-2 py-0.5 bg-violet-50 text-violet-700 rounded font-mono font-medium">#{value}</span>
}

function RowCountCell({ value }: ICellRendererParams<PostoneExportFile, number | null>) {
  if (value == null) return '—'
  return <span className="font-medium">{fmtNum(value)}</span>
}

function ActionsCell({ data }: RP) {
  if (!data?.s3_url) return null
  return (
    <a
      href={data.s3_url}
      target="_blank"
      rel="noopener noreferrer"
      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors inline-flex"
    >
      <ExternalLink className="w-4 h-4" />
    </a>
  )
}

const columnDefs: ColDef<PostoneExportFile>[] = [
  { field: 'id', headerName: 'ID', width: 90, cellRenderer: IdCell },
  { field: 'account_name', headerName: 'Account Name', width: 180, cellClass: 'text-slate-700 font-medium' },
  { field: 'shop_id', headerName: 'Shop ID', width: 140, cellClass: 'font-mono text-slate-600' },
  { field: 'file_name', headerName: 'File Name', pinned: 'left', width: 260, cellClass: 'text-slate-800', tooltipField: 'file_name' },
  { field: 'row_count', headerName: 'จำนวนแถว', width: 110, type: 'rightAligned', cellClass: 'text-slate-700', cellRenderer: RowCountCell },
  { field: 'filter_range', headerName: 'ช่วงวันที่', width: 200, cellClass: 'font-mono text-slate-600' },
  { field: 'created_at', headerName: 'สร้างเมื่อ', width: 150, cellClass: 'text-slate-400', valueFormatter: (p) => fmtDate(p.value ?? null) },
  { colId: 'actions', headerName: '', width: 70, pinned: 'right', sortable: false, resizable: false, cellRenderer: ActionsCell },
]

export default function ExportFilesPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<PostoneExportFile>>({
    queryKey: ['export-files', search, page, perPage],
    queryFn: () =>
      api.get('/export-files', {
        params: { search, page, per_page: perPage },
      }).then((r) => r.data),
    enabled: can('shipments.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('shipments.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const items = data?.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-800">รายการไฟล์ไปรษณีย์ (Header Export Files Shipments)</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">ทั้งหมด {data?.total ?? 0} รายการ</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="ชื่อไฟล์, Account, Shop ID, ช่วงวันที่..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<PostoneExportFile>
          rowData={items}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          getRowId={(p) => String(p.data.id)}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบข้อมูล</span>'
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

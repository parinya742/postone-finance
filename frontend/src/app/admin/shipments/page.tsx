'use client'

import api from '@/lib/api'
import { PostoneShipment, PostoneAccountType, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, Info } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import clsx from 'clsx'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

const CHANNEL_COLORS: Record<string, string> = {
  Online: 'bg-blue-100 text-blue-700',
  Offline: 'bg-orange-100 text-orange-700',
}

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

type ShipCell<V = unknown> = ICellRendererParams<PostoneShipment, V>

function ChannelBadge({ value }: ShipCell<string | null>) {
  if (!value) return '—'
  return (
    <span className={clsx('px-2.5 py-1 rounded-full text-xs font-medium', CHANNEL_COLORS[value] ?? 'bg-slate-100 text-slate-600')}>
      {value}
    </span>
  )
}

function ExportFileBadge({ value }: ShipCell<number | null>) {
  if (value == null) return '—'
  return <span className="px-2 py-0.5 bg-violet-50 text-violet-700 rounded text-xs font-mono font-medium">#{value}</span>
}

const monoXs = 'font-mono text-xs text-slate-700'

const columnDefs: ColDef<PostoneShipment>[] = [
  { field: 'label_id', headerName: 'Label ID', pinned: 'left', width: 150, cellClass: 'font-mono text-xs text-blue-600' },
  { field: 'product_details', headerName: 'Product Details', width: 200, cellClass: monoXs, tooltipField: 'product_details' },
  { field: 'pi_number', headerName: 'PI NO', width: 140, cellClass: monoXs },
  { field: 'so_number', headerName: 'SO NO', width: 140, cellClass: monoXs },
  { field: 'customer_name', headerName: 'ลูกค้า', width: 180, cellClass: 'font-medium text-slate-800', tooltipField: 'customer_name' },
  { field: 'tracking_no', headerName: 'Tracking', width: 150, cellClass: monoXs },
  { field: 'channel', headerName: 'Channel', width: 180, cellRenderer: ChannelBadge },
  { colId: 'account_type', headerName: 'Account Type', width: 150, valueGetter: (p) => p.data?.account_type?.name ?? null, cellClass: 'text-slate-600 text-xs' },
  {
    field: 'cod_amount', headerName: 'COD', width: 110, type: 'rightAligned', cellClass: 'text-slate-700 text-xs font-medium',
    valueFormatter: (p) => (p.value ? `฿${p.value}` : '—'),
    comparator: (a, b) => Number(a ?? 0) - Number(b ?? 0),
  },
  { field: 'last_export_file_id', headerName: 'Export File Ref', width: 130, cellRenderer: ExportFileBadge },
  { field: 'latest_status', headerName: 'สถานะล่าสุด', width: 160, cellClass: 'text-slate-500 text-xs', tooltipField: 'latest_status' },
  { field: 'due_date', headerName: 'เวลากำหนดส่ง', width: 160, cellClass: 'text-slate-500 text-xs', tooltipField: 'due_date' },
  { field: 'updated_at', headerName: 'อัปเดต', width: 150, cellClass: 'text-slate-400 text-xs', valueFormatter: (p) => fmtDate(p.value ?? null) },
]

export default function ShipmentsPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [accountTypeFilter, setAccountTypeFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<PostoneShipment>>({
    queryKey: ['shipments', search, accountTypeFilter, dateFrom, dateTo, page, perPage],
    queryFn: () =>
      api.get('/shipments', {
        params: { search, account_type_id: accountTypeFilter, date_from: dateFrom || undefined, date_to: dateTo || undefined, page, per_page: perPage },
      }).then((r) => r.data),
    enabled: can('shipments.view'),
    placeholderData: keepPreviousData,
  })

  const { data: accountTypes } = useQuery<PaginatedResponse<PostoneAccountType>>({
    queryKey: ['account-types-all'],
    queryFn: () => api.get('/account-types', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('shipments.view'),
  })

  if (!can('shipments.view')) {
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
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-800">รายการพัสดุไปรษณีย์ (Postone Shipments Sync)</h1>
          <div className="relative group flex items-center">
            <Info className="w-4 h-4 text-slate-400 hover:text-slate-650 cursor-pointer transition-colors" />
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 hidden group-hover:block w-64 bg-slate-900 text-slate-100 text-xs rounded-lg py-2 px-3 shadow-xl z-20 pointer-events-none border border-slate-800 text-center font-normal leading-normal">
              เป็นข้อมูลที่ดึงมาจากระบบไปรษณีย์ Postone
              <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
            </div>
          </div>
        </div>
        <p className="text-slate-500 text-sm mt-1">ทั้งหมด {data?.total ?? 0} รายการ</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Label ID, ชื่อลูกค้า, Tracking..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        {/* <select
          value={channelFilter}
          onChange={(e) => { setChannelFilter(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">ทุก Channel</option>
          <option value="Online">Online</option>
          <option value="Offline">Offline</option>
        </select> */}
        <select
          value={accountTypeFilter}
          onChange={(e) => { setAccountTypeFilter(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">ทุก Account Type</option>
          {(accountTypes?.data ?? []).map((at) => (
            <option key={at.id} value={at.id}>{at.name}</option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 whitespace-nowrap">วันที่</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-slate-400 text-sm">—</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<PostoneShipment>
          rowData={data?.data ?? []}
          columnDefs={columnDefs}
          getRowId={(p) => p.data.label_id}
          initialLoading={isLoading}
          loading={isFetching}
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

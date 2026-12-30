'use client'

import api from '@/lib/api'
import { TikTokTransactionFile, TikTokShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, FileSpreadsheet, ExternalLink, CheckCircle2, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

function fmtNum(n: number | null, decimals = 0) {
  if (n == null) return '—'
  return n.toLocaleString('th-TH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

function fmtBytes(bytes: number | null) {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

type RP = ICellRendererParams<TikTokTransactionFile>

function ShopCell({ data }: RP) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <p className="font-medium text-slate-800">{data.shop_name}</p>
      {data.shops_code && <span className="font-mono text-rose-600">{data.shops_code}</span>}
    </div>
  )
}

function SignedAmountCell({ value }: ICellRendererParams<TikTokTransactionFile, number | null>) {
  if (value == null) return '—'
  return <span className={`font-semibold ${value < 0 ? 'text-red-600' : 'text-green-700'}`}>{fmtNum(value, 2)}</span>
}

function RowCountCell({ value }: ICellRendererParams<TikTokTransactionFile, number | null>) {
  if (value == null) return '—'
  return <span className="font-semibold text-slate-700">{fmtNum(value)}</span>
}

function ModeCell({ value }: ICellRendererParams<TikTokTransactionFile, string | null>) {
  if (!value) return '—'
  return <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-mono">{value}</span>
}

function StatusCell({ value }: ICellRendererParams<TikTokTransactionFile, string | null>) {
  if (value === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-50 text-green-700 rounded-full font-medium">
        <CheckCircle2 className="w-3.5 h-3.5" />
        สำเร็จ
      </span>
    )
  }
  return <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full font-medium">{value ?? '—'}</span>
}

function ActionsCell({ data }: RP) {
  if (!data?.s3_url) return null
  return (
    <a
      href={data.s3_url}
      target="_blank"
      rel="noopener noreferrer"
      className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded transition-colors inline-flex"
      title="ดาวน์โหลดไฟล์"
    >
      <ExternalLink className="w-4 h-4" />
    </a>
  )
}

const columnDefs: ColDef<TikTokTransactionFile>[] = [
  { field: 'id', headerName: 'ID', width: 80, cellClass: 'text-slate-500 text-center' },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 180, autoHeight: true, cellRenderer: ShopCell },
  { field: 'file_name', headerName: 'ชื่อไฟล์', pinned: 'left', width: 240, cellClass: 'font-mono text-slate-700', tooltipField: 'file_name' },
  {
    colId: 'date_range', headerName: 'ช่วงวันที่', width: 200, cellClass: 'font-mono text-slate-600',
    valueGetter: (p) => (p.data?.start_date && p.data.end_date ? `${p.data.start_date} → ${p.data.end_date}` : null),
  },
  { field: 'row_count', headerName: 'จำนวนแถว', width: 110, type: 'rightAligned', cellRenderer: RowCountCell },
  { field: 'total_revenue', headerName: 'รายได้ (฿)', width: 130, type: 'rightAligned', cellRenderer: SignedAmountCell },
  { field: 'total_settlement', headerName: 'Settlement (฿)', width: 140, type: 'rightAligned', cellRenderer: SignedAmountCell },
  { field: 'file_size_bytes', headerName: 'ขนาดไฟล์', width: 110, type: 'rightAligned', cellClass: 'text-slate-500', valueFormatter: (p) => fmtBytes(p.value ?? null) },
  { field: 'report_mode', headerName: 'Mode', width: 120, cellClass: 'text-center', cellRenderer: ModeCell },
  { field: 'status', headerName: 'สถานะ', width: 130, cellClass: 'text-center', cellRenderer: StatusCell },
  { field: 'created_at', headerName: 'สร้างเมื่อ', width: 150, cellClass: 'text-slate-400', valueFormatter: (p) => fmtDate(p.value ?? null) },
  { colId: 'actions', headerName: '', width: 70, pinned: 'right', sortable: false, resizable: false, cellRenderer: ActionsCell },
]

export default function TikTokFilesPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [shopName, setShopName] = useState('')

  const { data: shopsData } = useQuery<PaginatedResponse<TikTokShop>>({
    queryKey: ['tiktok-shops-all'],
    queryFn: () => api.get('/tiktok/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('tiktok-files.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<TikTokTransactionFile>>({
    queryKey: ['tiktok-files', search, page, perPage, shopName],
    queryFn: () =>
      api.get('/tiktok/files', {
        params: { search, page, per_page: perPage, shop_name: shopName || undefined },
      }).then((r) => r.data),
    enabled: can('tiktok-files.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('tiktok-files.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const items = data?.data ?? []
  const shops = shopsData?.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-6 h-6 text-rose-500" />
          <h1 className="text-2xl font-bold text-slate-800">ไฟล์ส่งออก TikTok</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total ?? 0} ไฟล์
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
          <Workflow className="w-3 h-3" />
          ข้อมูลมาจาก n8n: Tiktok: Finance_Transactions
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="ชื่อร้าน, ชื่อไฟล์, Shops Code..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <select
          value={shopName}
          onChange={(e) => { setShopName(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
        >
          <option value="">ทุกร้านค้า</option>
          {shops.map((s) => (
            <option key={s.id} value={s.seller_name ?? s.seller_id}>{s.seller_name ?? s.seller_id}</option>
          ))}
        </select>

        {(search || shopName) && (
          <button
            onClick={() => { setSearch(''); setShopName(''); setPage(1) }}
            className="px-3 py-2 text-sm text-slate-500 hover:text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            ล้างตัวกรอง
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<TikTokTransactionFile>
          rowData={items}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          getRowId={(p) => String(p.data.id)}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบไฟล์ส่งออก</span>'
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

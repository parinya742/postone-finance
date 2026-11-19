'use client'

import api from '@/lib/api'
import { LazadaTransactionFile, LazadaShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Download, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'
import { StatusBadge, SapInput, inputCls, ErpNoAccess } from '@/components/erp'

// ── Page-specific formatters ──────────────────────────────────────────────────

function fmtDateTime(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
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

// ── Constants ─────────────────────────────────────────────────────────────────

const FILE_STATUS_COLORS: Record<string, string> = {
  completed: 'bg-[#F1FAF4] text-[#107E3E] border-[#107E3E]/40',
}
const FILE_STATUS_LABELS: Record<string, string> = {
  completed: 'สำเร็จ',
}

// ── Cell renderers ────────────────────────────────────────────────────────────

type FileCell = ICellRendererParams<LazadaTransactionFile>

function ShopRenderer({ data }: FileCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <span className="font-semibold text-[#32363A]">{data.shop_name}</span>
      {data.short_code && (
        <span className="block font-mono text-[10px] text-[#0064D9] mt-0.5">{data.short_code}</span>
      )}
    </div>
  )
}

function DateRangeRenderer({ data }: FileCell) {
  if (!data) return null
  return data.start_date && data.end_date ? (
    <span className="font-mono text-[10px] text-[#6A6D70] whitespace-nowrap">
      {data.start_date} → {data.end_date}
    </span>
  ) : <span className="text-[#D9D9D9]">—</span>
}

function RowCountRenderer({ value }: ICellRendererParams<LazadaTransactionFile, number | null>) {
  return value != null
    ? <span className="font-semibold tabular-nums">{fmtNum(value)}</span>
    : <span className="text-[#D9D9D9]">—</span>
}

function TotalAmountRenderer({ value }: ICellRendererParams<LazadaTransactionFile, number | null>) {
  return value != null ? (
    <span className={`font-semibold tabular-nums font-mono ${value < 0 ? 'text-[#BB0000]' : value > 0 ? 'text-[#107E3E]' : 'text-[#6A6D70]'}`}>
      {fmtNum(value, 2)}
    </span>
  ) : <span className="text-[#D9D9D9]">—</span>
}

function StatusRenderer({ value }: ICellRendererParams<LazadaTransactionFile, string | null>) {
  return <StatusBadge value={value ?? null} colorMap={FILE_STATUS_COLORS} labels={FILE_STATUS_LABELS} />
}

function ActionsRenderer({ data }: FileCell) {
  if (!data) return null
  return data.s3_url ? (
    <a
      href={data.s3_url}
      target="_blank"
      rel="noopener noreferrer"
      title="ดาวน์โหลดไฟล์ Excel"
      className="inline-flex items-center justify-center w-6 h-6 rounded text-[#6A6D70] hover:text-[#0070F2] hover:bg-[#EBF5FB] transition-colors"
    >
      <Download className="w-3.5 h-3.5" />
    </a>
  ) : <span className="text-[#D9D9D9]">—</span>
}

// ── Column definitions ────────────────────────────────────────────────────────

const muted = 'text-[#6A6D70]'

const COLUMNS: ColDef<LazadaTransactionFile>[] = [
  { field: 'id', headerName: 'ID', width: 70, cellClass: 'text-center font-mono text-[10px] text-[#6A6D70]' },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 150, autoHeight: true, cellRenderer: ShopRenderer },
  { field: 'file_name', headerName: 'ชื่อไฟล์', width: 260, pinned: 'left', cellClass: 'font-mono text-[10px]', tooltipField: 'file_name' },
  { colId: 'date_range', headerName: 'ช่วงวันที่', width: 190, valueGetter: p => p.data?.start_date ?? null, cellRenderer: DateRangeRenderer },
  { field: 'row_count', headerName: 'แถว', width: 90, type: 'rightAligned', cellRenderer: RowCountRenderer },
  { field: 'total_amount', headerName: 'ยอดรวม (฿)', width: 120, type: 'rightAligned', cellRenderer: TotalAmountRenderer },
  { field: 'file_size_bytes', headerName: 'ขนาดไฟล์', width: 100, type: 'rightAligned', cellClass: muted, valueFormatter: p => fmtBytes(p.value ?? null) },
  { field: 'status', headerName: 'สถานะ', width: 100, cellClass: 'text-center', cellRenderer: StatusRenderer },
  { field: 'created_at', headerName: 'สร้างเมื่อ', width: 150, cellClass: muted, valueFormatter: p => fmtDateTime(p.value ?? null) },
  { colId: 'actions', headerName: '', width: 60, pinned: 'right', sortable: false, resizable: false, cellClass: 'text-center', cellRenderer: ActionsRenderer },
]

// ─────────────────────────────────────────────────────────────────────────────

export default function LazadaFilesPage() {
  const { can } = useAuth()
  const [search, setSearch]     = useState('')
  const [page, setPage]         = useState(1)
  const [shopName, setShopName] = useState('')
  const [perPage, setPerPage]   = useState(20)

  const { data: shopsData } = useQuery<PaginatedResponse<LazadaShop>>({
    queryKey: ['lazada-shops-all'],
    queryFn: () => api.get('/lazada/shops', { params: { per_page: 100 } }).then(r => r.data),
    enabled: can('lazada-files.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<LazadaTransactionFile>>({
    queryKey: ['lazada-files', search, page, perPage, shopName],
    queryFn: () => api.get('/lazada/files', {
      params: { search: search || undefined, page, per_page: perPage, shop_name: shopName || undefined },
    }).then(r => r.data),
    enabled: can('lazada-files.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('lazada-files.view')) return <ErpNoAccess />

  const items     = data?.data ?? []
  const shops     = shopsData?.data ?? []
  const hasFilter = !!(search || shopName)

  return (
    <div className="space-y-0 text-[#32363A]">

      {/* ══ Page Header ══════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#D9D9D9] px-4 py-2.5 flex items-center justify-between">
        <div>
          <p className="text-[10px] text-[#6A6D70] uppercase tracking-wide">Lazada / ไฟล์</p>
          <h1 className="text-sm font-semibold text-[#32363A] leading-tight">ไฟล์ส่งออก Lazada</h1>
        </div>
        <span className="text-xs text-[#6A6D70]">
          {isLoading ? '...' : `${data?.total?.toLocaleString('th-TH') ?? 0} ไฟล์`}
        </span>
      </div>

      {/* ══ Filter Bar ═══════════════════════════════════════════════════════ */}
      <div className="bg-[#F9FAFB] border-x border-b border-[#D9D9D9] px-4 py-3">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[10px] font-semibold text-[#6A6D70] uppercase tracking-wider">ตัวกรอง</span>
          {hasFilter && (
            <button
              onClick={() => { setSearch(''); setShopName(''); setPage(1) }}
              className="flex items-center gap-1 px-2 py-1 text-[11px] text-[#6A6D70] hover:text-[#32363A] border border-[#D9D9D9] rounded bg-white hover:bg-[#F5F5F5] transition-colors"
            >
              <X className="w-3 h-3" /> ล้างตัวกรอง
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-3 items-end">
          <SapInput label="ค้นหา">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6A6D70]" />
              <input
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1) }}
                placeholder="ชื่อร้าน, ชื่อไฟล์, Short Code..."
                className={`${inputCls} pl-7 w-64`}
              />
            </div>
          </SapInput>

          <SapInput label="ร้านค้า">
            <select
              value={shopName}
              onChange={e => { setShopName(e.target.value); setPage(1) }}
              className={`${inputCls} pr-7 min-w-[150px]`}
            >
              <option value="">ทั้งหมด</option>
              {shops.map(s => <option key={s.id} value={s.shop_name}>{s.shop_name}</option>)}
            </select>
          </SapInput>
        </div>
      </div>

      {/* ══ Data Table ════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#D9D9D9] border-t-0 overflow-hidden">
        <DataGrid<LazadaTransactionFile>
          rowData={items}
          columnDefs={COLUMNS}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-[#6A6D70] text-sm">ไม่พบไฟล์ส่งออก</span>'
        />
        <ServerPagination
          page={data?.current_page ?? 1}
          lastPage={data?.last_page ?? 1}
          total={data?.total ?? 0}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={n => { setPerPage(n); setPage(1) }}
        />
      </div>
    </div>
  )
}

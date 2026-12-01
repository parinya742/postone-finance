'use client'

import api from '@/lib/api'
import { LazadaSvcExportFile, LazadaShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import Link from 'next/link'
import { Search, Download, X, ListOrdered } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'
import { AmountCell, StatusBadge, SapInput, inputCls, ErpNoAccess } from '@/components/erp'

// ── Page-specific formatters ──────────────────────────────────────────────────

function fmtDateTime(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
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
  failed:    'bg-[#FFF5F5] text-[#BB0000] border-[#BB0000]/40',
  error:     'bg-[#FFF5F5] text-[#BB0000] border-[#BB0000]/40',
  pending:   'bg-[#FEF9F0] text-[#E9730C] border-[#E9730C]/40',
}
const FILE_STATUS_LABELS: Record<string, string> = {
  completed: 'สำเร็จ',
  failed:    'ล้มเหลว',
  error:     'ผิดพลาด',
  pending:   'รอดำเนินการ',
}

// ── Cell renderers ────────────────────────────────────────────────────────────

type SvcCell = ICellRendererParams<LazadaSvcExportFile>

function ShopRenderer({ data }: SvcCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <span className="font-semibold text-[#32363A]">{data.shop_name ?? '—'}</span>
      <span className="block font-mono text-[10px] text-[#0064D9] mt-0.5">{data.seller_key}</span>
    </div>
  )
}

function FileNameRenderer({ data }: SvcCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <span className="font-mono text-[10px] truncate block max-w-[260px]" title={data.file_name ?? ''}>
        {data.file_name ?? '—'}
      </span>
      {data.lazada_filename && (
        <span className="block text-[10px] text-[#6A6D70] truncate max-w-[260px]" title={data.lazada_filename}>
          {data.lazada_filename}
        </span>
      )}
    </div>
  )
}

function DateRangeRenderer({ data }: SvcCell) {
  if (!data) return null
  return data.date_from && data.date_to ? (
    <span className="font-mono text-[10px] text-[#6A6D70] whitespace-nowrap">
      {data.date_from}{data.date_to !== data.date_from ? ` → ${data.date_to}` : ''}
    </span>
  ) : <span className="text-[#D9D9D9]">—</span>
}

function RowCountRenderer({ data }: SvcCell) {
  if (!data) return null
  return <span className="font-semibold tabular-nums">{(data.row_count ?? 0).toLocaleString('th-TH')}</span>
}

function TxCountRenderer({ data }: SvcCell) {
  if (!data) return null
  // Rows re-downloaded in a later export are re-linked to that newer file
  const relinked = data.tx_count < (data.row_count ?? 0)
  return (
    <span
      className={`tabular-nums ${relinked ? 'text-[#E9730C]' : 'text-[#6A6D70]'}`}
      title={relinked ? 'บางรายการถูกอัปเดตโดยไฟล์ที่ดึงภายหลัง' : undefined}
    >
      {Number(data.tx_count).toLocaleString('th-TH')}
    </span>
  )
}

function TxAmountRenderer({ data }: SvcCell) {
  if (!data) return null
  return <AmountCell value={data.tx_amount == null ? null : Number(data.tx_amount)} />
}

function StatusRenderer({ data }: SvcCell) {
  if (!data) return null
  return (
    <span title={data.error ?? undefined}>
      <StatusBadge value={data.status} colorMap={FILE_STATUS_COLORS} labels={FILE_STATUS_LABELS} />
    </span>
  )
}

function ActionsRenderer({ data }: SvcCell) {
  if (!data) return null
  return (
    <div className="inline-flex items-center gap-0.5">
      {data.tx_count > 0 && (
        <Link
          href={`/admin/lazada/promotion?file_id=${data.id}`}
          title="ดูรายการในไฟล์"
          className="inline-flex items-center justify-center w-6 h-6 rounded text-[#6A6D70] hover:text-[#0070F2] hover:bg-[#EBF5FB] transition-colors"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </Link>
      )}
      {data.s3_url && (
        <a
          href={data.s3_url}
          target="_blank"
          rel="noopener noreferrer"
          title="ดาวน์โหลดไฟล์ Excel"
          className="inline-flex items-center justify-center w-6 h-6 rounded text-[#6A6D70] hover:text-[#0070F2] hover:bg-[#EBF5FB] transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  )
}

// ── Column definitions ────────────────────────────────────────────────────────

const muted = 'text-[#6A6D70]'

const COLUMNS: ColDef<LazadaSvcExportFile>[] = [
  { field: 'id', headerName: 'ID', width: 70, cellClass: 'text-center font-mono text-[10px] text-[#6A6D70]' },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 160, autoHeight: true, cellRenderer: ShopRenderer },
  { field: 'file_name', headerName: 'ชื่อไฟล์', width: 280, pinned: 'left', autoHeight: true, cellRenderer: FileNameRenderer },
  { colId: 'date_range', headerName: 'ช่วงวันที่', width: 180, valueGetter: p => p.data?.date_from ?? null, cellRenderer: DateRangeRenderer },
  { field: 'row_count', headerName: 'แถว', width: 80, type: 'rightAligned', cellRenderer: RowCountRenderer },
  { field: 'tx_count', headerName: 'เชื่อมโยง', width: 100, type: 'rightAligned', cellRenderer: TxCountRenderer },
  { field: 'tx_amount', headerName: 'ยอดรวม (฿)', width: 120, type: 'rightAligned', comparator: (a, b) => Number(a ?? 0) - Number(b ?? 0), cellRenderer: TxAmountRenderer },
  { field: 'file_size', headerName: 'ขนาดไฟล์', width: 90, type: 'rightAligned', cellClass: muted, valueFormatter: p => fmtBytes(p.value ?? null) },
  { field: 'status', headerName: 'สถานะ', width: 100, cellClass: 'text-center', cellRenderer: StatusRenderer },
  { field: 'created_at', headerName: 'สร้างเมื่อ', width: 140, cellClass: muted, valueFormatter: p => fmtDateTime(p.value ?? null) },
  { colId: 'actions', headerName: '', width: 70, pinned: 'right', sortable: false, resizable: false, cellClass: 'text-center', cellRenderer: ActionsRenderer },
]

// ─────────────────────────────────────────────────────────────────────────────

export default function LazadaPromotionFilesPage() {
  const { can } = useAuth()
  const [search, setSearch]       = useState('')
  const [page, setPage]           = useState(1)
  const [sellerKey, setSellerKey] = useState('')
  const [hasRows, setHasRows]     = useState(true)
  const [perPage, setPerPage]     = useState(20)

  const { data: shopsData } = useQuery<PaginatedResponse<LazadaShop>>({
    queryKey: ['lazada-shops-all'],
    queryFn: () => api.get('/lazada/shops', { params: { per_page: 100, is_active: true } }).then(r => r.data),
    enabled: can('lazada-promotion-files.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<LazadaSvcExportFile>>({
    queryKey: ['lazada-svc-files', search, page, perPage, sellerKey, hasRows],
    queryFn: () => api.get('/lazada/svc-files', {
      params: {
        search: search || undefined, page, per_page: perPage,
        seller_key: sellerKey || undefined,
        has_rows: hasRows ? 1 : undefined,
      },
    }).then(r => r.data),
    enabled: can('lazada-promotion-files.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('lazada-promotion-files.view')) return <ErpNoAccess />

  const items     = data?.data ?? []
  const shops     = shopsData?.data ?? []
  const hasFilter = !!(search || sellerKey)

  return (
    <div className="space-y-0 text-[#32363A]">

      {/* ══ Page Header ══════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#D9D9D9] px-4 py-2.5 flex items-center justify-between">
        <div>
          <p className="text-[10px] text-[#6A6D70] uppercase tracking-wide">Lazada / เครื่องมือโปรโมทสินค้า</p>
          <h1 className="text-sm font-semibold text-[#32363A] leading-tight">ไฟล์เครื่องมือโปรโมทสินค้า</h1>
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
              onClick={() => { setSearch(''); setSellerKey(''); setPage(1) }}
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
                placeholder="ชื่อร้าน, ชื่อไฟล์, Seller Key..."
                className={`${inputCls} pl-7 w-64`}
              />
            </div>
          </SapInput>

          <SapInput label="ร้านค้า">
            <select
              value={sellerKey}
              onChange={e => { setSellerKey(e.target.value); setPage(1) }}
              className={`${inputCls} pr-7 min-w-[150px]`}
            >
              <option value="">ทั้งหมด</option>
              {shops.map(s => <option key={s.id} value={s.short_code}>{s.shop_name}</option>)}
            </select>
          </SapInput>

          <label className="flex items-center gap-2 h-8 text-xs text-[#32363A] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hasRows}
              onChange={e => { setHasRows(e.target.checked); setPage(1) }}
              className="w-3.5 h-3.5 accent-[#0070F2]"
            />
            แสดงเฉพาะไฟล์ที่มีข้อมูล
          </label>
        </div>
      </div>

      {/* ══ Data Table ════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#D9D9D9] border-t-0 overflow-hidden">
        <DataGrid<LazadaSvcExportFile>
          rowData={items}
          columnDefs={COLUMNS}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-[#6A6D70] text-sm">ไม่พบไฟล์</span>'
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

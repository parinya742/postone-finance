'use client'

import api from '@/lib/api'
import { TikTokOrderExportFile, TikTokShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import Link from 'next/link'
import { Search, Lock, FileText, ExternalLink, ListOrdered, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function fmtDateTime(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('th-TH', { dateStyle: 'short' })
}

function fmtNum(n: number | null) {
  if (n == null) return '—'
  return n.toLocaleString('th-TH')
}

function fmtBytes(bytes: number | null) {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

type RP = ICellRendererParams<TikTokOrderExportFile>

function ShopCell({ data }: RP) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <p className="font-medium text-slate-800">{data.shop_name ?? '—'}</p>
      <span className="font-mono text-rose-600">{data.shop_code}</span>
    </div>
  )
}

function ActionsCell({ data }: RP) {
  if (!data) return null
  return (
    <div className="flex items-center gap-1 h-full">
      <Link
        href={`/admin/tiktok/orders?file_id=${data.id}`}
        className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded transition-colors inline-flex"
        title="ดูรายการคำสั่งซื้อในไฟล์"
      >
        <ListOrdered className="w-4 h-4" />
      </Link>
      {data.s3_url && (
        <a
          href={data.s3_url}
          target="_blank"
          rel="noopener noreferrer"
          className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded transition-colors inline-flex"
          title="ดาวน์โหลดไฟล์"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      )}
    </div>
  )
}

const columnDefs: ColDef<TikTokOrderExportFile>[] = [
  { field: 'id', headerName: 'ID', width: 80, cellClass: 'text-slate-500 text-center' },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 180, autoHeight: true, cellRenderer: ShopCell },
  { field: 'file_name', headerName: 'ชื่อไฟล์', pinned: 'left', width: 260, cellClass: 'font-mono text-slate-700', tooltipField: 'file_name' },
  {
    colId: 'date_range', headerName: 'ช่วงวันที่', width: 190, cellClass: 'font-mono text-slate-600',
    valueGetter: (p) =>
      p.data
        ? `${fmtDate(p.data.range_from)}${p.data.range_from && p.data.range_to ? ' – ' : ''}${fmtDate(p.data.range_to)}`
        : null,
  },
  { field: 'order_count', headerName: 'คำสั่งซื้อ', width: 110, type: 'rightAligned', cellClass: 'font-semibold text-slate-700', valueFormatter: (p) => fmtNum(p.value ?? null) },
  { field: 'row_count', headerName: 'จำนวนแถว', width: 110, type: 'rightAligned', cellClass: 'text-slate-600', valueFormatter: (p) => fmtNum(p.value ?? null) },
  { field: 'file_size', headerName: 'ขนาดไฟล์', width: 110, type: 'rightAligned', cellClass: 'text-slate-500', valueFormatter: (p) => fmtBytes(p.value ?? null) },
  { field: 'created_at', headerName: 'สร้างเมื่อ', width: 150, cellClass: 'text-slate-400', valueFormatter: (p) => fmtDateTime(p.value ?? null) },
  { colId: 'actions', headerName: '', width: 100, pinned: 'right', sortable: false, resizable: false, cellRenderer: ActionsCell },
]

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function datePreset(key: 'this' | 'last' | '3m'): [string, string] {
  const now = new Date()
  const y = now.getFullYear(), m = now.getMonth()
  if (key === 'this') return [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0))]
  if (key === 'last') return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))]
  return [ymd(new Date(y, m - 2, 1)), ymd(now)]
}

const DATE_PRESETS = [
  { key: 'this', label: 'เดือนนี้' },
  { key: 'last', label: 'เดือนที่แล้ว' },
  { key: '3m', label: '3 เดือนย้อนหลัง' },
] as const

export default function TikTokOrderFilesPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [shopCode, setShopCode] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const { data: shopsData } = useQuery<PaginatedResponse<TikTokShop>>({
    queryKey: ['tiktok-shops-all'],
    queryFn: () => api.get('/tiktok/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('tiktok-order-files.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<TikTokOrderExportFile>>({
    queryKey: ['tiktok-order-files', search, page, perPage, shopCode, startDate, endDate],
    queryFn: () =>
      api.get('/tiktok/order-files', {
        params: {
          search, page, per_page: perPage, shop_code: shopCode || undefined,
          start_date: startDate || undefined, end_date: endDate || undefined,
        },
      }).then((r) => r.data),
    enabled: can('tiktok-order-files.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('tiktok-order-files.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const items = data?.data ?? []
  const shops = (shopsData?.data ?? []).filter((s) => s.shops_code)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <FileText className="w-6 h-6 text-rose-500" />
          <h1 className="text-2xl font-bold text-slate-800">ไฟล์คำสั่งซื้อ TikTok</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total ?? 0} ไฟล์
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
          <Workflow className="w-3 h-3" />
          ข้อมูลมาจาก n8n: TikTok Orders Export (Scraping)
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="ชื่อร้าน, ชื่อไฟล์, Shop Code..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <select
          value={shopCode}
          onChange={(e) => { setShopCode(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
        >
          <option value="">ทุกร้านค้า</option>
          {shops.map((s) => (
            <option key={s.id} value={s.shops_code!}>{s.seller_name ?? s.shops_code}</option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          max={endDate || undefined}
          onChange={(e) => { setStartDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          title="ช่วงวันที่ของไฟล์ — ตั้งแต่"
        />
        <input
          type="date"
          value={endDate}
          min={startDate || undefined}
          onChange={(e) => { setEndDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          title="ช่วงวันที่ของไฟล์ — ถึง"
        />

        <div className="flex border border-slate-300 rounded-lg overflow-hidden">
          {DATE_PRESETS.map(({ key, label }, i) => {
            const [from, to] = datePreset(key)
            const active = startDate === from && endDate === to
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (active) { setStartDate(''); setEndDate('') } else { setStartDate(from); setEndDate(to) }
                  setPage(1)
                }}
                title={active ? 'คลิกอีกครั้งเพื่อยกเลิก' : `${from} — ${to}`}
                className={`px-3 py-2 text-sm whitespace-nowrap transition-colors ${i > 0 ? 'border-l border-slate-300' : ''} ${
                  active ? 'bg-rose-500 text-white' : 'bg-white text-slate-600 hover:bg-rose-50'}`}
              >
                {label}
              </button>
            )
          })}
        </div>

        {(search || shopCode || startDate || endDate) && (
          <button
            onClick={() => { setSearch(''); setShopCode(''); setStartDate(''); setEndDate(''); setPage(1) }}
            className="px-3 py-2 text-sm text-slate-500 hover:text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            ล้างตัวกรอง
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<TikTokOrderExportFile>
          rowData={items}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          getRowId={(p) => String(p.data.id)}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบไฟล์คำสั่งซื้อ</span>'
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

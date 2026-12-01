'use client'

import api from '@/lib/api'
import { ShopeeOrderFile, ShopeeShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, FileSpreadsheet, ExternalLink } from 'lucide-react'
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

function RowCountCell({ value }: ICellRendererParams<ShopeeOrderFile, number | null>) {
  if (value == null) return '—'
  return <span className="font-semibold text-slate-700">{fmtNum(value)}</span>
}

function DownloadCell({ data }: ICellRendererParams<ShopeeOrderFile>) {
  if (!data?.s3_url) return null
  return (
    <a
      href={data.s3_url}
      target="_blank"
      rel="noopener noreferrer"
      className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded transition-colors inline-flex"
      title="ดาวน์โหลดไฟล์"
    >
      <ExternalLink className="w-4 h-4" />
    </a>
  )
}

const columnDefs: ColDef<ShopeeOrderFile>[] = [
  { field: 'id', headerName: 'ID', width: 80, cellClass: 'text-xs text-slate-500 text-center' },
  { field: 'shop_name', headerName: 'ร้านค้า', pinned: 'left', width: 240, tooltipField: 'shop_name', cellClass: 'font-medium text-slate-800' },
  { field: 'shop_id', headerName: 'Shop ID', width: 140, cellClass: 'font-mono text-xs text-slate-600' },
  {
    colId: 'range',
    headerName: 'ช่วงวันที่',
    width: 200,
    valueGetter: (p) => p.data?.range_from ?? p.data?.range_to ?? null,
    valueFormatter: (p) => {
      const d = p.data
      if (!d) return ''
      return `${fmtDate(d.range_from)}${d.range_from && d.range_to ? ' – ' : ''}${fmtDate(d.range_to)}`
    },
    cellClass: 'text-xs font-mono text-slate-600',
  },
  { field: 'row_count', headerName: 'จำนวนแถว', width: 120, type: 'rightAligned', cellRenderer: RowCountCell },
  { field: 'created_at', headerName: 'สร้างเมื่อ', width: 160, valueFormatter: (p) => fmtDateTime(p.value), cellClass: 'text-xs text-slate-400' },
  { colId: 'actions', headerName: '', width: 70, pinned: 'right', sortable: false, resizable: false, cellRenderer: DownloadCell },
]

export default function ShopeeOrderFilesPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [shopName, setShopName] = useState('')
  const [perPage, setPerPage] = useState(20)

  const { data: shopsData } = useQuery<PaginatedResponse<ShopeeShop>>({
    queryKey: ['shopee-shops-all'],
    queryFn: () => api.get('/shopee/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('shopee-order-files.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<ShopeeOrderFile>>({
    queryKey: ['shopee-order-files', search, page, shopName, perPage],
    queryFn: () =>
      api.get('/shopee/order-files', {
        params: { search, page, per_page: perPage, shop_name: shopName || undefined },
      }).then((r) => r.data),
    enabled: can('shopee-order-files.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('shopee-order-files.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const shops = shopsData?.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-6 h-6 text-orange-500" />
          <h1 className="text-2xl font-bold text-slate-800">ไฟล์ออเดอร์ Shopee</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total ?? 0} ไฟล์
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="ชื่อร้าน, Shop ID..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <select
          value={shopName}
          onChange={(e) => { setShopName(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
        >
          <option value="">ทุกร้านค้า</option>
          {shops.map((s) => (
            <option key={s.shop_id} value={s.shop_name ?? s.shop_id}>{s.shop_name ?? s.shop_id}</option>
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
        <DataGrid<ShopeeOrderFile>
          rowData={data?.data ?? []}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          getRowId={(p) => String(p.data.id)}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบไฟล์ออเดอร์</span>'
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

'use client'

import api from '@/lib/api'
import { ShopeeWalletFile, ShopeeShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Lock, FolderOpen, ExternalLink, FileText, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('th-TH', { dateStyle: 'short' })
}

function fmtDateTime(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

function DownloadCell({ data }: ICellRendererParams<ShopeeWalletFile>) {
  if (!data?.s3_url) return <span className="text-slate-300 text-xs">—</span>
  return (
    <a
      href={data.s3_url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs text-orange-600 hover:text-orange-800 font-medium"
    >
      <FileText className="w-3.5 h-3.5" />
      เปิด
    </a>
  )
}

const columnDefs: ColDef<ShopeeWalletFile>[] = [
  { field: 'id', headerName: 'ID', width: 80, cellClass: 'text-xs text-slate-500 font-mono' },
  {
    colId: 'shop',
    headerName: 'ร้านค้า',
    pinned: 'left',
    width: 220,
    valueGetter: (p) => p.data?.shop_name ?? p.data?.shop_id ?? null,
    tooltipValueGetter: (p) => p.value,
    cellClass: 'text-xs font-medium text-slate-700',
  },
  {
    colId: 'range',
    headerName: 'ช่วงเวลา',
    width: 200,
    valueGetter: (p) => p.data?.range_from ?? null,
    valueFormatter: (p) => (p.data ? `${fmtDate(p.data.range_from)} – ${fmtDate(p.data.range_to)}` : ''),
    cellClass: 'text-xs text-slate-600',
  },
  {
    field: 'row_count',
    headerName: 'จำนวนแถว',
    width: 120,
    type: 'rightAligned',
    valueFormatter: (p) => p.value?.toLocaleString('th-TH') ?? '—',
    cellClass: 'text-xs text-slate-700 font-medium',
  },
  { field: 's3_key', headerName: 'S3 Key', width: 250, tooltipField: 's3_key', cellClass: 'text-xs text-slate-500 font-mono' },
  {
    colId: 'download',
    headerName: 'ดาวน์โหลด',
    width: 110,
    sortable: false,
    resizable: false,
    cellRenderer: DownloadCell,
    cellClass: 'text-center',
  },
  { field: 'created_at', headerName: 'นำเข้าเมื่อ', width: 160, valueFormatter: (p) => fmtDateTime(p.value), cellClass: 'text-xs text-slate-500' },
]

export default function ShopeeWalletFilesPage() {
  const { can } = useAuth()
  const [page, setPage] = useState(1)
  const [shopName, setShopName] = useState('')
  const [perPage, setPerPage] = useState(50)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const { data: shopsData } = useQuery<PaginatedResponse<ShopeeShop>>({
    queryKey: ['shopee-shops-all'],
    queryFn: () => api.get('/shopee/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('shopee-wallet-files.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<ShopeeWalletFile>>({
    queryKey: ['shopee-wallet-files', page, shopName, startDate, endDate, perPage],
    queryFn: () =>
      api.get('/shopee/wallet-files', {
        params: {
          page,
          per_page: perPage,
          shop_name: shopName || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
      }).then((r) => r.data),
    enabled: can('shopee-wallet-files.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('shopee-wallet-files.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const shops = shopsData?.data ?? []

  const resetFilters = () => {
    setShopName('')
    setStartDate('')
    setEndDate('')
    setPage(1)
  }

  const hasFilter = !!(shopName || startDate || endDate)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <FolderOpen className="w-6 h-6 text-orange-500" />
          <h1 className="text-2xl font-bold text-slate-800">ไฟล์ Shopee Wallet</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} ไฟล์ · ไฟล์ Statement Wallet ที่นำเข้าผ่าน n8n
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
          <Workflow className="w-3 h-3" />
          ข้อมูลมาจาก n8n: Shopee: Finance_Wallet_Transaction
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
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

        <input
          type="date"
          value={startDate}
          onChange={(e) => { setStartDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="ช่วงเริ่มต้น (range_from)"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => { setEndDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="ช่วงสิ้นสุด (range_to)"
        />

        {hasFilter && (
          <button
            onClick={resetFilters}
            className="px-3 py-2 text-sm text-slate-500 hover:text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<ShopeeWalletFile>
          rowData={data?.data ?? []}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          getRowId={(p) => String(p.data.id)}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบไฟล์ Wallet</span>'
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

      <p className="text-xs text-slate-400 flex items-center gap-1">
        <ExternalLink className="w-3.5 h-3.5" />
        ไฟล์ที่นำเข้าจาก Shopee Wallet Statement ผ่าน n8n และจัดเก็บใน S3
      </p>
    </div>
  )
}

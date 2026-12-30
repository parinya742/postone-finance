'use client'

import api from '@/lib/api'
import { ShopeeWalletTransaction, ShopeeShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, Wallet, ExternalLink, ArrowDownCircle, ArrowUpCircle, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function fmtDateTime(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

function fmtAmt(n: number | null) {
  if (n == null) return '—'
  const formatted = Math.abs(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return n < 0 ? `-${formatted}` : formatted
}

function AmountCell({ value, moneyFlow }: { value: number | null; moneyFlow?: string | null }) {
  if (value == null) return <span className="text-slate-300">—</span>
  const isOut = moneyFlow === 'out' || value < 0
  return (
    <span className={isOut ? 'text-red-600 font-medium' : 'text-green-700 font-medium'}>
      {isOut && value > 0 ? '-' : ''}{fmtAmt(Math.abs(value))}
    </span>
  )
}

const STATUS_COLORS: Record<string, string> = {
  success: 'bg-green-100 text-green-700',
  completed: 'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  failed: 'bg-red-100 text-red-700',
}

type Col = ColDef<ShopeeWalletTransaction>
type R = ICellRendererParams<ShopeeWalletTransaction>

const columnDefs: Col[] = [
  {
    field: 'create_time',
    headerName: 'วันที่-เวลา',
    width: 140,
    cellClass: 'text-xs text-slate-600',
    valueFormatter: (p) => fmtDateTime(p.value ?? null),
  },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 150, cellClass: 'text-xs font-medium text-slate-700' },
  {
    field: 'transaction_id',
    headerName: 'Transaction ID',
    width: 180,
    tooltipField: 'transaction_id',
    cellClass: 'font-mono text-xs text-orange-700',
  },
  {
    field: 'transaction_type',
    headerName: 'ประเภท',
    width: 160,
    autoHeight: true,
    tooltipField: 'transaction_type',
    cellRenderer: ({ data: item }: R) =>
      item ? (
        <div className="py-2 leading-tight text-xs text-slate-600 min-w-0">
          <div className="truncate">{item.transaction_type ?? '—'}</div>
          {item.transaction_tab_type && (
            <div className="text-[10px] text-slate-400 truncate">{item.transaction_tab_type}</div>
          )}
        </div>
      ) : null,
  },
  {
    field: 'money_flow',
    headerName: 'ทิศทาง',
    width: 100,
    cellClass: 'text-center',
    cellRenderer: ({ data: item }: R) =>
      !item ? null : item.money_flow === 'in' ? (
        <span className="inline-flex items-center gap-1 text-xs text-green-700 font-medium">
          <ArrowDownCircle className="w-3.5 h-3.5" />
          รับ
        </span>
      ) : item.money_flow === 'out' ? (
        <span className="inline-flex items-center gap-1 text-xs text-red-600 font-medium">
          <ArrowUpCircle className="w-3.5 h-3.5" />
          จ่าย
        </span>
      ) : (
        <span className="text-slate-300 text-xs">—</span>
      ),
  },
  {
    field: 'amount',
    headerName: 'จำนวน (฿)',
    width: 130,
    type: 'rightAligned',
    cellRenderer: ({ data: item }: R) =>
      item ? <AmountCell value={item.amount} moneyFlow={item.money_flow} /> : null,
  },
  {
    field: 'current_balance',
    headerName: 'ยอดคงเหลือ (฿)',
    width: 140,
    type: 'rightAligned',
    cellClass: (p) => (p.value == null ? 'text-slate-300' : 'text-xs text-slate-700 font-medium'),
    valueFormatter: (p) =>
      p.value != null ? (p.value as number).toLocaleString('th-TH', { minimumFractionDigits: 2 }) : '—',
  },
  {
    field: 'order_sn',
    headerName: 'Order SN',
    width: 150,
    tooltipField: 'order_sn',
    cellClass: 'font-mono text-xs text-slate-600',
  },
  {
    colId: 'buyer',
    headerName: 'Buyer',
    width: 120,
    valueGetter: (p) => p.data?.buyer_username || p.data?.buyer_name || null,
    tooltipValueGetter: (p) => p.data?.buyer_username ?? p.data?.buyer_name ?? '',
    cellClass: 'text-xs text-slate-600',
  },
  {
    field: 'description',
    headerName: 'รายละเอียด',
    width: 200,
    tooltipField: 'description',
    cellClass: 'text-xs text-slate-500',
  },
  {
    field: 'status',
    headerName: 'สถานะ',
    width: 110,
    cellClass: 'text-center',
    cellRenderer: ({ data: item }: R) =>
      !item ? null : item.status ? (
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[item.status.toLowerCase()] ?? 'bg-slate-100 text-slate-600'}`}>
          {item.status}
        </span>
      ) : (
        <span className="text-slate-300">—</span>
      ),
  },
  {
    field: 'escrow_amount',
    headerName: 'Escrow (฿)',
    width: 120,
    type: 'rightAligned',
    cellRenderer: ({ data: item }: R) => (item ? <AmountCell value={item.escrow_amount} /> : null),
  },
]

export default function ShopeeWalletTransactionsPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [shopName, setShopName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [txType, setTxType] = useState('')
  const [moneyFlow, setMoneyFlow] = useState('')

  const { data: shopsData } = useQuery<PaginatedResponse<ShopeeShop>>({
    queryKey: ['shopee-shops-all'],
    queryFn: () => api.get('/shopee/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('shopee-wallet-transactions.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<ShopeeWalletTransaction>>({
    queryKey: ['shopee-wallet-transactions', search, page, perPage, shopName, startDate, endDate, txType, moneyFlow],
    queryFn: () =>
      api.get('/shopee/wallet-transactions', {
        params: {
          search,
          page,
          per_page: perPage,
          shop_name: shopName || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          transaction_type: txType || undefined,
          money_flow: moneyFlow || undefined,
        },
      }).then((r) => r.data),
    enabled: can('shopee-wallet-transactions.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('shopee-wallet-transactions.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const items = data?.data ?? []
  const shops = shopsData?.data ?? []

  const resetFilters = () => {
    setSearch('')
    setShopName('')
    setStartDate('')
    setEndDate('')
    setTxType('')
    setMoneyFlow('')
    setPage(1)
  }

  const hasFilter = !!(search || shopName || startDate || endDate || txType || moneyFlow)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Wallet className="w-6 h-6 text-orange-500" />
          <h1 className="text-2xl font-bold text-slate-800">ธุรกรรม Shopee Wallet</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} รายการ · ซิงค์อัตโนมัติผ่าน n8n
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
          <Workflow className="w-3 h-3" />
          ข้อมูลมาจาก n8n: Shopee: Finance_Wallet_Transaction
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Transaction ID, Order SN, Buyer..."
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

        <select
          value={moneyFlow}
          onChange={(e) => { setMoneyFlow(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
        >
          <option value="">ทิศทางเงิน (ทั้งหมด)</option>
          <option value="in">รับเงิน (in)</option>
          <option value="out">จ่ายเงิน (out)</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => { setStartDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="วันที่เริ่มต้น"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => { setEndDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="วันที่สิ้นสุด"
        />

        <input
          value={txType}
          onChange={(e) => { setTxType(e.target.value); setPage(1) }}
          placeholder="ประเภทธุรกรรม"
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 min-w-[180px]"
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
        <DataGrid<ShopeeWalletTransaction>
          rowData={items}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบรายการธุรกรรม Wallet</span>'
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
        ข้อมูลดึงจาก Shopee Wallet Statement ผ่าน n8n · กรองตามวันที่ create_time
      </p>
    </div>
  )
}

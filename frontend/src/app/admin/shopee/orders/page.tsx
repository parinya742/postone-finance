'use client'

import api from '@/lib/api'
import { ShopeeOrderItem, ShopeeShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, ShoppingBag, ExternalLink, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('th-TH', { dateStyle: 'short' })
}

function fmtAmt(n: number | null) {
  if (n == null) return '—'
  return n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function AmountCell({ value }: Pick<ICellRendererParams<ShopeeOrderItem, number | null>, 'value'>) {
  if (value == null) return <span className="text-slate-300">—</span>
  const isNeg = value < 0
  return (
    <span className={isNeg ? 'text-red-600 font-medium' : 'text-slate-700'}>
      {fmtAmt(value)}
    </span>
  )
}

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: 'bg-green-100 text-green-700',
  SHIPPED: 'bg-blue-100 text-blue-700',
  READY_TO_SHIP: 'bg-sky-100 text-sky-700',
  PROCESSED: 'bg-yellow-100 text-yellow-700',
  CANCELLED: 'bg-red-100 text-red-700',
  UNPAID: 'bg-slate-100 text-slate-500',
  IN_CANCEL: 'bg-orange-100 text-orange-700',
}

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-slate-300">—</span>
  const cls = STATUS_COLORS[status] ?? 'bg-slate-100 text-slate-600'
  return <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${cls}`}>{status}</span>
}

function DateCell({ data }: ICellRendererParams<ShopeeOrderItem>) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5 text-slate-600">
      <div>{fmtDate(data.create_time)}</div>
      {data.pay_time && <div className="text-slate-400 text-[10px]">ชำระ {fmtDate(data.pay_time)}</div>}
    </div>
  )
}

function StatusCell({ data }: ICellRendererParams<ShopeeOrderItem>) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <StatusBadge status={data.order_status} />
      {data.cancel_reason && (
        <div className="text-[10px] text-red-500 mt-0.5 max-w-30 truncate" title={data.cancel_reason}>{data.cancel_reason}</div>
      )}
    </div>
  )
}

function QtyCell({ data }: ICellRendererParams<ShopeeOrderItem>) {
  if (!data) return null
  return (
    <span className="text-slate-700">
      {data.qty ?? '—'}
      {data.qty_returned ? <span className="text-red-500 ml-1">(-{data.qty_returned})</span> : null}
    </span>
  )
}

const columnDefs: ColDef<ShopeeOrderItem>[] = [
  { field: 'create_time', headerName: 'วันที่สั่ง', width: 110, autoHeight: true, cellRenderer: DateCell },
  { field: 'order_status', headerName: 'สถานะ', width: 150, autoHeight: true, cellRenderer: StatusCell },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 150, cellClass: 'font-medium text-slate-700', tooltipField: 'shop_name' },
  { field: 'order_sn', headerName: 'Order SN', pinned: 'left', width: 170, cellClass: 'font-mono text-orange-700', tooltipField: 'order_sn' },
  { field: 'buyer_username', headerName: 'Buyer', width: 130, cellClass: 'text-slate-600', tooltipField: 'buyer_username' },
  { field: 'item_name', headerName: 'สินค้า', width: 220, cellClass: 'text-slate-700', tooltipField: 'item_name' },
  { field: 'sku_ref', headerName: 'SKU', width: 130, cellClass: 'font-mono text-slate-500', tooltipField: 'sku_ref' },
  { field: 'variation_name', headerName: 'ตัวเลือก', width: 150, cellClass: 'text-slate-500', tooltipField: 'variation_name' },
  { field: 'qty', headerName: 'จำนวน', width: 90, type: 'rightAligned', cellRenderer: QtyCell },
  { field: 'selling_price', headerName: 'ราคาขาย (฿)', width: 120, type: 'rightAligned', cellRenderer: AmountCell },
  { field: 'net_price', headerName: 'ยอดสุทธิ (฿)', width: 120, type: 'rightAligned', cellRenderer: AmountCell },
  { field: 'total_amount', headerName: 'ยอดรวม (฿)', width: 120, type: 'rightAligned', cellClass: 'font-semibold', cellRenderer: AmountCell },
  { field: 'province', headerName: 'จังหวัด', width: 130, cellClass: 'text-slate-500' },
]

export default function ShopeeOrdersPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [shopName, setShopName] = useState('')
  const [orderStatus, setOrderStatus] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const { data: shopsData } = useQuery<PaginatedResponse<ShopeeShop>>({
    queryKey: ['shopee-shops-all'],
    queryFn: () => api.get('/shopee/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('shopee-orders.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<ShopeeOrderItem>>({
    queryKey: ['shopee-orders', search, page, perPage, shopName, orderStatus, startDate, endDate],
    queryFn: () =>
      api.get('/shopee/orders', {
        params: {
          search,
          page,
          per_page: perPage,
          shop_name: shopName || undefined,
          order_status: orderStatus || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
      }).then((r) => r.data),
    enabled: can('shopee-orders.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('shopee-orders.view')) {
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
    setOrderStatus('')
    setStartDate('')
    setEndDate('')
    setPage(1)
  }

  const hasFilter = !!(search || shopName || orderStatus || startDate || endDate)

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-6 h-6 text-orange-500" />
          <h1 className="text-2xl font-bold text-slate-800">รายการออเดอร์ Shopee</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} รายการ
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
          <Workflow className="w-3 h-3" />
          ข้อมูลมาจาก n8n: Shopee: Finance Order Report (Cookies + Full Extract) [validated]
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Order SN, SKU, ชื่อสินค้า, Buyer..."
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
          value={orderStatus}
          onChange={(e) => { setOrderStatus(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
        >
          <option value="">ทุกสถานะ</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="READY_TO_SHIP">READY_TO_SHIP</option>
          <option value="PROCESSED">PROCESSED</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="UNPAID">UNPAID</option>
          <option value="IN_CANCEL">IN_CANCEL</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => { setStartDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="วันที่สั่งซื้อ เริ่มต้น"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => { setEndDate(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="วันที่สั่งซื้อ สิ้นสุด"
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

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<ShopeeOrderItem>
          rowData={items}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบรายการออเดอร์</span>'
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
        ข้อมูลดึงจาก Shopee Order Items ผ่าน n8n · กรองตามวันที่ create_time
      </p>
    </div>
  )
}

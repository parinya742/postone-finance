'use client'

import api from '@/lib/api'
import { ShopeeTransaction, ShopeeShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, Receipt, ExternalLink, Download, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import * as XLSX from 'xlsx'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('th-TH', { dateStyle: 'short' })
}

function fmtAmt(n: number | null) {
  if (n == null) return '—'
  const formatted = Math.abs(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return n < 0 ? `-${formatted}` : formatted
}

type Col = ColDef<ShopeeTransaction>
type Field = Col['field']

/** Money column: right-aligned, red when negative, muted "—" when null. */
const amt = (field: Field, headerName: string, width = 170): Col => ({
  field,
  headerName,
  width,
  type: 'rightAligned',
  valueFormatter: (p) => fmtAmt(p.value as number | null),
  cellClass: (p) => (p.value == null ? 'text-slate-300' : p.value < 0 ? 'text-red-600 font-medium' : 'text-slate-700'),
})

/** Text column: muted "—" when empty, optional monospace. */
const txt = (field: Field, headerName: string, width = 150, opts: { mono?: boolean; center?: boolean } = {}): Col => ({
  field,
  headerName,
  width,
  cellClass: (p) =>
    [!p.value ? 'text-slate-300' : opts.mono ? 'font-mono' : '', opts.center ? 'text-center' : ''].filter(Boolean).join(' '),
})

const columnDefs: Col[] = [
  { field: 'shop_name', headerName: 'ร้านค้า', pinned: 'left', width: 160, cellClass: 'font-medium text-slate-800' },
  { field: 'order_sn', headerName: 'หมายเลขคำสั่งซื้อ', pinned: 'left', width: 160, cellClass: 'font-mono text-orange-700' },
  txt('return_sn', 'รหัสคืนสินค้า', 150, { mono: true }),
  txt('buyer_username', 'ชื่อผู้ใช้ (ผู้ซื้อ)', 150),
  { field: 'order_date', headerName: 'วันที่ทำการสั่งซื้อ', width: 130, valueFormatter: (p) => fmtDate(p.value ?? null) },
  txt('payment_method', 'ช่องทางการชำระเงินของผู้ซื้อ', 170),
  txt('hot_listing', 'Hot Listing', 110, { center: true }),
  { field: 'payment_detail', headerName: 'ช่องทางการชำระเงิน (รายละเอียด)', width: 180, tooltipField: 'payment_detail' },
  txt('instalment_plan', 'แผนการผ่อนชำระ', 140),
  txt('fee_pct', 'ค่าธรรมเนียม (%)', 120, { center: true }),
  { field: 'payout_date', headerName: 'วันที่โอนชำระเงินสำเร็จ', width: 140, valueFormatter: (p) => fmtDate(p.value ?? null) },
  amt('original_price', 'สินค้าราคาปกติ'),
  amt('seller_discount', 'ส่วนลดสินค้าจากผู้ขาย'),
  amt('refund_to_buyer', 'จำนวนเงินที่ทำการคืนให้ผู้ซื้อ'),
  amt('shopee_discount', 'ส่วนลดสินค้าที่ออกโดย Shopee'),
  amt('seller_voucher', 'โค้ดส่วนลดที่ออกโดยผู้ขาย'),
  amt('seller_cojoint_voucher', 'โค้ดส่วนลดร่วมที่ออกโดยผู้ขาย'),
  amt('coins_cashback_seller', 'Coins Cashback ที่สนับสนุนโดยผู้ขาย'),
  amt('coins_cashback_cojoint', 'Coins Cashback ร่วมที่สนับสนุนโดยผู้ขาย'),
  amt('buyer_shipping_fee', 'ค่าจัดส่งที่ชำระโดยผู้ซื้อ'),
  amt('shopee_shipping_subsidy', 'ค่าจัดส่งสินค้าที่ออกโดย Shopee'),
  amt('shopee_paid_shipping_on_behalf', 'ค่าจัดส่งที่ Shopee ชำระโดยชื่อของคุณ'),
  amt('return_shipping_fee', 'ค่าจัดส่งสินค้าคืน'),
  amt('return_shipping_seller', 'ค่าจัดส่งสินค้าคืนผู้ขาย'),
  amt('return_shipping_program', 'โปรแกรมประหยัดค่าจัดส่งคืนสินค้า'),
  amt('ams_commission', 'ค่าคอมมิชชั่น AMS'),
  amt('commission_fee', 'ค่าคอมมิชชั่น'),
  amt('service_fee', 'ค่าบริการ'),
  amt('platform_infra_fee', 'ค่าธรรมเนียมโครงสร้างพื้นฐานแพลตฟอร์ม'),
  amt('free_shipping_program_fee', 'ค่าธรรมเนียม ของโปรแกรมประหยัดค่าจัดส่ง'),
  amt('transaction_fee', 'ค่าธุรกรรมการชำระเงิน'),
  amt('tax', 'ภาษี'),
  amt('ads_escrow_topup', 'ค่าธรรมเนียมเติมเงินโฆษณาจากเงิน Escrow'),
  amt('installation_fee_buyer', 'ค่าบริการติดตั้งที่ชำระโดยผู้ซื้อ'),
  amt('installation_fee_actual', 'ค่าบริการติดตั้งจริงจากผู้ให้บริการ'),
  amt('trade_in_bonus', 'โบนัสส่วนลดเครื่องเก่าแลกใหม่จากผู้ขาย'),
  {
    field: 'total_payout',
    headerName: 'จำนวนเงินทั้งหมดที่โอนแล้ว (฿)',
    width: 170,
    type: 'rightAligned',
    valueFormatter: (p) => fmtAmt(p.value ?? null),
    cellClass: 'font-semibold text-green-700',
  },
  txt('voucher_code', 'โค้ดส่วนลด', 140, { mono: true }),
  amt('lost_compensation', 'ค่าชดเชยที่หายไป'),
  amt('seller_shipping_promo', 'โปรโมชั่นค่าจัดส่งจากผู้ขาย'),
  txt('shipping_provider', 'Shipping provider', 150),
  txt('carrier_name', 'ชื่อผู้ให้บริการขนส่ง', 150),
  amt('refund_to_buyer_return', 'เงินที่คืนไปยังผู้ซื้อ'),
  amt('coins_used_return', 'Shopee Coins ที่ใช้กับสินค้าที่ขอคืน'),
  amt('shopee_voucher_return', 'โค้ดส่วนลด Shopee ที่ใช้กับสินค้าที่ขอคืน'),
  amt('credit_promo_return1', 'โปรโมชั่นบัตรเครดิตที่ใช้กับสินค้าที่ขอคืน 1'),
  amt('credit_promo_return2', 'โปรโมชั่นบัตรเครดิตที่ใช้กับสินค้าที่ขอคืน 2'),
]

/** Long Thai headers wrap instead of being truncated. */
const defaultColDef: Col = { wrapHeaderText: true, autoHeaderHeight: true }

export default function ShopeeTransactionsPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [shopName, setShopName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [orderStartDate, setOrderStartDate] = useState('')
  const [orderEndDate, setOrderEndDate] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [exporting, setExporting] = useState(false)

  async function handleExport() {
    setExporting(true)
    try {
      const res = await api.get('/shopee/transactions', {
        params: {
          search: search || undefined,
          per_page: 50000,
          shop_name: shopName || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          order_start_date: orderStartDate || undefined,
          order_end_date: orderEndDate || undefined,
          payment_method: paymentMethod || undefined,
        },
      })
      const fetchItems = res.data?.data ?? []
      if (fetchItems.length === 0) {
        alert('ไม่พบข้อมูลสำหรับส่งออก')
        return
      }

      const rows = fetchItems.map((item: ShopeeTransaction) => ({
        'ร้านค้า': item.shop_name ?? item.shop_id ?? '',
        'หมายเลขคำสั่งซื้อ': item.order_sn ?? '',
        'รหัสคืนสินค้า': item.return_sn ?? '',
        'ชื่อผู้ใช้ (ผู้ซื้อ)': item.buyer_username ?? '',
        'วันที่ทำการสั่งซื้อ': item.order_date ? new Date(item.order_date).toLocaleDateString('th-TH', { dateStyle: 'short' }) : '—',
        'ช่องทางการชำระเงินของผู้ซื้อ': item.payment_method ?? '',
        'Hot Listing': item.hot_listing ?? '',
        'ช่องทางการชำระเงิน (รายละเอียด)': item.payment_detail ?? '',
        'แผนการผ่อนชำระ': item.instalment_plan ?? '',
        'ค่าธรรมเนียม (%)': item.fee_pct ?? '',
        'วันที่โอนชำระเงินสำเร็จ': item.payout_date ? new Date(item.payout_date).toLocaleDateString('th-TH', { dateStyle: 'short' }) : '—',
        'สินค้าราคาปกติ': item.original_price ?? '',
        'ส่วนลดสินค้าจากผู้ขาย': item.seller_discount ?? '',
        'จำนวนเงินที่ทำการคืนให้ผู้ซื้อ': item.refund_to_buyer ?? '',
        'ส่วนลดสินค้าที่ออกโดย Shopee': item.shopee_discount ?? '',
        'โค้ดส่วนลดที่ออกโดยผู้ขาย': item.seller_voucher ?? '',
        'โค้ดส่วนลดร่วมที่ออกโดยผู้ขาย': item.seller_cojoint_voucher ?? '',
        'Coins Cashback ที่สนับสนุนโดยผู้ขาย': item.coins_cashback_seller ?? '',
        'Coins Cashback ร่วมที่สนับสนุนโดยผู้ขาย': item.coins_cashback_cojoint ?? '',
        'ค่าจัดส่งที่ชำระโดยผู้ซื้อ': item.buyer_shipping_fee ?? '',
        'ค่าจัดส่งสินค้าที่ออกโดย Shopee': item.shopee_shipping_subsidy ?? '',
        'ค่าจัดส่งที่ Shopee ชำระโดยชื่อของคุณ': item.shopee_paid_shipping_on_behalf ?? '',
        'ค่าจัดส่งสินค้าคืน': item.return_shipping_fee ?? '',
        'ค่าจัดส่งสินค้าคืนผู้ขาย': item.return_shipping_seller ?? '',
        'โปรแกรมประหยัดค่าจัดส่งคืนสินค้า': item.return_shipping_program ?? '',
        'ค่าคอมมิชชั่น AMS': item.ams_commission ?? '',
        'ค่าคอมมิชชั่น': item.commission_fee ?? '',
        'ค่าบริการ': item.service_fee ?? '',
        'ค่าธรรมเนียมโครงสร้างพื้นฐานแพลตฟอร์ม': item.platform_infra_fee ?? '',
        'ค่าธรรมเนียม ของโปรแกรมประหยัดค่าจัดส่ง': item.free_shipping_program_fee ?? '',
        'ค่าธุรกรรมการชำระเงิน': item.transaction_fee ?? '',
        'ภาษี': item.tax ?? '',
        'ค่าธรรมเนียมเติมเงินโฆษณาจากเงิน Escrow': item.ads_escrow_topup ?? '',
        'ค่าบริการติดตั้งที่ชำระโดยผู้ซื้อ': item.installation_fee_buyer ?? '',
        'ค่าบริการติดตั้งจริงจากผู้ให้บริการ': item.installation_fee_actual ?? '',
        'โบนัสส่วนลดเครื่องเก่าแลกใหม่จากผู้ขาย': item.trade_in_bonus ?? '',
        'จำนวนเงินทั้งหมดที่โอนแล้ว (฿)': item.total_payout ?? '',
        'โค้ดส่วนลด': item.voucher_code ?? '',
        'ค่าชดเชยที่หายไป': item.lost_compensation ?? '',
        'โปรโมชั่นค่าจัดส่งจากผู้ขาย': item.seller_shipping_promo ?? '',
        'Shipping provider': item.shipping_provider ?? '',
        'ชื่อผู้ให้บริการขนส่ง': item.carrier_name ?? '',
        'เงินที่คืนไปยังผู้ซื้อ': item.refund_to_buyer_return ?? '',
        'Shopee Coins ที่ใช้กับสินค้าที่ขอคืน': item.coins_used_return ?? '',
        'โค้ดส่วนลด Shopee ที่ใช้กับสินค้าที่ขอคืน': item.shopee_voucher_return ?? '',
        'โปรโมชั่นบัตรเครดิตที่ใช้กับสินค้าที่ขอคืน 1': item.credit_promo_return1 ?? '',
        'โปรโมชั่นบัตรเครดิตที่ใช้กับสินค้าที่ขอคืน 2': item.credit_promo_return2 ?? '',
      }))

      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Shopee Transactions')

      const dateStr = new Date().toISOString().slice(0, 10)
      const filename = `shopee-transactions-${dateStr}.xlsx`
      XLSX.writeFile(wb, filename)

      api.post('/audit-logs', {
        action: 'export',
        target_type: 'shopee-transactions',
        target_id: 0,
        target_name: filename,
        payload: {
          row_count: fetchItems.length,
          filters: {
            search: search || null,
            shop_name: shopName || null,
            start_date: startDate || null,
            end_date: endDate || null,
            order_start_date: orderStartDate || null,
            order_end_date: orderEndDate || null,
            payment_method: paymentMethod || null,
          },
        },
      }).catch(() => {})
    } catch (err) {
      console.error('Export failed:', err)
      alert('เกิดข้อผิดพลาดในการส่งออก')
    } finally {
      setExporting(false)
    }
  }

  const { data: shopsData } = useQuery<PaginatedResponse<ShopeeShop>>({
    queryKey: ['shopee-shops-all'],
    queryFn: () => api.get('/shopee/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('shopee-transactions.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<ShopeeTransaction>>({
    queryKey: ['shopee-transactions', search, page, perPage, shopName, startDate, endDate, orderStartDate, orderEndDate, paymentMethod],
    queryFn: () =>
      api.get('/shopee/transactions', {
        params: {
          search, page, per_page: perPage,
          shop_name: shopName || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          order_start_date: orderStartDate || undefined,
          order_end_date: orderEndDate || undefined,
          payment_method: paymentMethod || undefined,
        },
      }).then((r) => r.data),
    enabled: can('shopee-transactions.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('shopee-transactions.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const shops = shopsData?.data ?? []

  const resetFilters = () => {
    setSearch('')
    setShopName('')
    setStartDate('')
    setEndDate('')
    setOrderStartDate('')
    setOrderEndDate('')
    setPaymentMethod('')
    setPage(1)
  }

  const hasFilter = !!(search || shopName || startDate || endDate || orderStartDate || orderEndDate || paymentMethod)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="w-6 h-6 text-orange-500" />
            <h1 className="text-2xl font-bold text-slate-800">รายการธุรกรรม Shopee</h1>
          </div>
          <p className="text-slate-500 text-sm mt-1">
            ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} รายการ
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
            <Workflow className="w-3 h-3" />
            ข้อมูลมาจาก n8n: Shopee: Finance_Income_Payout
          </p>
        </div>

        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors shrink-0"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'กำลังส่งออก...' : 'Export Excel'}
        </button>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Order SN, Buyer Username..."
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

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 whitespace-nowrap">วันที่ payout</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <span className="text-xs text-slate-400">–</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 whitespace-nowrap">วันที่สั่งซื้อ</span>
          <input
            type="date"
            value={orderStartDate}
            onChange={(e) => { setOrderStartDate(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <span className="text-xs text-slate-400">–</span>
          <input
            type="date"
            value={orderEndDate}
            onChange={(e) => { setOrderEndDate(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <input
          value={paymentMethod}
          onChange={(e) => { setPaymentMethod(e.target.value); setPage(1) }}
          placeholder="วิธีชำระเงิน"
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 min-w-[160px]"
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
        <DataGrid<ShopeeTransaction>
          rowData={data?.data ?? []}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบรายการธุรกรรม</span>'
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
        ข้อมูลดึงจาก Shopee Income Payout Report · แสดงผลตามลำดับคอลัมน์ของ Excel
      </p>
    </div>
  )
}

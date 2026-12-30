'use client'

import api from '@/lib/api'
import { TikTokTransaction, TikTokShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, Receipt, ExternalLink, Download, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import * as XLSX from 'xlsx'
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

const PAYMENT_STATUS_COLORS: Record<string, string> = {
  SUCCESS:    'bg-green-100 text-green-700',
  FAILED:     'bg-red-100 text-red-700',
  PROCESSING: 'bg-yellow-100 text-yellow-700',
  CANCELLED:  'bg-slate-100 text-slate-600',
}

function PaymentStatusBadge({ value }: ICellRendererParams<TikTokTransaction, TikTokTransaction['payment_status']>) {
  if (!value) return <span className="text-slate-300">—</span>
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PAYMENT_STATUS_COLORS[value] ?? 'bg-slate-100 text-slate-600'}`}>
      {value}
    </span>
  )
}

type Col = ColDef<TikTokTransaction>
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

/** Date-time column formatted as th-TH short date + time. */
const dt = (field: Field, headerName: string): Col => ({
  field,
  headerName,
  width: 150,
  valueFormatter: (p) => fmtDateTime((p.value as string | null) ?? null),
})

const columnDefs: Col[] = [
  { field: 'shop_name', headerName: 'ร้านค้า', pinned: 'left', width: 160, cellClass: 'font-medium text-slate-800' },
  { field: 'order_id', headerName: 'หมายเลขคำสั่งซื้อ/การปรับ', pinned: 'left', width: 180, cellClass: 'font-mono text-blue-700' },
  { field: 'transaction_type', headerName: 'ประเภทธุรกรรม', width: 160, tooltipField: 'transaction_type' },
  dt('order_create_time', 'เวลาที่สร้างคำสั่งซื้อ'),
  dt('order_paid_time', 'เวลาที่ชำระคำสั่งซื้อ'),
  txt('currency', 'สกุลเงิน', 100, { center: true }),
  amt('total_payment_amount', 'จำนวนเงินที่ชำระทั้งหมด'),
  amt('revenue_amount', 'รายได้รวม'),
  amt('product_amount_after_seller_discount', 'ยอดรวมค่าสินค้าหลังหักส่วนลดจากผู้ขาย'),
  amt('product_amount_before_discount', 'ยอดรวมค่าสินค้าก่อนหักส่วนลด'),
  amt('seller_discount', 'ส่วนลดจากร้านค้า'),
  amt('refund_after_seller_discount', 'ยอดรวมเงินคืนหลังหักส่วนลดจากร้านค้า'),
  amt('refund_before_seller_discount', 'ยอดรวมเงินคืนก่อนหักส่วนลดจากร้านค้า'),
  amt('refund_seller_discount', 'เงินคืนจากส่วนลดร้านค้า'),
  amt('total_fee', 'ค่าธรรมเนียมทั้งหมด'),
  amt('order_fee', 'ค่าธรรมเนียมคำสั่งซื้อ'),
  amt('tiktok_commission', 'ค่าคอมมิชชั่น TikTok Shop'),
  amt('credit_card_installment', 'การผ่อนชำระด้วยบัตรเครดิต'),
  amt('seller_shipping_cost', 'ยอดรวมค่าจัดส่งที่ร้านค้าจ่ายจริง'),
  amt('actual_shipping_fee', 'ค่าธรรมเนียมการจัดส่งจริง'),
  amt('platform_shipping_discount', 'ส่วนลดค่าจัดส่งจากแพลตฟอร์ม'),
  amt('customer_shipping_fee', 'ค่าธรรมเนียมการจัดส่งของลูกค้า'),
  amt('return_shipping_fee', 'ค่าจัดส่งสินค้าคืนตามจริง'),
  amt('shipping_refund', 'เงินคืนสำหรับค่าจัดส่ง'),
  amt('shipping_subsidy', 'เงินสนับสนุนการจัดส่ง'),
  amt('exchange_shipping_fee', 'ค่าจัดส่งสินค้าที่แลกเปลี่ยน'),
  amt('replacement_shipping_fee', 'ค่าจัดส่งสินค้าทดแทน'),
  amt('affiliate_commission', 'ค่าคอมมิชชั่นแอฟฟิลิเอต'),
  amt('non_affiliate_commission_before_pit', 'ค่าคอมมิชชั่นไม่ใช่แอฟฟิลิเอต (ก่อน PIT)'),
  amt('affiliate_commission_pit', 'PIT จากคอมมิชชั่นแอฟฟิลิเอต'),
  amt('affiliate_partner_commission', 'ค่าคอมมิชชั่นพาร์ทเนอร์แอฟฟิลิเอต'),
  amt('affiliate_shop_ads_commission', 'ค่าคอมมิชชั่นโฆษณาร้านค้าแอฟฟิลิเอต'),
  amt('affiliate_shop_ads_commission_before_pit', 'ค่าคอมมิชชั่นโฆษณาแอฟฟิลิเอต (ก่อน PIT)'),
  amt('affiliate_shop_ads_commission_pit', 'PIT จากค่าคอมมิชชั่นโฆษณาแอฟฟิลิเอต'),
  amt('affiliate_commission_deposit', 'เงินมัดจำค่าคอมมิชชั่นแอฟฟิลิเอต'),
  amt('affiliate_commission_refund', 'การคืนเงินค่าคอมมิชชั่นแอฟฟิลิเอต'),
  amt('affiliate_partner_shop_ads_commission', 'ค่าคอมมิชชั่นโฆษณาร้านค้าพาร์ทเนอร์'),
  amt('sfp_service_fee', 'ค่าธรรมเนียม SFP'),
  amt('bonus_refund_service_fee', 'ค่าธรรมเนียมคืนเงินโบนัส'),
  amt('live_coupon_service_fee', 'ค่าบริการคูปองไลฟ์คุ้ม'),
  amt('xtra_coupon_service_fee', 'ค่าบริการคูปอง Xtra'),
  amt('eams_program_fee', 'ค่าบริการ EAMS'),
  amt('flash_sale_service_fee', 'ค่าบริการแฟลชเซล'),
  amt('paylater_fee', 'ค่าธรรมเนียม PayLater'),
  amt('shop_growth_support_fee', 'ค่าธรรมเนียมสนับสนุนการเติบโต'),
  amt('infrastructure_fee', 'ค่าธรรมเนียมโครงสร้างพื้นฐาน'),
  amt('campaign_resource_fee', 'ค่าทรัพยากรแคมเปญ'),
  amt('preorder_fee', 'ค่าธรรมเนียมพรีออเดอร์'),
  amt('gmv_max_coupon', 'คูปอง GMV Max'),
  amt('gmv_max_coupon_sales_tax', 'ภาษีการขายคูปอง GMV Max'),
  amt('gmv_max_ads_fee', 'ค่าโฆษณา GMV Max'),
  amt('adjustment_amount', 'จำนวนการปรับยอด'),
  txt('related_order_id', 'หมายเลขคำสั่งซื้อที่เกี่ยวข้อง', 170, { mono: true }),
  amt('customer_payment', 'การชำระเงินของลูกค้า'),
  amt('customer_refund', 'การคืนเงินจากลูกค้า'),
  amt('seller_joint_coupon', 'คูปองส่วนลดร่วมของผู้ขาย'),
  amt('seller_joint_coupon_refund', 'การคืนเงินคูปองส่วนลดร่วมผู้ขาย'),
  amt('platform_discount', 'ส่วนลดจากแพลตฟอร์ม'),
  amt('platform_discount_refund', 'การคืนเงินส่วนลดจากแพลตฟอร์ม'),
  amt('platform_joint_coupon', 'คูปองส่วนลดร่วมของแพลตฟอร์ม'),
  amt('platform_joint_coupon_refund', 'การคืนเงินคูปองส่วนลดร่วมแพลตฟอร์ม'),
  amt('seller_shipping_discount', 'ส่วนลดค่าจัดส่งจากร้านค้า'),
  amt('estimated_parcel_weight', 'น้ำหนักพัสดุโดยประมาณ'),
  amt('charged_weight', 'น้ำหนักที่เรียกเก็บเงิน'),
  { field: 'product_details', headerName: 'รายละเอียดสินค้าที่ขายได้', width: 220, tooltipField: 'product_details', cellClass: 'text-slate-500' },
  txt('customer_bank', 'ธนาคารของลูกค้า', 150),
  { field: 'statement_id', headerName: 'หมายเลขใบแจ้งยอด', width: 170, cellClass: 'font-mono text-slate-600' },
  { field: 'payment_id', headerName: 'หมายเลขการชำระเงิน', width: 170, cellClass: 'font-mono text-slate-600' },
  { field: 'payment_status', headerName: 'สถานะการชำระเงิน', width: 140, cellClass: 'text-center', cellRenderer: PaymentStatusBadge },
  dt('payment_time', 'เวลาที่ชำระเงิน'),
  dt('statement_time', 'เวลาของใบแจ้งยอด'),
  amt('net_sales_amount', 'ยอดขายสุทธิ'),
  amt('fee_amount', 'ค่าธรรมเนียมรวมใบแจ้งยอด'),
  {
    field: 'settlement_amount',
    headerName: 'ยอดเงินสุทธิ (Settlement)',
    width: 170,
    type: 'rightAligned',
    valueFormatter: (p) => fmtAmt(p.value ?? null),
    cellClass: 'font-semibold text-green-700',
  },
  amt('shipping_cost_amount', 'ค่าจัดส่งรวมใบแจ้งยอด'),
]

/** Long Thai headers wrap instead of being truncated. */
const defaultColDef: Col = { wrapHeaderText: true, autoHeaderHeight: true }

export default function TikTokTransactionsPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [shopName, setShopName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [txType, setTxType] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('')
  const [exporting, setExporting] = useState(false)

  async function handleExport() {
    setExporting(true)
    try {
      const res = await api.get('/tiktok/transactions', {
        params: {
          search: search || undefined,
          per_page: 50000,
          shop_name: shopName || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          transaction_type: txType || undefined,
          payment_status: paymentStatus || undefined,
        },
      })
      const fetchItems = res.data?.data ?? []
      if (fetchItems.length === 0) {
        alert('ไม่พบข้อมูลสำหรับส่งออก')
        return
      }

      const rows = fetchItems.map((item: TikTokTransaction) => ({
        'ร้านค้า': item.shop_name ?? item.seller_id ?? '',
        'หมายเลขคำสั่งซื้อ/การปรับ': item.order_id ?? '',
        'ประเภทธุรกรรม': item.transaction_type ?? '',
        'เวลาที่สร้างคำสั่งซื้อ': item.order_create_time ? new Date(item.order_create_time).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '—',
        'เวลาที่ชำระคำสั่งซื้อ': item.order_paid_time ? new Date(item.order_paid_time).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '—',
        'สกุลเงิน': item.currency ?? '',
        'จำนวนเงินที่ชำระทั้งหมด': item.total_payment_amount ?? '',
        'รายได้รวม': item.revenue_amount ?? '',
        'ยอดรวมค่าสินค้าหลังหักส่วนลดจากผู้ขาย': item.product_amount_after_seller_discount ?? '',
        'ยอดรวมค่าสินค้าก่อนหักส่วนลด': item.product_amount_before_discount ?? '',
        'ส่วนลดจากร้านค้า': item.seller_discount ?? '',
        'ยอดรวมเงินคืนหลังหักส่วนลดจากร้านค้า': item.refund_after_seller_discount ?? '',
        'ยอดรวมเงินคืนก่อนหักส่วนลดจากร้านค้า': item.refund_before_seller_discount ?? '',
        'เงินคืนจากส่วนลดร้านค้า': item.refund_seller_discount ?? '',
        'ค่าธรรมเนียมทั้งหมด': item.total_fee ?? '',
        'ค่าธรรมเนียมคำสั่งซื้อ': item.order_fee ?? '',
        'ค่าคอมมิชชั่น TikTok Shop': item.tiktok_commission ?? '',
        'การผ่อนชำระด้วยบัตรเครดิต': item.credit_card_installment ?? '',
        'ยอดรวมค่าจัดส่งที่ร้านค้าจ่ายจริง': item.seller_shipping_cost ?? '',
        'ค่าธรรมเนียมการจัดส่งจริง': item.actual_shipping_fee ?? '',
        'ส่วนลดค่าจัดส่งจากแพลตฟอร์ม': item.platform_shipping_discount ?? '',
        'ค่าธรรมเนียมการจัดส่งของลูกค้า': item.customer_shipping_fee ?? '',
        'ค่าจัดส่งสินค้าคืนตามจริง': item.return_shipping_fee ?? '',
        'เงินคืนสำหรับค่าจัดส่ง': item.shipping_refund ?? '',
        'เงินสนับสนุนการจัดส่ง': item.shipping_subsidy ?? '',
        'ค่าจัดส่งสินค้าที่แลกเปลี่ยน': item.exchange_shipping_fee ?? '',
        'ค่าจัดส่งสินค้าทดแทน': item.replacement_shipping_fee ?? '',
        'ค่าคอมมิชชั่นแอฟฟิลิเอต': item.affiliate_commission ?? '',
        'ค่าคอมมิชชั่นไม่ใช่แอฟฟิลิเอต (ก่อน PIT)': item.non_affiliate_commission_before_pit ?? '',
        'PIT จากคอมมิชชั่นแอฟฟิลิเอต': item.affiliate_commission_pit ?? '',
        'ค่าคอมมิชชั่นพาร์ทเนอร์แอฟฟิลิเอต': item.affiliate_partner_commission ?? '',
        'ค่าคอมมิชชั่นโฆษณาร้านค้าแอฟฟิลิเอต': item.affiliate_shop_ads_commission ?? '',
        'ค่าคอมมิชชั่นโฆษณาแอฟฟิลิเอต (ก่อน PIT)': item.affiliate_shop_ads_commission_before_pit ?? '',
        'PIT จากค่าคอมมิชชั่นโฆษณาแอฟฟิลิเอต': item.affiliate_shop_ads_commission_pit ?? '',
        'เงินมัดจำค่าคอมมิชชั่นแอฟฟิลิเอต': item.affiliate_commission_deposit ?? '',
        'การคืนเงินค่าคอมมิชชั่นแอฟฟิลิเอต': item.affiliate_commission_refund ?? '',
        'ค่าคอมมิชชั่นโฆษณาร้านค้าพาร์ทเนอร์': item.affiliate_partner_shop_ads_commission ?? '',
        'ค่าธรรมเนียม SFP': item.sfp_service_fee ?? '',
        'ค่าธรรมเนียมคืนเงินโบนัส': item.bonus_refund_service_fee ?? '',
        'ค่าบริการคูปองไลฟ์คุ้ม': item.live_coupon_service_fee ?? '',
        'ค่าบริการคูปอง Xtra': item.xtra_coupon_service_fee ?? '',
        'ค่าบริการ EAMS': item.eams_program_fee ?? '',
        'ค่าบริการแฟลชเซล': item.flash_sale_service_fee ?? '',
        'ค่าธรรมเนียม PayLater': item.paylater_fee ?? '',
        'ค่าธรรมเนียมสนับสนุนการเติบโต': item.shop_growth_support_fee ?? '',
        'ค่าธรรมเนียมโครงสร้างพื้นฐาน': item.infrastructure_fee ?? '',
        'ค่าทรัพยากรแคมเปญ': item.campaign_resource_fee ?? '',
        'ค่าธรรมเนียมพรีออเดอร์': item.preorder_fee ?? '',
        'คูปอง GMV Max': item.gmv_max_coupon ?? '',
        'ภาษีการขายคูปอง GMV Max': item.gmv_max_coupon_sales_tax ?? '',
        'ค่าโฆษณา GMV Max': item.gmv_max_ads_fee ?? '',
        'จำนวนการปรับยอด': item.adjustment_amount ?? '',
        'หมายเลขคำสั่งซื้อที่เกี่ยวข้อง': item.related_order_id ?? '',
        'การชำระเงินของลูกค้า': item.customer_payment ?? '',
        'การคืนเงินจากลูกค้า': item.customer_refund ?? '',
        'คูปองส่วนลดร่วมของผู้ขาย': item.seller_joint_coupon ?? '',
        'การคืนเงินคูปองส่วนลดร่วมผู้ขาย': item.seller_joint_coupon_refund ?? '',
        'ส่วนลดจากแพลตฟอร์ม': item.platform_discount ?? '',
        'การคืนเงินส่วนลดจากแพลตฟอร์ม': item.platform_discount_refund ?? '',
        'คูปองส่วนลดร่วมของแพลตฟอร์ม': item.platform_joint_coupon ?? '',
        'การคืนเงินคูปองส่วนลดร่วมแพลตฟอร์ม': item.platform_joint_coupon_refund ?? '',
        'ส่วนลดค่าจัดส่งจากร้านค้า': item.seller_shipping_discount ?? '',
        'น้ำหนักพัสดุโดยประมาณ': item.estimated_parcel_weight ?? '',
        'น้ำหนักที่เรียกเก็บเงิน': item.charged_weight ?? '',
        'รายละเอียดสินค้าที่ขายได้': item.product_details ?? '',
        'ธนาคารของลูกค้า': item.customer_bank ?? '',
        'หมายเลขใบแจ้งยอด': item.statement_id ?? '',
        'หมายเลขการชำระเงิน': item.payment_id ?? '',
        'สถานะการชำระเงิน': item.payment_status ?? '',
        'เวลาที่ชำระเงิน': item.payment_time ? new Date(item.payment_time).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '—',
        'เวลาของใบแจ้งยอด': item.statement_time ? new Date(item.statement_time).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '—',
        'ยอดขายสุทธิ': item.net_sales_amount ?? '',
        'ค่าธรรมเนียมรวมใบแจ้งยอด': item.fee_amount ?? '',
        'ยอดเงินสุทธิ (Settlement)': item.settlement_amount ?? '',
        'ค่าจัดส่งรวมใบแจ้งยอด': item.shipping_cost_amount ?? '',
      }))

      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'TikTok Transactions')

      const dateStr = new Date().toISOString().slice(0, 10)
      const filename = `tiktok-transactions-${dateStr}.xlsx`
      XLSX.writeFile(wb, filename)

      api.post('/audit-logs', {
        action: 'export',
        target_type: 'tiktok-transactions',
        target_id: 0,
        target_name: filename,
        payload: {
          row_count: fetchItems.length,
          filters: {
            search: search || null,
            shop_name: shopName || null,
            start_date: startDate || null,
            end_date: endDate || null,
            transaction_type: txType || null,
            payment_status: paymentStatus || null,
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

  const { data: shopsData } = useQuery<PaginatedResponse<TikTokShop>>({
    queryKey: ['tiktok-shops-all'],
    queryFn: () => api.get('/tiktok/shops', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('tiktok-transactions.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<TikTokTransaction>>({
    queryKey: ['tiktok-transactions', search, page, perPage, shopName, startDate, endDate, txType, paymentStatus],
    queryFn: () =>
      api.get('/tiktok/transactions', {
        params: {
          search: search || undefined,
          page,
          per_page: perPage,
          shop_name: shopName || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          transaction_type: txType || undefined,
          payment_status: paymentStatus || undefined,
        },
      }).then((r) => r.data),
    enabled: can('tiktok-transactions.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('tiktok-transactions.view')) {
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
    setTxType('')
    setPaymentStatus('')
    setPage(1)
  }

  const hasFilter = !!(search || shopName || startDate || endDate || txType || paymentStatus)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="w-6 h-6 text-rose-500" />
            <h1 className="text-2xl font-bold text-slate-800">รายการธุรกรรม TikTok</h1>
          </div>
          <p className="text-slate-500 text-sm mt-1">
            ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} รายการ
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
            <Workflow className="w-3 h-3" />
            ข้อมูลมาจาก n8n: Tiktok: Finance_Transactions
          </p>
        </div>

        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors shrink-0"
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
            placeholder="Order ID, Payment ID, Statement ID, สินค้า..."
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

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 whitespace-nowrap">เวลาชำระ</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
          <span className="text-xs text-slate-400">–</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1) }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <input
          value={txType}
          onChange={(e) => { setTxType(e.target.value); setPage(1) }}
          placeholder="ประเภทธุรกรรม..."
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 min-w-[160px]"
        />

        <select
          value={paymentStatus}
          onChange={(e) => { setPaymentStatus(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
        >
          <option value="">ทุกสถานะ</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="FAILED">FAILED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>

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
        <DataGrid<TikTokTransaction>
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
        ข้อมูลดึงจาก TikTok Shop Finance · แสดงผลตามลำดับคอลัมน์ของ Excel
      </p>
    </div>
  )
}

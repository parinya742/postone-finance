'use client'

import api from '@/lib/api'
import { LazadaOrder, LazadaOrderFile, LazadaOrderSummary, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Suspense, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Download, X, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'
import { StatusBadge, SapInput, inputCls, ErpNoAccess } from '@/components/erp'

const SOURCE_NOTE = 'ข้อมูลมาจาก n8n: Lazada Export Orders (Cookies)'

type Num = string | number | null
type Options = { shops: { short_code: string; shop_name: string | null }[]; statuses: string[]; pay_methods: string[] }

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtDateTime = (d: string | null) =>
  d ? new Date(d).toLocaleString('th-TH', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'

const fmtAmt = (n: Num) =>
  n == null || n === '' ? '—' : Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fmtInt = (n: Num) => (n == null || n === '' ? '—' : Number(n).toLocaleString('th-TH'))

// ── Status ────────────────────────────────────────────────────────────────────

// keys are lower-case; Lazada mixes "packed" and "Package Returned"
const ORDER_STATUS_LABELS: Record<string, string> = {
  unpaid: 'ยังไม่ชำระ', pending: 'รอดำเนินการ', confirmed: 'ยืนยันแล้ว', packed: 'แพ็คแล้ว',
  shipped: 'จัดส่งแล้ว', delivered: 'ส่งถึงแล้ว', canceled: 'ยกเลิก', returned: 'คืนสินค้า',
  'package returned': 'พัสดุตีกลับ', 'lost by 3pl': 'ขนส่งทำหาย',
}
const ORDER_STATUS_COLORS: Record<string, string> = {
  unpaid: 'bg-[#F5F5F5] text-[#6A6D70] border-[#D9D9D9]',
  pending: 'bg-[#FEF7F1] text-[#C44500] border-[#E9730C]/40',
  confirmed: 'bg-[#EBF5FE] text-[#0057B8] border-[#0070F2]/40',
  packed: 'bg-[#EBF5FE] text-[#0057B8] border-[#0070F2]/40',
  shipped: 'bg-[#EBF5FE] text-[#0070F2] border-[#0070F2]/40',
  delivered: 'bg-[#F1FAF4] text-[#107E3E] border-[#107E3E]/40',
  canceled: 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
  returned: 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
  'package returned': 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
  'lost by 3pl': 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
}

function OrderStatus({ status }: { status: string | null }) {
  const key = status?.toLowerCase() ?? null
  return (
    <StatusBadge
      value={key}
      colorMap={ORDER_STATUS_COLORS}
      labels={key && !ORDER_STATUS_LABELS[key] ? { [key]: status! } : ORDER_STATUS_LABELS}
    />
  )
}

const FILE_STATUS_COLORS: Record<string, string> = {
  completed: 'bg-[#F1FAF4] text-[#107E3E] border-[#107E3E]/40',
  failed: 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
  error: 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
  processing: 'bg-[#EBF5FE] text-[#0070F2] border-[#0070F2]/40',
  pending: 'bg-[#FEF7F1] text-[#C44500] border-[#E9730C]/40',
}
const FILE_STATUS_LABELS: Record<string, string> = {
  completed: 'สำเร็จ', failed: 'ล้มเหลว', error: 'ผิดพลาด', processing: 'กำลังทำ', pending: 'รอ',
}

// ── Order cells ───────────────────────────────────────────────────────────────

type OrderCell = ICellRendererParams<LazadaOrder>

function Amount({ value, strong }: { value: Num; strong?: boolean }) {
  if (value == null || value === '') return <span className="text-[#D9D9D9]">—</span>
  const n = Number(value)
  return <span className={`tabular-nums ${strong ? 'font-semibold' : ''} ${n < 0 ? 'text-[#BB0000]' : 'text-[#32363A]'}`}>{fmtAmt(n)}</span>
}

const AmountRenderer = ({ value }: ICellRendererParams<LazadaOrder, Num>) => <Amount value={value ?? null} />

function ItemRenderer({ data }: OrderCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <div className="truncate text-[#32363A]" title={data.item_name ?? ''}>{data.item_name ?? '—'}</div>
      {data.variation && <div className="truncate text-[10px] text-[#6A6D70]" title={data.variation}>{data.variation}</div>}
    </div>
  )
}

function ShippingRenderer({ data }: OrderCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <div className="text-[#32363A]">{data.shipping_provider ?? '—'}</div>
      {data.tracking_code && <div className="font-mono text-[10px] text-[#6A6D70]">{data.tracking_code}</div>}
    </div>
  )
}

const amountComparator = (a: Num, b: Num) => Number(a ?? 0) - Number(b ?? 0)

const ORDER_COLUMNS: ColDef<LazadaOrder>[] = [
  { field: 'create_time', headerName: 'วันที่สั่ง', width: 140, cellClass: 'text-[#6A6D70] tabular-nums', valueFormatter: (p) => fmtDateTime(p.value ?? null) },
  { field: 'order_number', headerName: 'Order No.', width: 160, pinned: 'left', cellClass: 'font-mono text-[#0064D9]' },
  { field: 'status', headerName: 'สถานะ', width: 120, cellRenderer: ({ value }: ICellRendererParams<LazadaOrder, string | null>) => <OrderStatus status={value ?? null} /> },
  { field: 'item_name', headerName: 'สินค้า', width: 280, autoHeight: true, cellRenderer: ItemRenderer },
  { field: 'seller_sku', headerName: 'Seller SKU', width: 110, cellClass: 'font-mono text-[#6A6D70]' },
  { field: 'unit_price', headerName: 'ราคา (฿)', width: 110, type: 'rightAligned', comparator: amountComparator, cellRenderer: AmountRenderer },
  { field: 'seller_discount_total', headerName: 'ส่วนลดร้าน (฿)', width: 120, type: 'rightAligned', comparator: amountComparator, cellRenderer: AmountRenderer },
  { field: 'platform_discount_total', headerName: 'ส่วนลด Lazada (฿)', width: 130, type: 'rightAligned', comparator: amountComparator, cellRenderer: AmountRenderer },
  { field: 'shipping_fee', headerName: 'ค่าส่ง (฿)', width: 100, type: 'rightAligned', comparator: amountComparator, cellRenderer: AmountRenderer },
  { field: 'paid_price', headerName: 'ลูกค้าจ่าย (฿)', width: 120, type: 'rightAligned', comparator: amountComparator, cellRenderer: ({ value }: ICellRendererParams<LazadaOrder, Num>) => <Amount value={value ?? null} strong /> },
  { field: 'pay_method', headerName: 'ชำระเงิน', width: 120, cellClass: 'text-[#6A6D70]' },
  { field: 'shipping_provider', headerName: 'ขนส่ง / Tracking', width: 170, autoHeight: true, cellRenderer: ShippingRenderer },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 160, cellClass: 'text-[#6A6D70]', tooltipField: 'shop_name' },
  { field: 'file_name', headerName: 'ไฟล์ต้นทาง', width: 200, cellClass: 'font-mono text-[10px] text-[#6A6D70]', tooltipField: 'file_name' },
]

// ── File cells ────────────────────────────────────────────────────────────────

type FileCell = ICellRendererParams<LazadaOrderFile>

function FileShopRenderer({ data }: FileCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <span className="font-semibold text-[#32363A]">{data.shop_name ?? '—'}</span>
      {data.short_code && <span className="block font-mono text-[10px] text-[#0064D9] mt-0.5">{data.short_code}</span>}
    </div>
  )
}

function LinesRenderer({ data }: FileCell) {
  if (!data) return null
  const mismatch = data.row_count != null && data.row_count !== data.stored_line_count
  return (
    <span className={`tabular-nums ${mismatch ? 'text-[#BB0000] font-semibold' : 'font-semibold'}`}
      title={mismatch ? `ไฟล์มี ${fmtInt(data.row_count)} แถว แต่บันทึกในระบบ ${fmtInt(data.stored_line_count)} แถว` : undefined}>
      {fmtInt(data.stored_line_count)}{mismatch ? ` / ${fmtInt(data.row_count)}` : ''}
    </span>
  )
}

function buildFileColumns(onOpenOrders: (f: LazadaOrderFile) => void): ColDef<LazadaOrderFile>[] {
  return [
    { field: 'id', headerName: 'ID', width: 70, cellClass: 'text-center font-mono text-[10px] text-[#6A6D70]' },
    { field: 'shop_name', headerName: 'ร้านค้า', width: 170, autoHeight: true, cellRenderer: FileShopRenderer },
    { field: 'file_name', headerName: 'ชื่อไฟล์', width: 300, pinned: 'left', cellClass: 'font-mono text-[10px]', tooltipField: 'file_name' },
    {
      colId: 'range', headerName: 'ช่วงวันที่สั่งซื้อ', width: 180, valueGetter: (p) => p.data?.start_date ?? null,
      cellRenderer: ({ data }: FileCell) => data?.start_date
        ? <span className="font-mono text-[10px] text-[#6A6D70] whitespace-nowrap">{data.start_date} → {data.end_date ?? '…'}</span>
        : <span className="text-[#D9D9D9]">—</span>,
    },
    { field: 'order_count', headerName: 'คำสั่งซื้อ', width: 100, type: 'rightAligned', cellClass: 'tabular-nums', valueFormatter: (p) => fmtInt(p.value ?? null) },
    { field: 'stored_line_count', headerName: 'รายการสินค้า', width: 120, type: 'rightAligned', cellRenderer: LinesRenderer },
    {
      field: 'status', headerName: 'สถานะ', width: 100, cellClass: 'text-center',
      cellRenderer: ({ data }: FileCell) => data ? (
        <span title={data.error_msg ?? undefined}>
          <StatusBadge value={data.status?.toLowerCase() ?? null} colorMap={FILE_STATUS_COLORS} labels={FILE_STATUS_LABELS} />
        </span>
      ) : null,
    },
    { field: 'task_id', headerName: 'Task ID', width: 110, cellClass: 'font-mono text-[10px] text-[#6A6D70]' },
    { field: 'created_at', headerName: 'ดึงข้อมูลเมื่อ', width: 150, cellClass: 'text-[#6A6D70]', valueFormatter: (p) => fmtDateTime(p.value ?? null) },
    {
      colId: 'actions', headerName: '', width: 130, pinned: 'right', sortable: false, resizable: false,
      cellRenderer: ({ data }: FileCell) => data ? (
        <div className="flex items-center justify-end gap-1 h-full">
          <button onClick={() => onOpenOrders(data)} className="px-2 py-0.5 text-[11px] text-[#0070F2] hover:bg-[#EBF5FB] rounded">ดูรายการ</button>
          {data.s3_url && (
            <a href={data.s3_url} target="_blank" rel="noopener noreferrer" title="ดาวน์โหลดไฟล์ Excel"
              className="inline-flex items-center justify-center w-6 h-6 rounded text-[#6A6D70] hover:text-[#0070F2] hover:bg-[#EBF5FB]">
              <Download className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      ) : null,
    },
  ]
}

// ── Detail drawer ─────────────────────────────────────────────────────────────

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 border-b border-[#F5F5F5] last:border-0">
      <span className="text-[#6A6D70] text-xs shrink-0">{label}</span>
      <span className="text-[#32363A] text-xs text-right break-all">{children ?? '—'}</span>
    </div>
  )
}

function OrderDetail({ item, onClose }: { item: LazadaOrder; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="w-full max-w-md h-full bg-white shadow-xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-[#D9D9D9] px-5 py-4 flex items-start justify-between">
          <div>
            <p className="text-[10px] text-[#6A6D70] uppercase tracking-wide">Order No.</p>
            <p className="font-mono text-sm font-semibold text-[#0064D9]">{item.order_number}</p>
            <div className="mt-1 flex items-center gap-2">
              <OrderStatus status={item.status} />
              <span className="text-[10px] text-[#6A6D70] font-mono">Item {item.order_item_id}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-[#6A6D70] hover:text-[#32363A] hover:bg-[#F5F5F5] rounded"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-5">
          <section>
            <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">สินค้า</h3>
            <Row label="ชื่อสินค้า">{item.item_name}</Row>
            <Row label="ตัวเลือก">{item.variation}</Row>
            <Row label="Seller SKU">{item.seller_sku}</Row>
            <Row label="Lazada SKU">{item.lazada_sku}</Row>
            <Row label="ประเภทคำสั่งซื้อ">{item.order_type}</Row>
            {item.bundle_id && <Row label="Bundle">{item.bundle_id}</Row>}
          </section>

          <section>
            <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">ยอดเงิน (฿)</h3>
            <Row label="ราคาสินค้า">{fmtAmt(item.unit_price)}</Row>
            <Row label="ส่วนลดร้าน">{fmtAmt(item.seller_discount_total)}</Row>
            <Row label="ส่วนลด Lazada">{fmtAmt(item.platform_discount_total)}</Row>
            <Row label="ส่วนลด Bundle">{fmtAmt(item.bundle_discount)}</Row>
            <Row label="Wallet Credit">{fmtAmt(item.wallet_credit)}</Row>
            <Row label="ค่าส่ง">{fmtAmt(item.shipping_fee)}</Row>
            <Row label="ลูกค้าจ่าย"><span className="font-semibold">{fmtAmt(item.paid_price)}</span></Row>
            <Row label="คืนเงิน">{fmtAmt(item.refund_amount)}</Row>
            <Row label="วิธีชำระเงิน">{item.pay_method}</Row>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">เวลา</h3>
            <Row label="สั่งซื้อ">{fmtDateTime(item.create_time)}</Row>
            <Row label="อัปเดตล่าสุด">{fmtDateTime(item.update_time)}</Row>
            <Row label="กำหนดพร้อมส่ง (RTS SLA)">{fmtDateTime(item.rts_sla)}</Row>
            <Row label="กำหนดส่งถึง (TTS SLA)">{fmtDateTime(item.tts_sla)}</Row>
            <Row label="สัญญาจัดส่ง">{fmtDateTime(item.promised_shipping_time)}</Row>
            <Row label="ส่งถึงแล้ว">{fmtDateTime(item.delivered_date)}</Row>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">การจัดส่ง</h3>
            <Row label="ขนส่ง">{item.shipping_provider}</Row>
            <Row label="Tracking">{item.tracking_code}</Row>
            <Row label="First Mile">{[item.shipping_provider_fm, item.tracking_code_fm].filter(Boolean).join(' · ') || null}</Row>
            <Row label="ประเภทจัดส่ง">{[item.delivery_type, item.shipment_type_name].filter(Boolean).join(' · ') || null}</Row>
            <Row label="ปลายทาง">{[item.shipping_city, item.shipping_post_code, item.shipping_country].filter(Boolean).join(' ') || null}</Row>
            {item.buyer_failed_delivery_reason && <Row label="ส่งไม่สำเร็จ">{item.buyer_failed_delivery_reason}</Row>}
          </section>

          <section>
            <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">อื่น ๆ</h3>
            <Row label="ต้องการใบกำกับภาษี">{item.invoice_required}</Row>
            <Row label="เลขใบกำกับ">{item.invoice_number}</Row>
            <Row label="Guarantee">{item.guarantee}</Row>
            <Row label="หมายเหตุผู้ขาย">{item.seller_note}</Row>
            <Row label="ร้านค้า">{item.shop_name ? `${item.shop_name} (${item.short_code})` : item.short_code}</Row>
            <Row label="ไฟล์ต้นทาง">
              {item.file_url
                ? <a href={item.file_url} target="_blank" rel="noopener noreferrer" className="text-[#0070F2] hover:underline font-mono">{item.file_name}</a>
                : item.file_name}
            </Row>
            <Row label="ซิงก์เมื่อ">{fmtDateTime(item.synced_at)}</Row>
          </section>
        </div>
      </div>
    </div>
  )
}

// ── Summary ───────────────────────────────────────────────────────────────────

function SummaryBar({ s, loading }: { s?: LazadaOrderSummary; loading: boolean }) {
  const cells: [string, React.ReactNode][] = [
    ['คำสั่งซื้อ', fmtInt(s?.order_count ?? null)],
    ['รายการสินค้า', fmtInt(s?.line_count ?? null)],
    ['ราคาสินค้ารวม', fmtAmt(s?.unit_price ?? null)],
    ['ส่วนลดร้าน', <Amount key="sd" value={s?.seller_discount ?? null} />],
    ['ส่วนลด Lazada', <Amount key="pd" value={s?.platform_discount ?? null} />],
    ['ค่าส่ง', fmtAmt(s?.shipping_fee ?? null)],
    ['ลูกค้าจ่ายรวม', <span key="pp" className="text-[#107E3E]">{fmtAmt(s?.paid_price ?? null)}</span>],
  ]
  return (
    <div className={`bg-white border-x border-b border-[#D9D9D9] px-4 py-2.5 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 ${loading ? 'opacity-60' : ''}`}>
      {cells.map(([label, value]) => (
        <div key={label}>
          <div className="text-[10px] text-[#6A6D70] uppercase tracking-wide">{label}</div>
          <div className="text-sm font-semibold tabular-nums text-[#32363A]">{value}</div>
        </div>
      ))}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

function LazadaOrdersContent() {
  const { can } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = searchParams.get('tab') === 'files' ? 'files' : 'orders'

  const [search, setSearch] = useState('')
  const [shortCode, setShortCode] = useState('')
  const [status, setStatus] = useState('')
  const [payMethod, setPayMethod] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [fileFilter, setFileFilter] = useState<{ id: string; name: string | null } | null>(
    searchParams.get('file_id') ? { id: searchParams.get('file_id')!, name: null } : null,
  )
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [selected, setSelected] = useState<LazadaOrder | null>(null)

  const [fileSearch, setFileSearch] = useState('')
  const [filePage, setFilePage] = useState(1)
  const [filePerPage, setFilePerPage] = useState(20)

  const allowed = can('lazada-orders.view')

  const { data: options } = useQuery<Options>({
    queryKey: ['lazada-order-options'],
    queryFn: () => api.get('/lazada/order-options').then((r) => r.data),
    enabled: allowed,
  })

  const orderParams = {
    search: search || undefined, short_code: shortCode || undefined, status: status || undefined,
    pay_method: payMethod || undefined, start_date: startDate || undefined, end_date: endDate || undefined,
    file_id: fileFilter?.id,
  }

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<LazadaOrder> & { summary: LazadaOrderSummary }>({
    queryKey: ['lazada-orders', orderParams, page, perPage],
    queryFn: () => api.get('/lazada/orders', { params: { ...orderParams, page, per_page: perPage } }).then((r) => r.data),
    enabled: allowed && tab === 'orders',
    placeholderData: keepPreviousData,
  })

  const { data: files, isLoading: filesLoading, isFetching: filesFetching } = useQuery<PaginatedResponse<LazadaOrderFile>>({
    queryKey: ['lazada-order-files', fileSearch, shortCode, filePage, filePerPage],
    queryFn: () => api.get('/lazada/order-files', {
      params: { search: fileSearch || undefined, short_code: shortCode || undefined, page: filePage, per_page: filePerPage },
    }).then((r) => r.data),
    enabled: allowed && tab === 'files',
    placeholderData: keepPreviousData,
  })

  const setTab = (t: 'orders' | 'files') =>
    router.replace(t === 'files' ? '/admin/lazada/orders?tab=files' : '/admin/lazada/orders', { scroll: false })

  // "ดูรายการ" on a file → orders tab filtered to that file (columns built once; setters and router are stable)
  const fileColumns = useMemo(() => buildFileColumns((f) => {
    setFileFilter({ id: String(f.id), name: f.file_name })
    setPage(1)
    router.replace('/admin/lazada/orders', { scroll: false })
  }), [router])

  if (!allowed) return <ErpNoAccess />

  const hasFilter = !!(search || shortCode || status || payMethod || startDate || endDate || fileFilter)
  const resetFilters = () => {
    setSearch(''); setShortCode(''); setStatus(''); setPayMethod(''); setStartDate(''); setEndDate(''); setFileFilter(null); setPage(1)
  }

  const tabCls = (active: boolean) =>
    `px-4 py-2 text-sm border-b-2 -mb-px transition-colors ${active ? 'border-[#0070F2] text-[#0070F2] font-semibold' : 'border-transparent text-[#6A6D70] hover:text-[#32363A]'}`

  return (
    <div className="space-y-0 text-[#32363A]">
      {/* Header */}
      <div className="bg-white border border-[#D9D9D9] px-4 py-2.5 flex items-center justify-between gap-4">
        <div>
          <p className="text-[10px] text-[#6A6D70] uppercase tracking-wide">Lazada / คำสั่งซื้อ</p>
          <h1 className="text-sm font-semibold text-[#32363A] leading-tight">รายงานคำสั่งซื้อ Lazada</h1>
          <p className="text-[11px] text-[#A9AEB3] mt-0.5 flex items-center gap-1">
            <Workflow className="w-3 h-3" />
            {SOURCE_NOTE}
          </p>
        </div>
        <span className="text-xs text-[#6A6D70] whitespace-nowrap">
          {tab === 'orders'
            ? (isLoading ? '...' : `${fmtInt(data?.total ?? 0)} รายการสินค้า`)
            : (filesLoading ? '...' : `${fmtInt(files?.total ?? 0)} ไฟล์`)}
        </span>
      </div>

      {/* Tabs */}
      <div className="bg-white border-x border-b border-[#D9D9D9] px-2 flex">
        <button className={tabCls(tab === 'orders')} onClick={() => setTab('orders')}>รายการคำสั่งซื้อ</button>
        <button className={tabCls(tab === 'files')} onClick={() => setTab('files')}>ไฟล์คำสั่งซื้อ</button>
      </div>

      {tab === 'orders' ? (
        <>
          {/* Filters */}
          <div className="bg-[#F9FAFB] border-x border-b border-[#D9D9D9] px-4 py-3">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[10px] font-semibold text-[#6A6D70] uppercase tracking-wider">ตัวกรอง</span>
              {hasFilter && (
                <button onClick={resetFilters}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] text-[#6A6D70] hover:text-[#32363A] border border-[#D9D9D9] rounded bg-white hover:bg-[#F5F5F5] transition-colors">
                  <X className="w-3 h-3" /> ล้างตัวกรอง
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-3 items-end">
              <SapInput label="ค้นหา">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6A6D70]" />
                  <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                    placeholder="Order No., SKU, ชื่อสินค้า, Tracking..." className={`${inputCls} pl-7 w-64`} />
                </div>
              </SapInput>
              <SapInput label="ร้านค้า">
                <select value={shortCode} onChange={(e) => { setShortCode(e.target.value); setPage(1) }} className={`${inputCls} pr-7 min-w-[150px]`}>
                  <option value="">ทั้งหมด</option>
                  {(options?.shops ?? []).map((s) => <option key={s.short_code} value={s.short_code}>{s.shop_name ?? s.short_code}</option>)}
                </select>
              </SapInput>
              <SapInput label="สถานะ">
                <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className={`${inputCls} pr-7 min-w-[130px]`}>
                  <option value="">ทั้งหมด</option>
                  {(options?.statuses ?? []).map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s.toLowerCase()] ?? s}</option>)}
                </select>
              </SapInput>
              <SapInput label="ชำระเงิน">
                <select value={payMethod} onChange={(e) => { setPayMethod(e.target.value); setPage(1) }} className={`${inputCls} pr-7 min-w-[130px]`}>
                  <option value="">ทั้งหมด</option>
                  {(options?.pay_methods ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </SapInput>
              <SapInput label="วันที่สั่งซื้อ">
                <div className="flex items-center gap-1.5">
                  <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1) }} className={inputCls} />
                  <span className="text-[#6A6D70] text-xs">—</span>
                  <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1) }} className={inputCls} />
                </div>
              </SapInput>
              {fileFilter && (
                <span className="inline-flex items-center gap-1.5 h-8 pl-2.5 pr-1.5 rounded border border-[#0070F2]/40 bg-[#EBF5FE] text-[11px] text-[#0057B8] max-w-xs">
                  <span className="truncate" title={fileFilter.name ?? undefined}>ไฟล์: {fileFilter.name ?? `#${fileFilter.id}`}</span>
                  <button onClick={() => { setFileFilter(null); setPage(1) }} className="p-0.5 rounded hover:bg-[#0070F2]/10" title="ยกเลิกกรองไฟล์"><X className="w-3 h-3" /></button>
                </span>
              )}
            </div>
          </div>

          <SummaryBar s={data?.summary} loading={isFetching} />

          <div className="bg-white border border-[#D9D9D9] border-t-0 overflow-hidden">
            <DataGrid<LazadaOrder>
              rowData={data?.data ?? []}
              columnDefs={ORDER_COLUMNS}
              initialLoading={isLoading}
              loading={isFetching}
              getRowId={(p) => String(p.data.id)}
              onRowClicked={(e) => { if (e.data) setSelected(e.data) }}
              rowClass="cursor-pointer"
              overlayNoRowsTemplate='<span class="text-[#6A6D70] text-sm">ไม่พบรายการคำสั่งซื้อ</span>'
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
          <p className="text-[11px] text-[#A9AEB3] mt-2">
            1 แถว = 1 รายการสินค้าในคำสั่งซื้อ · กรองวันที่ตามเวลาสั่งซื้อ (เวลาไทย) · คลิกแถวเพื่อดูรายละเอียด · {SOURCE_NOTE}
          </p>
        </>
      ) : (
        <>
          <div className="bg-[#F9FAFB] border-x border-b border-[#D9D9D9] px-4 py-3 flex flex-wrap gap-3 items-end">
            <SapInput label="ค้นหา">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6A6D70]" />
                <input value={fileSearch} onChange={(e) => { setFileSearch(e.target.value); setFilePage(1) }}
                  placeholder="ชื่อไฟล์, ร้านค้า, Short Code..." className={`${inputCls} pl-7 w-64`} />
              </div>
            </SapInput>
            <SapInput label="ร้านค้า">
              <select value={shortCode} onChange={(e) => { setShortCode(e.target.value); setFilePage(1) }} className={`${inputCls} pr-7 min-w-[150px]`}>
                <option value="">ทั้งหมด</option>
                {(options?.shops ?? []).map((s) => <option key={s.short_code} value={s.short_code}>{s.shop_name ?? s.short_code}</option>)}
              </select>
            </SapInput>
          </div>
          <div className="bg-white border border-[#D9D9D9] border-t-0 overflow-hidden">
            <DataGrid<LazadaOrderFile>
              rowData={files?.data ?? []}
              columnDefs={fileColumns}
              initialLoading={filesLoading}
              loading={filesFetching}
              overlayNoRowsTemplate='<span class="text-[#6A6D70] text-sm">ไม่พบไฟล์คำสั่งซื้อ</span>'
            />
            <ServerPagination
              page={files?.current_page ?? 1}
              lastPage={files?.last_page ?? 1}
              total={files?.total ?? 0}
              perPage={filePerPage}
              onPageChange={setFilePage}
              onPerPageChange={(n) => { setFilePerPage(n); setFilePage(1) }}
            />
          </div>
          <p className="text-[11px] text-[#A9AEB3] mt-2">
            ไฟล์ส่งออกคำสั่งซื้อจาก Lazada Seller Center เก็บไว้ที่ S3 · “ดูรายการ” เพื่อดูคำสั่งซื้อของไฟล์นั้น · {SOURCE_NOTE}
          </p>
        </>
      )}

      {selected && <OrderDetail item={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

export default function LazadaOrdersPage() {
  return (
    <Suspense>
      <LazadaOrdersContent />
    </Suspense>
  )
}

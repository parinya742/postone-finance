'use client'

import api from '@/lib/api'
import { LazadaTransaction, LazadaShop, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState, useMemo, useRef, useEffect } from 'react'
import { Search, Download, ChevronDown, ChevronUp, X, Columns3, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import * as XLSX from 'xlsx'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'
import { fmtDate, AmountCell, StatusBadge, SapInput, inputCls, ErpNoAccess } from '@/components/erp'

// ── Constants ─────────────────────────────────────────────────────────────────

const PAID_STATUS_COLORS: Record<string, string> = {
  Paid:   'bg-[#F1FAF4] text-[#107E3E] border-[#107E3E]/40',
  paid:   'bg-[#F1FAF4] text-[#107E3E] border-[#107E3E]/40',
  Unpaid: 'bg-[#FEF9F0] text-[#E9730C] border-[#E9730C]/40',
  Failed: 'bg-[#FFF5F5] text-[#BB0000] border-[#BB0000]/40',
}

const PAID_STATUS_OPTIONS = ['Paid', 'Unpaid', 'Failed']

// ── Cell renderers ────────────────────────────────────────────────────────────

type TxCell<V = unknown> = ICellRendererParams<LazadaTransaction, V>

function AmountRenderer({ value }: TxCell<number | null>) {
  return <AmountCell value={value ?? null} />
}

function WhtIncRenderer({ value }: TxCell<string | null>) {
  if (!value) return <span className="text-[#D9D9D9]">—</span>
  return <span className={`text-[10px] font-semibold ${value.toLowerCase() === 'yes' ? 'text-[#0070F2]' : 'text-[#6A6D70]'}`}>{value}</span>
}

function PaidStatusRenderer({ value }: TxCell<string | null>) {
  return <StatusBadge value={value ?? null} colorMap={PAID_STATUS_COLORS} />
}

// ── Column definitions (module-level for stability) ───────────────────────────

const muted = 'text-[#6A6D70]'
const monoSm = 'font-mono text-[10px]'

const COLUMNS: ColDef<LazadaTransaction>[] = [
  { field: 'transaction_date', headerName: 'Tx Date', width: 100, cellClass: muted, valueFormatter: p => fmtDate(p.value ?? null) },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 130, cellClass: 'font-semibold' },
  { field: 'transaction_type', headerName: 'Transaction Type', width: 160, tooltipField: 'transaction_type' },
  { field: 'fee_name', headerName: 'Fee Name', width: 140, cellClass: muted, tooltipField: 'fee_name' },
  { field: 'transaction_number', headerName: 'Transaction Number', width: 150, pinned: 'left', cellClass: 'font-mono text-[#0064D9] text-[10px]' },
  { field: 'details', headerName: 'Details', width: 200, cellClass: muted, tooltipField: 'details' },
  { field: 'seller_sku', headerName: 'Seller SKU', width: 110, cellClass: monoSm },
  { field: 'lazada_sku', headerName: 'Lazada SKU', width: 110, cellClass: monoSm },
  { field: 'amount', headerName: 'Amount', width: 110, type: 'rightAligned', cellRenderer: AmountRenderer },
  { field: 'vat_in_amount', headerName: 'VAT', width: 100, type: 'rightAligned', cellRenderer: AmountRenderer },
  { field: 'wht_amount', headerName: 'WHT', width: 100, type: 'rightAligned', cellRenderer: AmountRenderer },
  { field: 'wht_included_in_amount', headerName: 'WHT Inc.', width: 90, cellClass: 'text-center', cellRenderer: WhtIncRenderer },
  { field: 'statement', headerName: 'Statement', width: 160, cellClass: muted, tooltipField: 'statement' },
  { field: 'paid_status', headerName: 'Paid', width: 90, cellClass: 'text-center', cellRenderer: PaidStatusRenderer },
  { field: 'order_no', headerName: 'Order No.', width: 130, cellClass: monoSm },
  { field: 'order_item_no', headerName: 'Order Item No.', width: 120, cellClass: monoSm },
  { field: 'order_item_status', headerName: 'Item Status', width: 120, cellClass: muted },
  { field: 'shipping_provider', headerName: 'Shipping Provider', width: 130, cellClass: muted },
  { field: 'shipping_speed', headerName: 'Speed', width: 90, cellClass: muted },
  { field: 'shipment_type', headerName: 'Shipment', width: 100, cellClass: muted },
  { field: 'reference', headerName: 'Reference', width: 120, cellClass: monoSm },
  { field: 'comment', headerName: 'Comment', width: 160, cellClass: muted, tooltipField: 'comment' },
  { field: 'payment_ref_id', headerName: 'PaymentRefId', width: 130, cellClass: monoSm },
  { field: 'short_code', headerName: 'ShortCode', width: 100, cellClass: muted },
]

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LazadaTransactionsPage() {
  const { can } = useAuth()

  const [search, setSearch]         = useState('')
  const [page, setPage]             = useState(1)
  const [shopName, setShopName]     = useState('')
  const [startDate, setStartDate]   = useState('')
  const [endDate, setEndDate]       = useState('')
  const [txType, setTxType]         = useState('')
  const [paidStatus, setPaidStatus] = useState('')
  const [showAdv, setShowAdv]       = useState(false)
  const [exporting, setExporting]   = useState(false)

  const [perPage, setPerPage]       = useState(50)
  const [hiddenCols, setHiddenCols] = useState<Record<string, boolean>>({})
  const [showColMenu, setShowColMenu]           = useState(false)
  const colMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) setShowColMenu(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  // ── Queries ──────────────────────────────────────────────────────────────

  const { data: shopsData } = useQuery<PaginatedResponse<LazadaShop>>({
    queryKey: ['lazada-shops-all'],
    queryFn: () => api.get('/lazada/shops', { params: { per_page: 100, is_active: true } }).then(r => r.data),
    enabled: can('lazada-transactions.view'),
  })

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<LazadaTransaction>>({
    queryKey: ['lazada-transactions', search, page, perPage, shopName, startDate, endDate, txType, paidStatus],
    queryFn: () => api.get('/lazada/transactions', {
      params: {
        search: search || undefined, page, per_page: perPage,
        shop_name: shopName || undefined,
        start_date: startDate || undefined, end_date: endDate || undefined,
        transaction_type: txType || undefined,
        paid_status: paidStatus || undefined,
      },
    }).then(r => r.data),
    enabled: can('lazada-transactions.view'),
    placeholderData: keepPreviousData,
  })

  const columnDefs = useMemo<ColDef<LazadaTransaction>[]>(
    () => COLUMNS.map(c => ({ ...c, hide: !!hiddenCols[c.field as string] })),
    [hiddenCols],
  )

  // ── Export ────────────────────────────────────────────────────────────────

  async function handleExport() {
    setExporting(true)
    try {
      const res = await api.get('/lazada/transactions', {
        params: {
          search: search || undefined, per_page: 50000,
          shop_name: shopName || undefined,
          start_date: startDate || undefined, end_date: endDate || undefined,
          transaction_type: txType || undefined,
          paid_status: paidStatus || undefined,
        },
      })
      const fetchItems = res.data?.data ?? []
      if (fetchItems.length === 0) { alert('ไม่พบข้อมูลสำหรับส่งออก'); return }
      const rows = fetchItems.map((item: LazadaTransaction) => ({
        'Transaction Date':          fmtDate(item.transaction_date),
        'ร้านค้า':                   item.shop_name ?? '',
        'Transaction Type':          item.transaction_type ?? '',
        'Fee Name':                  item.fee_name ?? '',
        'Transaction Number':        item.transaction_number ?? '',
        'Details':                   item.details ?? '',
        'Seller SKU':                item.seller_sku ?? '',
        'Lazada SKU':                item.lazada_sku ?? '',
        'Amount':                    item.amount ?? '',
        'VAT in Amount':             item.vat_in_amount ?? '',
        'WHT Amount':                item.wht_amount ?? '',
        'WHT included in Amount':    item.wht_included_in_amount ?? '',
        'Statement':                 item.statement ?? '',
        'Paid Status':               item.paid_status ?? '',
        'Order No.':                 item.order_no ?? '',
        'Order Item No.':            item.order_item_no ?? '',
        'Order Item Status':         item.order_item_status ?? '',
        'Shipping Provider':         item.shipping_provider ?? '',
        'Shipping Speed':            item.shipping_speed ?? '',
        'Shipment Type':             item.shipment_type ?? '',
        'Reference':                 item.reference ?? '',
        'Comment':                   item.comment ?? '',
        'PaymentRefId':              item.payment_ref_id ?? '',
        'ShortCode':                 item.short_code ?? '',
      }))
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Transactions')
      const filename = `lazada-transactions-${new Date().toISOString().slice(0, 10)}.xlsx`
      XLSX.writeFile(wb, filename)
      api.post('/audit-logs', {
        action: 'export', target_type: 'lazada-transactions',
        target_id: 0, target_name: filename,
        payload: { row_count: fetchItems.length },
      }).catch(() => {})
    } catch {
      alert('เกิดข้อผิดพลาดในการส่งออก')
    } finally { setExporting(false) }
  }

  // ── Derived ────────────────────────────────────────────────────────────────

  if (!can('lazada-transactions.view')) return <ErpNoAccess />

  const items = data?.data ?? []
  const shops = shopsData?.data ?? []

  function resetFilters() {
    setSearch(''); setShopName(''); setStartDate(''); setEndDate('')
    setTxType(''); setPaidStatus(''); setPage(1)
  }

  const hasFilter    = !!(search || shopName || startDate || endDate || txType || paidStatus)
  const hasAdvFilter = !!(txType || paidStatus)

  return (
    <div className="space-y-0 text-[#32363A]">

      {/* ══ Page Header ══════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#D9D9D9] px-4 py-2.5 flex items-center justify-between">
        <div>
          <p className="text-[10px] text-[#6A6D70] uppercase tracking-wide">Lazada / รายการธุรกรรม</p>
          <h1 className="text-sm font-semibold text-[#32363A] leading-tight">รายการธุรกรรม Lazada</h1>
          <p className="text-[11px] text-[#A9AEB3] mt-0.5 flex items-center gap-1">
            <Workflow className="w-3 h-3" />
            ข้อมูลมาจาก n8n: Lazada Statement: Finance (Cookies) - With Retry Logic
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0070F2] hover:bg-[#0064D9] disabled:opacity-50 text-white text-xs font-semibold rounded transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          {exporting ? 'กำลังส่งออก...' : 'Export Excel'}
        </button>
      </div>

      {/* ══ Filter Bar ═══════════════════════════════════════════════════════ */}
      <div className="bg-[#F9FAFB] border-x border-b border-[#D9D9D9] px-4 py-3">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[10px] font-semibold text-[#6A6D70] uppercase tracking-wider">ตัวกรอง</span>
          <div className="flex items-center gap-1.5">
            {hasFilter && (
              <button
                onClick={resetFilters}
                className="flex items-center gap-1 px-2 py-1 text-[11px] text-[#6A6D70] hover:text-[#32363A] border border-[#D9D9D9] rounded bg-white hover:bg-[#F5F5F5] transition-colors"
              >
                <X className="w-3 h-3" /> ล้างตัวกรอง
              </button>
            )}
            <button
              onClick={() => setShowAdv(v => !v)}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] border rounded transition-colors ${hasAdvFilter ? 'border-[#0070F2] text-[#0070F2] bg-[#EBF5FB]' : 'border-[#D9D9D9] text-[#6A6D70] bg-white hover:bg-[#F5F5F5]'}`}
            >
              ตัวกรองเพิ่มเติม
              {hasAdvFilter && <span className="w-1.5 h-1.5 rounded-full bg-[#0070F2] ml-0.5" />}
              {(showAdv || hasAdvFilter) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-end">
          <SapInput label="ค้นหา">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6A6D70]" />
              <input
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1) }}
                placeholder="หมายเลขธุรกรรม, เลขออเดอร์..."
                className={`${inputCls} pl-7 w-56`}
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

          <SapInput label="Transaction Date (จาก — ถึง)">
            <div className={`flex items-center gap-1.5 px-2.5 h-8 border rounded bg-white transition-colors ${(startDate || endDate) ? 'border-[#0070F2] ring-1 ring-[#0070F2]/20' : 'border-[#D9D9D9]'}`}>
              <input
                type="date"
                value={startDate}
                onChange={e => { setStartDate(e.target.value); setPage(1) }}
                className="border-0 bg-transparent text-xs text-[#32363A] focus:outline-none w-32"
              />
              <span className="text-[#D9D9D9] text-xs">—</span>
              <input
                type="date"
                value={endDate}
                onChange={e => { setEndDate(e.target.value); setPage(1) }}
                className="border-0 bg-transparent text-xs text-[#32363A] focus:outline-none w-32"
              />
            </div>
          </SapInput>
        </div>

        {(showAdv || hasAdvFilter) && (
          <div className="flex flex-wrap gap-3 items-end mt-3 pt-3 border-t border-[#EBEBEB]">
            <SapInput label="ประเภทธุรกรรม  (Transaction Type)">
              <input
                value={txType}
                onChange={e => { setTxType(e.target.value); setPage(1) }}
                placeholder="พิมพ์เพื่อค้นหา..."
                className={`${inputCls} w-44`}
              />
            </SapInput>
            <SapInput label="สถานะการชำระ">
              <select
                value={paidStatus}
                onChange={e => { setPaidStatus(e.target.value); setPage(1) }}
                className={`${inputCls} pr-7 min-w-[120px]`}
              >
                <option value="">ทั้งหมด</option>
                {PAID_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </SapInput>
          </div>
        )}
      </div>

      {/* ══ Table Toolbar ════════════════════════════════════════════════════ */}
      <div className="bg-white border-x border-b border-[#D9D9D9] px-3 py-2 flex items-center justify-between min-h-[36px]">
        <span className="text-xs text-[#6A6D70]">
          {isLoading ? '...' : `${data?.total?.toLocaleString('th-TH') ?? 0} รายการ`}
        </span>

        {/* Column visibility toggle */}
        <div className="relative" ref={colMenuRef}>
          <button
            onClick={() => setShowColMenu(v => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1 border border-[#D9D9D9] rounded text-xs text-[#6A6D70] bg-white hover:bg-[#F5F5F5] transition-colors"
          >
            <Columns3 className="w-3.5 h-3.5" />
            คอลัมน์
            <ChevronDown className="w-3 h-3" />
          </button>
          {showColMenu && (
            <div className="absolute right-0 top-full mt-1 bg-white border border-[#D9D9D9] rounded shadow-lg z-20 py-1 min-w-[190px] max-h-80 overflow-y-auto">
              {COLUMNS.map(col => (
                <label
                  key={col.field}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs text-[#32363A] hover:bg-[#F9FAFB] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={!hiddenCols[col.field as string]}
                    onChange={e => setHiddenCols(h => ({ ...h, [col.field as string]: !e.target.checked }))}
                    className="w-3 h-3 accent-[#0070F2]"
                  />
                  {col.headerName}
                </label>
              ))}
              <div className="border-t border-[#EBEBEB] mt-1 pt-1 px-3 pb-0.5">
                <button
                  onClick={() => setHiddenCols({})}
                  className="text-[11px] text-[#6A6D70] hover:text-[#0070F2] py-0.5 transition-colors"
                >
                  แสดงทั้งหมด
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ══ Data Table ════════════════════════════════════════════════════════ */}
      <div className="bg-white border border-[#D9D9D9] border-t-0 overflow-hidden">
        <DataGrid<LazadaTransaction>
          rowData={items}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-[#6A6D70] text-sm">ไม่พบรายการที่ตรงกับเงื่อนไขที่เลือก</span>'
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

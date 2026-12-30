'use client'

import api from '@/lib/api'
import { LazadaAdsBreakdown, LazadaAdsFile, LazadaAdsSummary, LazadaAdsTransaction, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Suspense, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Download, X, Workflow } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'
import { StatusBadge, SapInput, inputCls, ErpNoAccess } from '@/components/erp'

const SOURCE_NOTE = 'ข้อมูลมาจาก n8n: Lazada Ads Transactions (Cookies)'
const PAGE_PATH = '/admin/lazada/ads'

type Num = string | number | null
type Options = {
  shops: { short_code: string; shop_name: string | null }[]
  segmentations: string[]
  sub_categories: string[]
  wallet_types: string[]
}
type TxResponse = PaginatedResponse<LazadaAdsTransaction> & {
  summary: LazadaAdsSummary
  by_sub_category: LazadaAdsBreakdown[]
  by_wallet: LazadaAdsBreakdown[]
}

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtDateTime = (d: string | null) =>
  d ? new Date(d).toLocaleString('th-TH', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'

const fmtAmt = (n: Num) =>
  n == null || n === '' ? '—' : Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fmtInt = (n: Num) => (n == null || n === '' ? '—' : Number(n).toLocaleString('th-TH'))

function Amount({ value, strong }: { value: Num; strong?: boolean }) {
  if (value == null || value === '') return <span className="text-[#D9D9D9]">—</span>
  const n = Number(value)
  const cls = n < 0 ? 'text-[#BB0000]' : n > 0 ? 'text-[#107E3E]' : 'text-[#6A6D70]'
  return <span className={`tabular-nums ${strong ? 'font-semibold' : ''} ${cls}`}>{n > 0 ? '+' : ''}{fmtAmt(n)}</span>
}

// detail keys from Lazada → Thai labels (topUpEmail is removed by the API)
const DETAIL_LABELS: Record<string, string> = {
  voucherName: 'ชื่อ Voucher', voucherId: 'Voucher ID', channelType: 'ช่องทาง', platform: 'แพลตฟอร์ม',
  topUpChannel: 'เติมเงินผ่าน', payOptionCode: 'วิธีชำระ', totalAmount: 'ยอดชำระรวม (รวมภาษี)',
  taxAmount: 'ภาษี', tax: 'อัตราภาษี', checkoutId: 'Checkout ID', reason: 'เหตุผล',
}

const FILE_STATUS_COLORS: Record<string, string> = {
  completed: 'bg-[#F1FAF4] text-[#107E3E] border-[#107E3E]/40',
  empty: 'bg-[#F5F5F5] text-[#6A6D70] border-[#D9D9D9]',
  failed: 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
  error: 'bg-[#FFEBEB] text-[#BB0000] border-[#BB0000]/40',
}
const FILE_STATUS_LABELS: Record<string, string> = {
  completed: 'สำเร็จ', empty: 'ไม่มีรายการ', failed: 'ล้มเหลว', error: 'ผิดพลาด',
}

// ── Transaction cells ─────────────────────────────────────────────────────────

type TxCell = ICellRendererParams<LazadaAdsTransaction>

function TypeRenderer({ data }: TxCell) {
  if (!data) return null
  const charge = Number(data.amount ?? 0) < 0
  return (
    <div className="leading-tight py-1.5">
      <div className="text-[#32363A]" title={data.category ?? ''}>{data.sub_category ?? data.category ?? '—'}</div>
      <div className={`text-[10px] ${charge ? 'text-[#BB0000]' : 'text-[#107E3E]'}`}>{data.segmentation ?? ''}</div>
    </div>
  )
}

function WalletRenderer({ data }: TxCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <div className="text-[#32363A]">{data.wallet_type ?? '—'}</div>
      {data.capital_channel && <div className="text-[10px] text-[#6A6D70]">{data.capital_channel}</div>}
    </div>
  )
}

const TX_COLUMNS: ColDef<LazadaAdsTransaction>[] = [
  { field: 'deal_time', headerName: 'วันที่', width: 140, cellClass: 'text-[#6A6D70] tabular-nums', valueFormatter: (p) => fmtDateTime(p.value ?? null) },
  { field: 'shop_name', headerName: 'ร้านค้า', width: 170, cellClass: 'text-[#32363A]', tooltipField: 'shop_name' },
  { field: 'sub_category', headerName: 'รายการ', width: 250, autoHeight: true, cellRenderer: TypeRenderer },
  {
    field: 'amount', headerName: 'จำนวนเงิน (฿)', width: 130, type: 'rightAligned',
    comparator: (a: Num, b: Num) => Number(a ?? 0) - Number(b ?? 0),
    cellRenderer: ({ value }: ICellRendererParams<LazadaAdsTransaction, Num>) => <Amount value={value ?? null} strong />,
  },
  { field: 'wallet_type', headerName: 'กระเป๋าเงิน', width: 170, autoHeight: true, cellRenderer: WalletRenderer },
  { field: 'voucher_name', headerName: 'Voucher', width: 160, cellClass: 'text-[#6A6D70]', tooltipField: 'voucher_name' },
  { field: 'transaction_id', headerName: 'Transaction ID', width: 240, cellClass: 'font-mono text-[10px] text-[#6A6D70]', tooltipField: 'transaction_id' },
  { field: 'file_name', headerName: 'ไฟล์ต้นทาง', width: 220, cellClass: 'font-mono text-[10px] text-[#6A6D70]', tooltipField: 'file_name' },
]

// ── File cells ────────────────────────────────────────────────────────────────

type FileCell = ICellRendererParams<LazadaAdsFile>

function FileShopRenderer({ data }: FileCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <span className="font-semibold text-[#32363A]">{data.shop_name ?? '—'}</span>
      {data.short_code && <span className="block font-mono text-[10px] text-[#0064D9] mt-0.5">{data.short_code}</span>}
    </div>
  )
}

function RowsRenderer({ data }: FileCell) {
  if (!data) return null
  const mismatch = data.row_count != null && data.row_count !== data.stored_row_count
  return (
    <span className={`tabular-nums font-semibold ${mismatch ? 'text-[#BB0000]' : ''}`}
      title={mismatch ? `ไฟล์มี ${fmtInt(data.row_count)} แถว แต่บันทึกในระบบ ${fmtInt(data.stored_row_count)} แถว` : undefined}>
      {fmtInt(data.stored_row_count)}{mismatch ? ` / ${fmtInt(data.row_count)}` : ''}
    </span>
  )
}

function buildFileColumns(onOpen: (f: LazadaAdsFile) => void): ColDef<LazadaAdsFile>[] {
  return [
    { field: 'id', headerName: 'ID', width: 70, cellClass: 'text-center font-mono text-[10px] text-[#6A6D70]' },
    { field: 'shop_name', headerName: 'ร้านค้า', width: 190, autoHeight: true, cellRenderer: FileShopRenderer },
    {
      field: 'file_name', headerName: 'ชื่อไฟล์', width: 300, pinned: 'left', tooltipField: 'file_name',
      cellRenderer: ({ data }: FileCell) => data?.file_name
        ? <span className="font-mono text-[10px]">{data.file_name}</span>
        : <span className="text-[#A9AEB3] text-[11px]">{data?.error_msg ?? '—'}</span>,
    },
    {
      colId: 'range', headerName: 'ช่วงวันที่', width: 180, valueGetter: (p) => p.data?.start_date ?? null,
      cellRenderer: ({ data }: FileCell) => data?.start_date
        ? <span className="font-mono text-[10px] text-[#6A6D70] whitespace-nowrap">{data.start_date} → {data.end_date ?? '…'}</span>
        : <span className="text-[#D9D9D9]">—</span>,
    },
    { field: 'stored_row_count', headerName: 'รายการ', width: 90, type: 'rightAligned', cellRenderer: RowsRenderer },
    {
      field: 'charged', headerName: 'ค่าโฆษณา (฿)', width: 130, type: 'rightAligned',
      cellRenderer: ({ value }: ICellRendererParams<LazadaAdsFile, Num>) => Number(value ?? 0) === 0
        ? <span className="text-[#D9D9D9]">—</span>
        : <Amount value={value ?? null} strong />,
    },
    {
      field: 'status', headerName: 'สถานะ', width: 110, cellClass: 'text-center',
      cellRenderer: ({ data }: FileCell) => data ? (
        <span title={data.error_msg ?? undefined}>
          <StatusBadge value={data.status?.toLowerCase() ?? null} colorMap={FILE_STATUS_COLORS} labels={FILE_STATUS_LABELS} />
        </span>
      ) : null,
    },
    { field: 'created_at', headerName: 'ดึงข้อมูลเมื่อ', width: 150, cellClass: 'text-[#6A6D70]', valueFormatter: (p) => fmtDateTime(p.value ?? null) },
    {
      colId: 'actions', headerName: '', width: 130, pinned: 'right', sortable: false, resizable: false,
      cellRenderer: ({ data }: FileCell) => data ? (
        <div className="flex items-center justify-end gap-1 h-full">
          {data.stored_row_count > 0 && (
            <button onClick={() => onOpen(data)} className="px-2 py-0.5 text-[11px] text-[#0070F2] hover:bg-[#EBF5FB] rounded">ดูรายการ</button>
          )}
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

function TxDetail({ item, onClose }: { item: LazadaAdsTransaction; onClose: () => void }) {
  const detail = Object.entries(item.detail ?? {}).filter(([, v]) => v != null && v !== '')
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="w-full max-w-md h-full bg-white shadow-xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-[#D9D9D9] px-5 py-4 flex items-start justify-between">
          <div>
            <p className="text-[10px] text-[#6A6D70] uppercase tracking-wide">{item.segmentation ?? 'รายการ'}</p>
            <p className="text-sm font-semibold text-[#32363A]">{item.sub_category ?? item.category}</p>
            <p className="text-lg mt-0.5"><Amount value={item.amount} strong /> <span className="text-xs text-[#6A6D70]">{item.currency}</span></p>
          </div>
          <button onClick={onClose} className="p-1.5 text-[#6A6D70] hover:text-[#32363A] hover:bg-[#F5F5F5] rounded"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-5">
          <section>
            <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">รายการ</h3>
            <Row label="วันที่">{fmtDateTime(item.deal_time)}</Row>
            <Row label="หมวด">{item.category}</Row>
            <Row label="รายการย่อย">{item.sub_category}</Row>
            <Row label="กระเป๋าเงิน">{item.wallet_type}</Row>
            <Row label="ตัดจาก / เข้า">{item.capital_channel}</Row>
            <Row label="สถานะ">{item.status}</Row>
            <Row label="Transaction ID"><span className="font-mono">{item.transaction_id}</span></Row>
          </section>

          {(detail.length > 0 || item.voucher_name) && (
            <section>
              <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">รายละเอียด</h3>
              {item.voucher_name && !item.detail?.voucherName && <Row label="ชื่อ Voucher">{item.voucher_name}</Row>}
              {detail.map(([k, v]) => <Row key={k} label={DETAIL_LABELS[k] ?? k}>{v}</Row>)}
            </section>
          )}

          <section>
            <h3 className="text-xs font-semibold text-[#32363A] uppercase tracking-wide mb-2">อื่น ๆ</h3>
            <Row label="ร้านค้า">{item.shop_name ? `${item.shop_name} (${item.short_code})` : item.short_code}</Row>
            <Row label="Seller ID">{item.seller_id}</Row>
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

function Breakdown({ title, rows }: { title: string; rows: LazadaAdsBreakdown[] }) {
  if (rows.length === 0) return null
  return (
    <div className="min-w-0">
      <div className="text-[10px] text-[#6A6D70] uppercase tracking-wide mb-0.5">{title}</div>
      <ul className="space-y-0.5 text-xs">
        {rows.map((r) => (
          <li key={r.name ?? 'none'} className="flex justify-between gap-3">
            <span className="truncate text-[#32363A]" title={r.name ?? ''}>{r.name ?? 'ไม่ระบุ'} <span className="text-[#A9AEB3]">({fmtInt(r.tx_count)})</span></span>
            <Amount value={r.amount} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function SummaryBar({ data, loading }: { data?: TxResponse; loading: boolean }) {
  const s = data?.summary
  return (
    <div className={`bg-white border-x border-b border-[#D9D9D9] px-4 py-2.5 grid gap-4 md:grid-cols-[repeat(4,minmax(0,auto))_1fr_1fr] ${loading ? 'opacity-60' : ''}`}>
      {([
        ['รายการ', <span key="c">{fmtInt(s?.tx_count ?? null)}</span>],
        ['ค่าโฆษณา (หักเงิน)', <Amount key="ch" value={s?.charged ?? null} />],
        ['เติมเงิน / Voucher', <Amount key="rc" value={s?.received ?? null} />],
        ['สุทธิ', <Amount key="n" value={s?.net ?? null} />],
      ] as [string, React.ReactNode][]).map(([label, value]) => (
        <div key={label} className="pr-2">
          <div className="text-[10px] text-[#6A6D70] uppercase tracking-wide whitespace-nowrap">{label}</div>
          <div className="text-sm font-semibold tabular-nums">{value}</div>
        </div>
      ))}
      <Breakdown title="ค่าโฆษณาแยกตามเครื่องมือ" rows={data?.by_sub_category ?? []} />
      <Breakdown title="ค่าโฆษณาแยกตามกระเป๋าเงิน" rows={data?.by_wallet ?? []} />
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

function LazadaAdsContent() {
  const { can } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = searchParams.get('tab') === 'files' ? 'files' : 'transactions'

  const [search, setSearch] = useState('')
  const [shortCode, setShortCode] = useState('')
  const [segmentation, setSegmentation] = useState('')
  const [subCategory, setSubCategory] = useState('')
  const [walletType, setWalletType] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [fileFilter, setFileFilter] = useState<{ id: string; name: string | null } | null>(
    searchParams.get('file_id') ? { id: searchParams.get('file_id')!, name: null } : null,
  )
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [selected, setSelected] = useState<LazadaAdsTransaction | null>(null)

  const [fileSearch, setFileSearch] = useState('')
  const [filePage, setFilePage] = useState(1)
  const [filePerPage, setFilePerPage] = useState(20)

  const allowed = can('lazada-ads.view')

  const { data: options } = useQuery<Options>({
    queryKey: ['lazada-ads-options'],
    queryFn: () => api.get('/lazada/ads-options').then((r) => r.data),
    enabled: allowed,
  })

  const txParams = {
    search: search || undefined, short_code: shortCode || undefined, segmentation: segmentation || undefined,
    sub_category: subCategory || undefined, wallet_type: walletType || undefined,
    start_date: startDate || undefined, end_date: endDate || undefined, file_id: fileFilter?.id,
  }

  const { data, isLoading, isFetching } = useQuery<TxResponse>({
    queryKey: ['lazada-ads', txParams, page, perPage],
    queryFn: () => api.get('/lazada/ads', { params: { ...txParams, page, per_page: perPage } }).then((r) => r.data),
    enabled: allowed && tab === 'transactions',
    placeholderData: keepPreviousData,
  })

  const { data: files, isLoading: filesLoading, isFetching: filesFetching } = useQuery<PaginatedResponse<LazadaAdsFile>>({
    queryKey: ['lazada-ads-files', fileSearch, shortCode, filePage, filePerPage],
    queryFn: () => api.get('/lazada/ads-files', {
      params: { search: fileSearch || undefined, short_code: shortCode || undefined, page: filePage, per_page: filePerPage },
    }).then((r) => r.data),
    enabled: allowed && tab === 'files',
    placeholderData: keepPreviousData,
  })

  const setTab = (t: 'transactions' | 'files') =>
    router.replace(t === 'files' ? `${PAGE_PATH}?tab=files` : PAGE_PATH, { scroll: false })

  // "ดูรายการ" on a file → transactions tab filtered to that file (setters and router are stable)
  const fileColumns = useMemo(() => buildFileColumns((f) => {
    setFileFilter({ id: String(f.id), name: f.file_name })
    setPage(1)
    router.replace(PAGE_PATH, { scroll: false })
  }), [router])

  if (!allowed) return <ErpNoAccess />

  const hasFilter = !!(search || shortCode || segmentation || subCategory || walletType || startDate || endDate || fileFilter)
  const resetFilters = () => {
    setSearch(''); setShortCode(''); setSegmentation(''); setSubCategory(''); setWalletType('')
    setStartDate(''); setEndDate(''); setFileFilter(null); setPage(1)
  }

  const tabCls = (active: boolean) =>
    `px-4 py-2 text-sm border-b-2 -mb-px transition-colors ${active ? 'border-[#0070F2] text-[#0070F2] font-semibold' : 'border-transparent text-[#6A6D70] hover:text-[#32363A]'}`

  const shopOptions = (options?.shops ?? []).map((s) => <option key={s.short_code} value={s.short_code}>{s.shop_name ?? s.short_code}</option>)

  return (
    <div className="space-y-0 text-[#32363A]">
      {/* Header */}
      <div className="bg-white border border-[#D9D9D9] px-4 py-2.5 flex items-center justify-between gap-4">
        <div>
          <p className="text-[10px] text-[#6A6D70] uppercase tracking-wide">Lazada / Ads</p>
          <h1 className="text-sm font-semibold text-[#32363A] leading-tight">รายการ Ads Lazada</h1>
          <p className="text-[11px] text-[#A9AEB3] mt-0.5 flex items-center gap-1">
            <Workflow className="w-3 h-3" />
            {SOURCE_NOTE}
          </p>
        </div>
        <span className="text-xs text-[#6A6D70] whitespace-nowrap">
          {tab === 'transactions'
            ? (isLoading ? '...' : `${fmtInt(data?.total ?? 0)} รายการ`)
            : (filesLoading ? '...' : `${fmtInt(files?.total ?? 0)} ไฟล์`)}
        </span>
      </div>

      {/* Tabs */}
      <div className="bg-white border-x border-b border-[#D9D9D9] px-2 flex">
        <button className={tabCls(tab === 'transactions')} onClick={() => setTab('transactions')}>รายการ Ads</button>
        <button className={tabCls(tab === 'files')} onClick={() => setTab('files')}>ไฟล์ Ads</button>
      </div>

      {tab === 'transactions' ? (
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
                    placeholder="Transaction ID, รายการ, Voucher..." className={`${inputCls} pl-7 w-60`} />
                </div>
              </SapInput>
              <SapInput label="ร้านค้า">
                <select value={shortCode} onChange={(e) => { setShortCode(e.target.value); setPage(1) }} className={`${inputCls} pr-7 min-w-[150px]`}>
                  <option value="">ทั้งหมด</option>
                  {shopOptions}
                </select>
              </SapInput>
              <SapInput label="ประเภท">
                <select value={segmentation} onChange={(e) => { setSegmentation(e.target.value); setPage(1) }} className={`${inputCls} pr-7 min-w-[120px]`}>
                  <option value="">ทั้งหมด</option>
                  {(options?.segmentations ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </SapInput>
              <SapInput label="รายการ">
                <select value={subCategory} onChange={(e) => { setSubCategory(e.target.value); setPage(1) }} className={`${inputCls} pr-7 min-w-[180px]`}>
                  <option value="">ทั้งหมด</option>
                  {(options?.sub_categories ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </SapInput>
              <SapInput label="กระเป๋าเงิน">
                <select value={walletType} onChange={(e) => { setWalletType(e.target.value); setPage(1) }} className={`${inputCls} pr-7 min-w-[110px]`}>
                  <option value="">ทั้งหมด</option>
                  {(options?.wallet_types ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </SapInput>
              <SapInput label="วันที่">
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

          <SummaryBar data={data} loading={isFetching} />

          <div className="bg-white border border-[#D9D9D9] border-t-0 overflow-hidden">
            <DataGrid<LazadaAdsTransaction>
              rowData={data?.data ?? []}
              columnDefs={TX_COLUMNS}
              initialLoading={isLoading}
              loading={isFetching}
              getRowId={(p) => String(p.data.id)}
              onRowClicked={(e) => { if (e.data) setSelected(e.data) }}
              rowClass="cursor-pointer"
              overlayNoRowsTemplate='<span class="text-[#6A6D70] text-sm">ไม่พบรายการ Ads</span>'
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
            จำนวนเงินติดลบ = ค่าโฆษณาที่ถูกหัก · บวก = เติมเงิน / ได้รับ Voucher · กรองวันที่ตามเวลาไทย · คลิกแถวเพื่อดูรายละเอียด · {SOURCE_NOTE}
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
                {shopOptions}
              </select>
            </SapInput>
          </div>
          <div className="bg-white border border-[#D9D9D9] border-t-0 overflow-hidden">
            <DataGrid<LazadaAdsFile>
              rowData={files?.data ?? []}
              columnDefs={fileColumns}
              initialLoading={filesLoading}
              loading={filesFetching}
              overlayNoRowsTemplate='<span class="text-[#6A6D70] text-sm">ไม่พบไฟล์ Ads</span>'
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
            “ไม่มีรายการ” = ร้านนั้นไม่มีค่าโฆษณาในช่วงวันที่ · “ดูรายการ” เพื่อดูรายการของไฟล์นั้น · {SOURCE_NOTE}
          </p>
        </>
      )}

      {selected && <TxDetail item={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

export default function LazadaAdsPage() {
  return (
    <Suspense>
      <LazadaAdsContent />
    </Suspense>
  )
}

'use client'

import api from '@/lib/api'
import { ShipmentAcceptanceJoin, ShipmentAcceptanceResponse, PostoneAccountType, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock, AlertTriangle, CheckCircle, GitMerge, Info, Download } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import * as XLSX from 'xlsx'
import type { ColDef, ColGroupDef, RowClassParams, RowStyle } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

function parseBuddhistDateStr(d: string): Date | null {
  const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[T ]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  let year = parseInt(m[3]);
  if (year < 100) year += 2500;
  if (year > 2400) year -= 543;
  if (year < 1900 || year > 2200) return null;
  const dt = new Date(year, parseInt(m[2]) - 1, parseInt(m[1]), m[4] ? parseInt(m[4]) : 0, m[5] ? parseInt(m[5]) : 0, m[6] ? parseInt(m[6]) : 0);
  return isNaN(dt.getTime()) ? null : dt;
}

function fmtDate(d: string | null) {
  if (!d) return '—'
  const normalized = d.includes('T') ? d : d.replace(' ', 'T');
  let dt = new Date(normalized);
  if (isNaN(dt.getTime())) {
    const parsed = parseBuddhistDateStr(d);
    if (!parsed) return d;
    dt = parsed;
  }
  return dt.toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

function fmtDateOnly(d: string | null) {
  if (!d) return '—'
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return String(d)
  return dt.toLocaleDateString('th-TH', { dateStyle: 'short' })
}

function fmtNum(n: number | null, decimals = 2) {
  if (n == null) return '—'
  return n.toLocaleString('th-TH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

function fmtKg(val: number | null) {
  if (val == null) return '—'
  const kg = val < 10 ? val : val / 1000
  return kg.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ฟังก์ชันแปลงน้ำหนักให้อยู่ในหน่วยกิโลกรัมเสมอ
function getKg(val: number | null) {
  if (val == null) return null
  // ถ้าค่าน้อยกว่า 10 ถือว่าเป็น Kg อยู่แล้ว (เช่น 0.0140)
  // ถ้ามากกว่า 10 ถือว่าเป็น กรัม ต้องหาร 1000 (เช่น 2348)
  return val < 10 ? val : val / 1000
}

// ฟังก์ชันสำหรับปัดทศนิยมจดหมายขึ้น 2 ตำแหน่ง (เช่น 0.0140 -> 0.02)
function calculateLetterKg(val: number | null) {
  if (val == null) return null
  const kg = getKg(val) as number
  // ป้องกันบั๊ก Float Precision ของ JS โดยใช้ Math.round ช่วยก่อนปัดเศษขึ้น
  return Math.ceil(Math.round(kg * 10000) / 100) / 100
}

// ฟังก์ชันสำหรับปัดเศษ EMS ขึ้นเป็นจำนวนเต็ม (เช่น 2.348 -> 3)
function calculateEmsKg(val: number | null) {
  if (val == null) return null
  const kg = getKg(val) as number
  return Math.ceil(kg)
}

type Col = ColDef<ShipmentAcceptanceJoin>

const hasPostone = (item: ShipmentAcceptanceJoin) => item.label_id !== null || item.tracking_no !== null
const fmtText = (v: unknown) => (v == null ? '—' : String(v))

/** Text column: "—" when null, Tailwind classes for colour/font. */
const txt = (field: Col['field'], headerName: string, width: number, cellClass: string, tooltip = false): Col => ({
  field,
  headerName,
  width,
  valueFormatter: (p) => fmtText(p.value),
  cellClass,
  ...(tooltip ? { tooltipField: field as Col['tooltipField'] } : {}),
})

/** Coloured group header (replaces the manual first header row). */
function group(headerName: string, bg: string, color: string, border: string, children: Col[]): ColGroupDef<ShipmentAcceptanceJoin> {
  return {
    headerName,
    headerClass: '[&_.ag-header-group-cell-label]:justify-center!',
    headerStyle: {
      backgroundColor: bg, color, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
      borderLeft: `1px solid ${border}`, borderRight: `1px solid ${border}`,
    },
    children,
  }
}

const STATUS_BG = '#EFF6FF' // blue-50
const STATUS_BORDER = '1px solid #DBEAFE' // blue-100

const columnDefs: (Col | ColGroupDef<ShipmentAcceptanceJoin>)[] = [
  group('', '#F8FAFC', '#94A3B8', '#E2E8F0', [
    {
      colId: 'status', headerName: '', width: 44, sortable: false, resizable: false,
      headerStyle: { backgroundColor: STATUS_BG, borderLeft: STATUS_BORDER, borderRight: STATUS_BORDER },
      cellStyle: { backgroundColor: STATUS_BG, borderLeft: STATUS_BORDER, borderRight: STATUS_BORDER },
      cellRenderer: (p: { data?: ShipmentAcceptanceJoin }) => !p.data ? null : (
        <span className="flex justify-center items-center h-full">
          {hasPostone(p.data)
            ? <CheckCircle className="w-3.5 h-3.5 text-green-500" />
            : <AlertTriangle className="w-3.5 h-3.5 text-red-400" />}
        </span>
      ),
    },
  ]),
  // Thailand Post columns
  group('ข้อมูลไปรษณีย์ (ไฟล์บริการ)', '#F0FDF4', '#22C55E', '#DCFCE7', [
    txt('tr_number', 'TR Number', 140, 'font-mono text-slate-600'),
    { field: 'deposit_datetime', headerName: 'วันฝากส่ง', width: 130, valueFormatter: (p) => fmtDate(p.value ?? null), cellClass: 'text-slate-500' },
    txt('recipient_name', 'ชื่อผู้รับ', 160, 'text-slate-700', true),
    txt('recipient_phone', 'เบอร์ผู้รับ', 120, 'font-mono text-slate-500'),
    txt('destination_code', 'รหัสปลายทาง', 110, 'text-slate-500'),
    txt('destination_name', 'ชื่อปลายทาง', 140, 'text-slate-600', true),
    {
      colId: 'weight', headerName: 'น้ำหนัก (g/Kg)', width: 120, type: 'rightAligned',
      valueGetter: (p) => p.data?.weight_grams ?? null,
      valueFormatter: (p) => {
        const item = p.data
        if (!item) return ''
        if (item.dl_calculated_cost != null) return fmtNum(calculateLetterKg(item.weight_grams), 2)
        if (item.ems_calculated_cost != null) return fmtNum(calculateEmsKg(item.weight_grams), 0)
        return fmtKg(item.weight_grams)
      },
      cellClass: (p) => p.data?.dl_calculated_cost != null ? 'font-semibold text-blue-600'
        : p.data?.ems_calculated_cost != null ? 'font-semibold text-orange-600' : 'text-slate-600',
    },
    txt('service_name', 'บริการ', 150, 'text-slate-600'),
    { field: 'service_fee', headerName: 'ค่าบริการ', width: 100, type: 'rightAligned', valueFormatter: (p) => fmtNum(p.value ?? null), cellClass: 'text-slate-700' },
    {
      colId: 'calculated_cost', headerName: 'ค่าส่ง (คำนวณ)', width: 120, type: 'rightAligned',
      valueGetter: (p) => p.data?.dl_calculated_cost ?? p.data?.ems_calculated_cost ?? null,
      valueFormatter: (p) => (p.value == null ? '—' : fmtNum(p.value as number, 0)),
      cellClass: (p) => p.data?.dl_calculated_cost != null ? 'font-semibold text-blue-600'
        : p.data?.ems_calculated_cost != null ? 'font-semibold text-orange-600' : 'text-slate-300',
    },
    txt('wallet_phone', 'เบอร์ Wallet', 120, 'font-mono text-slate-500'),
    {
      colId: 'office', headerName: 'ที่ทำการ', width: 140,
      valueGetter: (p) => p.data?.office_name ?? p.data?.office_code ?? null,
      valueFormatter: (p) => fmtText(p.value),
      cellClass: 'text-slate-500',
    },
  ]),
  // Postone columns
  group('เว็บ Postone', '#EFF6FF', '#3B82F6', '#DBEAFE', [
    txt('label_id', 'Label ID', 140, 'font-mono text-blue-600'),
    txt('product_details', 'Product Details', 160, 'font-mono text-slate-600', true),
    txt('pi_number', 'PI NO', 140, 'font-mono text-slate-600'),
    txt('so_number', 'SO NO', 140, 'font-mono text-slate-600'),
    txt('customer_name', 'ชื่อลูกค้า', 140, 'text-slate-700', true),
    { field: 'barcode', headerName: 'Tracking No', width: 150, valueFormatter: (p) => p.value ?? '', cellClass: 'font-mono text-slate-700' },
    { field: 'ps_cod_amount', headerName: 'COD', width: 100, type: 'rightAligned', valueFormatter: (p) => (p.value ? `฿${p.value}` : '—'), cellClass: 'text-slate-700' },
    txt('shipping_by', 'จัดส่งโดย', 120, 'text-slate-600'),
    txt('latest_status', 'สถานะล่าสุด', 140, 'text-slate-500', true),
    { field: 'due_date', headerName: 'Due Date', width: 110, valueFormatter: (p) => fmtDateOnly(p.value ?? null), cellClass: 'text-slate-400' },
  ]),
]

/** Unmatched rows (not yet in Postone) keep their light red tint (red-50 / 40%). */
function getRowStyle(p: RowClassParams<ShipmentAcceptanceJoin>): RowStyle | undefined {
  return p.data && !hasPostone(p.data) ? { backgroundColor: 'rgb(254 242 242 / 0.4)' } : undefined
}

function buildExcelRows(items: ShipmentAcceptanceJoin[]) {
  return items.map((item) => {
    // จัดการโลจิกน้ำหนักสำหรับ Export
    let excelKg: number | string = ''
    if (item.weight_grams != null) {
      if (item.dl_calculated_cost != null) {
        // จดหมาย: ปัดทศนิยมขึ้น 2 ตำแหน่ง
        excelKg = calculateLetterKg(item.weight_grams) as number
      } else if (item.ems_calculated_cost != null) {
        // EMS: แปลงเป็นกิโลกรัมแล้วปัดเศษขึ้นเป็นจำนวนเต็ม
        excelKg = calculateEmsKg(item.weight_grams) as number
      } else {
        // อื่นๆ ใช้การแปลงเป็นกิโลกรัมปกติ
        excelKg = item.weight_grams / 1000
      }
    }

    return {
      'Label ID': item.label_id,
      'ชื่อลูกค้า': item.customer_name ?? '',
      'รายละเอียดสินค้า': item.product_details ?? '',
      'PI Number': item.pi_number ?? '',
      'SO Number': item.so_number ?? '',
      'COD (เว็บ Postone)': item.ps_cod_amount ?? '',
      'จัดส่งโดย': item.shipping_by ?? '',
      'ค่าส่ง': item.shipping_cost ?? '',
      'Tracking No': item.barcode ?? '',
      'Due Date': item.due_date ?? '',
      'สถานะล่าสุด': item.latest_status ?? '',
      'ที่ทำการ': item.office_name ?? item.office_code ?? '',
      'TR Number': item.tr_number ?? '',
      'วันฝากส่ง': item.deposit_datetime ?? '',
      'ชื่อผู้รับ': item.recipient_name ?? '',
      'เบอร์ผู้รับ': item.recipient_phone ?? '',
      'รหัสปลายทาง': item.destination_code ?? '',
      'ชื่อปลายทาง': item.destination_name ?? '',
      'น้ำหนัก (g)': item.weight_grams ?? '',
      'น้ำหนัก (กก.)': excelKg,
      'บริการ': item.service_name ?? '',
      'ค่าบริการ': item.service_fee ?? '',
      'ค่าส่ง (คำนวณ)': item.dl_calculated_cost ?? item.ems_calculated_cost ?? '',
      'COD (ไฟล์ LINE)': item.thpa_cod_amount ?? '',
      'เบอร์ Wallet': item.wallet_phone ?? '',
    }
  })
}

export default function ShipmentAcceptancePage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [matchStatus, setMatchStatus] = useState('matched')
  const [serviceType, setServiceType] = useState('')
  const [accountType, setAccountType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [exporting, setExporting] = useState(false)

  const resetPage = () => setPage(1)

  const params = { search, match_status: matchStatus, service_type: serviceType || undefined, account_type: accountType || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined, page, per_page: perPage }

  const { data, isLoading, isFetching } = useQuery<ShipmentAcceptanceResponse>({
    queryKey: ['shipment-acceptance', search, matchStatus, serviceType, accountType, dateFrom, dateTo, page, perPage],
    queryFn: () =>
      api.get('/shipment-acceptance', { params }).then((r) => r.data),
    enabled: can('shipments.view'),
    placeholderData: keepPreviousData,
  })

  const { data: accountTypes } = useQuery<PaginatedResponse<PostoneAccountType>>({
    queryKey: ['account-types-all'],
    queryFn: () => api.get('/account-types', { params: { per_page: 100 } }).then((r) => r.data),
    enabled: can('shipments.view'),
  })

  if (!can('shipments.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  async function handleExport() {
    setExporting(true)
    try {
      const exportParams = { search, match_status: matchStatus, service_type: serviceType || undefined, account_type: accountType || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined }
      const res = await api.get('/shipment-acceptance/export', { params: exportParams })
      const rows = buildExcelRows(res.data as ShipmentAcceptanceJoin[])
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Shipment Report')
      const date = new Date().toISOString().slice(0, 10)
      XLSX.writeFile(wb, `shipment-acceptance-${date}.xlsx`)
    } catch (err) {
      console.error('Export failed:', err)
    } finally {
      setExporting(false)
    }
  }

  const items = data?.data ?? []
  const totalAll = data?.total_all ?? 0
  const matchedCount = data?.matched_count ?? 0
  const unmatchedCount = data?.unmatched_count ?? 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-800">เปรียบเทียบข้อมูลไปรษณีย์ (Data Reconciliation)</h1>
          <div className="relative group flex items-center">
            <Info className="w-4 h-4 text-slate-400 hover:text-slate-650 cursor-pointer transition-colors" />
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 hidden group-hover:block w-80 bg-slate-900 text-slate-100 text-xs rounded-lg py-2 px-3 shadow-xl z-20 pointer-events-none border border-slate-800 text-center font-normal leading-normal">
              เปรียบเทียบรายการจาก <span className="text-green-300 font-semibold">ข้อมูลไปรษณีย์ (ไฟล์บริการ)</span> กับข้อมูล <span className="text-blue-300 font-semibold">เว็บ Postone</span> โดยใช้ Barcode จับคู่ — แสดงว่ารายการไหนในไฟล์ LINE ยังไม่มีในระบบ Postone
              <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
            </div>
          </div>
        </div>
        <p className="text-slate-500 text-sm mt-1">ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} รายการ</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex items-center gap-4">
          <div className="p-2.5 bg-blue-50 rounded-lg">
            <GitMerge className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">รายการทั้งหมด (ไฟล์ LINE)</p>
            <p className="text-2xl font-bold text-slate-800">{totalAll > 0 ? totalAll.toLocaleString('th-TH') : '—'}</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex items-center gap-4">
          <div className="p-2.5 bg-green-50 rounded-lg">
            <CheckCircle className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">พบในเว็บ Postone แล้ว</p>
            <p className="text-2xl font-bold text-green-700">{data ? matchedCount.toLocaleString('th-TH') : '—'}</p>
          </div>
        </div>
        <div className="bg-white border border-red-100 rounded-xl px-5 py-4 flex items-center gap-4">
          <div className="p-2.5 bg-red-50 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">ยังไม่พบในเว็บ Postone</p>
            <p className="text-2xl font-bold text-red-600">{data ? unmatchedCount.toLocaleString('th-TH') : '—'}</p>
          </div>
        </div>
      </div>

      {/* Filters + Export */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPage() }}
            placeholder="Label ID, ชื่อลูกค้า, Tracking, TR No..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={matchStatus}
          onChange={(e) => { setMatchStatus(e.target.value); resetPage() }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">ทั้งหมด</option>
          <option value="matched">พบในเว็บ Postone</option>
          <option value="unmatched">ยังไม่พบในเว็บ Postone</option>
        </select>
        <select
          value={serviceType}
          onChange={(e) => { setServiceType(e.target.value); resetPage() }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">ทุกประเภทบริการ</option>
          <option value="EMS">EMS (ทั้งหมด)</option>
          <option value="EMS Jumbo">EMS Jumbo นำจ่าย</option>
          <option value="จดหมาย">จดหมาย</option>
          {/* <option value="พัสดุ">พัสดุ</option>
          <option value="ลงทะเบียน">ลงทะเบียน</option> */}
        </select>
        <select
          value={accountType}
          onChange={(e) => { setAccountType(e.target.value); resetPage() }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">ทุก Account Type</option>
          {accountTypes?.data?.map((at) => (
            <option key={at.id} value={at.name}>{at.name}</option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 whitespace-nowrap">วันฝากส่ง</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); resetPage() }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-slate-400 text-sm">—</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); resetPage() }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="ml-auto flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'กำลัง Export...' : 'Export Excel'}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<ShipmentAcceptanceJoin>
          rowData={items}
          columnDefs={columnDefs}
          getRowStyle={getRowStyle}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบข้อมูล</span>'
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

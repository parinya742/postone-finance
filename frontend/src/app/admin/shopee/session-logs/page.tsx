'use client'

import api from '@/lib/api'
import { ShopeeSessionLog, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState, useMemo, useCallback } from 'react'
import type { ColDef, ICellRendererParams, RowClassParams, RowStyle } from 'ag-grid-community'
import { Lock, History, CheckCircle2, XCircle, AlertTriangle, RefreshCw, Clock } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

// ---- helpers ----

function fmtDateTime(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

function fmtMs(ms: number | null) {
  if (ms == null) return '—'
  if (ms < 1000) return `${ms} ms`
  return `${(ms / 1000).toFixed(1)} s`
}

const STATUS_CFG: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  saved:              { label: 'Saved',            cls: 'bg-green-100 text-green-700',  icon: <CheckCircle2 className="w-3 h-3" /> },
  reused:             { label: 'Reused',           cls: 'bg-blue-100 text-blue-700',    icon: <RefreshCw className="w-3 h-3" /> },
  needs_manual_login: { label: 'ต้องล็อกอินเอง', cls: 'bg-yellow-100 text-yellow-700', icon: <AlertTriangle className="w-3 h-3" /> },
  timeout:            { label: 'Timeout',          cls: 'bg-orange-100 text-orange-700', icon: <Clock className="w-3 h-3" /> },
  error:              { label: 'Error',            cls: 'bg-red-100 text-red-600',      icon: <XCircle className="w-3 h-3" /> },
}

const TRIGGER_CFG: Record<string, string> = {
  api:    'bg-blue-50 text-blue-700',
  manual: 'bg-purple-50 text-purple-700',
  cli:    'bg-slate-100 text-slate-600',
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status] ?? { label: status, cls: 'bg-slate-100 text-slate-600', icon: null }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  )
}

function TriggerBadge({ by }: { by: string }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-mono font-medium ${TRIGGER_CFG[by] ?? 'bg-slate-100 text-slate-600'}`}>
      {by}
    </span>
  )
}

// ---- Grid columns ----

type LogCell = ICellRendererParams<ShopeeSessionLog>

function RunIdCell({ data }: LogCell) {
  if (!data) return null
  return (
    <span className="font-mono text-xs text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded"
      title={data.run_id}>
      {data.run_id.slice(0, 8)}
    </span>
  )
}

function ShopCell({ data }: LogCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      <p className="font-medium text-slate-700 text-xs">
        {data.shop_name !== data.seller_key ? data.shop_name : null}
      </p>
      <span className="font-mono text-xs text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
        {data.seller_key}
      </span>
    </div>
  )
}

function MissingReasonCell({ data }: LogCell) {
  if (!data) return null
  return (
    <div className="leading-tight py-1.5">
      {data.missing && (
        <span className="inline-block bg-yellow-50 text-yellow-700 border border-yellow-200 px-1.5 py-0.5 rounded font-mono mr-1 mb-0.5">
          missing: {data.missing}
        </span>
      )}
      {data.reason && (
        <span className="text-red-500 truncate block" title={data.reason}>
          {data.reason}
        </span>
      )}
      {!data.missing && !data.reason && <span className="text-slate-300">—</span>}
    </div>
  )
}

const COLUMN_DEFS: ColDef<ShopeeSessionLog>[] = [
  { field: 'created_at', headerName: 'วันที่-เวลา', width: 140, cellClass: 'text-xs text-slate-500', valueFormatter: (p) => fmtDateTime(p.value) },
  { field: 'run_id', headerName: 'Run ID', width: 110, cellRenderer: RunIdCell },
  { field: 'seller_key', headerName: 'ร้านค้า', width: 190, autoHeight: true, cellRenderer: ShopCell },
  { field: 'status', headerName: 'สถานะ', width: 150, cellClass: 'text-center', cellRenderer: (p: LogCell) => p.data ? <StatusBadge status={p.data.status} /> : null },
  { field: 'triggered_by', headerName: 'Trigger', width: 100, cellClass: 'text-center', cellRenderer: (p: LogCell) => p.data ? <TriggerBadge by={p.data.triggered_by} /> : null },
  { field: 'duration_ms', headerName: 'ระยะเวลา', width: 100, type: 'rightAligned', cellClass: 'text-xs text-slate-500', valueFormatter: (p) => fmtMs(p.value) },
  { field: 'reason', headerName: 'Missing / Reason', flex: 1, minWidth: 220, autoHeight: true, cellClass: 'text-xs text-slate-400', tooltipField: 'reason', cellRenderer: MissingReasonCell },
]

// ---- Page ----

export default function ShopeeSessionLogsPage() {
  const { can } = useAuth()
  const [sellerKey, setSellerKey] = useState('')
  const [status, setStatus] = useState('')
  const [triggeredBy, setTriggeredBy] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)

  const resetPage = () => setPage(1)
  const hasFilter = !!(sellerKey || status || triggeredBy || startDate || endDate)

  const { data, isLoading, refetch, isFetching } = useQuery<PaginatedResponse<ShopeeSessionLog>>({
    queryKey: ['shopee-session-logs', sellerKey, status, triggeredBy, startDate, endDate, page, perPage],
    queryFn: () =>
      api.get('/shopee/session-logs', {
        params: {
          seller_key:   sellerKey || undefined,
          status:       status || undefined,
          triggered_by: triggeredBy || undefined,
          start_date:   startDate || undefined,
          end_date:     endDate || undefined,
          page,
          per_page: perPage,
        },
      }).then((r) => r.data),
    enabled: can('shopee-sessions.view'),
    placeholderData: keepPreviousData,
  })

  const items = useMemo(() => data?.data ?? [], [data])

  // track run_id to alternate row background per run group
  const runColors = useMemo(() => {
    const map = new Map<string, boolean>()
    let toggle = false
    items.forEach((item) => {
      if (!map.has(item.run_id)) {
        map.set(item.run_id, toggle)
        toggle = !toggle
      }
    })
    return map
  }, [items])

  const getRowStyle = useCallback(
    (p: RowClassParams<ShopeeSessionLog>): RowStyle | undefined =>
      p.data && runColors.get(p.data.run_id) ? { backgroundColor: 'rgba(248, 250, 252, 0.6)' } : undefined,
    [runColors],
  )

  if (!can('shopee-sessions.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="w-6 h-6 text-orange-500" />
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Cookie Capture Logs</h1>
            <p className="text-slate-500 text-sm mt-0.5">ประวัติการ Capture Cookie ทุกครั้ง</p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-slate-600 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          รีเฟรช
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <input
          value={sellerKey}
          onChange={(e) => { setSellerKey(e.target.value); resetPage() }}
          placeholder="Seller Key..."
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono w-36 focus:outline-none focus:ring-2 focus:ring-orange-500"
        />

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); resetPage() }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
        >
          <option value="">ทุกสถานะ</option>
          <option value="saved">Saved</option>
          <option value="reused">Reused</option>
          <option value="needs_manual_login">ต้องล็อกอินเอง</option>
          <option value="timeout">Timeout</option>
          <option value="error">Error</option>
        </select>

        <select
          value={triggeredBy}
          onChange={(e) => { setTriggeredBy(e.target.value); resetPage() }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
        >
          <option value="">ทุก Trigger</option>
          <option value="api">api</option>
          <option value="manual">manual</option>
          <option value="cli">cli</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => { setStartDate(e.target.value); resetPage() }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="วันที่เริ่ม"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => { setEndDate(e.target.value); resetPage() }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          title="วันที่สิ้นสุด"
        />

        {hasFilter && (
          <button
            onClick={() => { setSellerKey(''); setStatus(''); setTriggeredBy(''); setStartDate(''); setEndDate(''); resetPage() }}
            className="px-3 py-2 text-sm text-slate-500 hover:text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<ShopeeSessionLog>
          rowData={items}
          columnDefs={COLUMN_DEFS}
          getRowStyle={getRowStyle}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบ Capture Log</span>'
        />
        {data && (
          <ServerPagination
            page={data.current_page ?? page}
            lastPage={data.last_page}
            total={data.total}
            perPage={perPage}
            onPageChange={setPage}
            onPerPageChange={(n) => { setPerPage(n); resetPage() }}
          />
        )}
      </div>

      <p className="text-xs text-slate-400">
        แถวสีต่างกันแบ่งตาม Run ID — 1 Run = 1 การ Capture ที่ระบบเรียก (อาจมีหลายร้านค้า)
      </p>
    </div>
  )
}

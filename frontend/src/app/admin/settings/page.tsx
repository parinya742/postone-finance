'use client'

import api from '@/lib/api'
import { AuditLog, PaginatedResponse } from '@/lib/types'
import { useAuth } from '@/context/AuthContext'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import {
  Settings,
  Lock,
  ClipboardList,
  Search,
  RefreshCw,
  Tag,
  Hash,
  Filter,
} from 'lucide-react'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

// ─── helpers ────────────────────────────────────────────────────────────────

function fmtDate(val: string | null) {
  if (!val) return '—'
  return new Intl.DateTimeFormat('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(val))
}

const ACTION_COLORS: Record<string, string> = {
  create: 'bg-emerald-100 text-emerald-700',
  update: 'bg-blue-100 text-blue-700',
  delete: 'bg-red-100 text-red-700',
  login: 'bg-violet-100 text-violet-700',
  logout: 'bg-slate-100 text-slate-600',
}

function ActionBadge({ action }: { action: string }) {
  const base = ACTION_COLORS[action.toLowerCase()] ?? 'bg-amber-100 text-amber-700'
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${base}`}>
      {action}
    </span>
  )
}

// ─── Audit Log Tab ────────────────────────────────────────────────────────────

const AUDIT_LOG_COLUMNS: ColDef<AuditLog>[] = [
  {
    field: 'created_at',
    headerName: 'วันที่',
    width: 200,
    cellClass: 'text-xs text-slate-500',
    valueFormatter: (p) => fmtDate(p.value ?? null),
  },
  {
    field: 'user_name',
    headerName: 'ผู้ใช้',
    width: 180,
    autoHeight: true,
    cellClass: 'py-1.5 leading-tight',
    cellRenderer: ({ data: log }: ICellRendererParams<AuditLog>) =>
      log ? (
        <div>
          <div className="font-medium text-slate-700 text-xs">{log.user_name}</div>
          {log.user_id && <div className="text-slate-400 text-xs">ID: {log.user_id}</div>}
        </div>
      ) : null,
  },
  {
    field: 'action',
    headerName: 'Action',
    width: 120,
    cellRenderer: ({ value }: ICellRendererParams<AuditLog, string>) =>
      value ? <ActionBadge action={value} /> : null,
  },
  {
    field: 'target_type',
    headerName: 'Target Type',
    width: 160,
    cellClass: 'text-xs text-slate-600',
    cellRenderer: ({ value }: ICellRendererParams<AuditLog, string>) => (
      <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">{value}</span>
    ),
  },
  {
    field: 'target_name',
    headerName: 'Target Name',
    flex: 1,
    minWidth: 200,
    tooltipField: 'target_name',
    cellClass: 'text-xs text-slate-700',
  },
  {
    field: 'ip_address',
    headerName: 'IP Address',
    width: 150,
    cellClass: 'text-xs text-slate-500 font-mono',
  },
]

function AuditLogTab() {
  const [page, setPage] = useState(1)
  const [targetType, setTargetType] = useState('')
  const [targetId, setTargetId] = useState('')
  const [search, setSearch] = useState({ targetType: '', targetId: '' })
  const [perPage, setPerPage] = useState(20)

  const { data, isLoading, isFetching, refetch } = useQuery<PaginatedResponse<AuditLog>>({
    queryKey: ['audit-logs', page, perPage, search.targetType, search.targetId],
    queryFn: () =>
      api
        .get('/audit-logs', {
          params: {
            page,
            per_page: perPage,
            ...(search.targetType ? { target_type: search.targetType } : {}),
            ...(search.targetId ? { target_id: search.targetId } : {}),
          },
        })
        .then((r) => r.data),
    placeholderData: keepPreviousData,
  })

  const logs = data?.data ?? []
  const lastPage = data?.last_page ?? 1
  const total = data?.total ?? 0

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearch({ targetType: targetType.trim(), targetId: targetId.trim() })
    setPage(1)
  }

  function handleReset() {
    setTargetType('')
    setTargetId('')
    setSearch({ targetType: '', targetId: '' })
    setPage(1)
  }

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <form
        onSubmit={handleSearch}
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-3"
      >
        <div className="flex flex-col gap-1 min-w-[180px]">
          <label className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <Tag className="w-3.5 h-3.5" /> Target Type
          </label>
          <input
            type="text"
            value={targetType}
            onChange={(e) => setTargetType(e.target.value)}
            placeholder="เช่น User, Role..."
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent"
          />
        </div>

        <div className="flex flex-col gap-1 min-w-[140px]">
          <label className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <Hash className="w-3.5 h-3.5" /> Target ID
          </label>
          <input
            type="number"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            placeholder="ID"
            min={0}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent"
          />
        </div>

        <div className="flex gap-2 ml-auto">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Filter className="w-3.5 h-3.5" />
            รีเซ็ต
          </button>
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-1.5 text-sm bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            ค้นหา
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            title="รีเฟรช"
            className="p-1.5 text-slate-400 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </form>

      {/* Summary */}
      {!isLoading && (
        <p className="text-xs text-slate-400">
          พบทั้งหมด <span className="font-semibold text-slate-600">{total.toLocaleString()}</span> รายการ
        </p>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <DataGrid<AuditLog>
          rowData={logs}
          columnDefs={AUDIT_LOG_COLUMNS}
          initialLoading={isLoading}
          loading={isFetching}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบข้อมูล Audit Log</span>'
        />
        <ServerPagination
          page={data?.current_page ?? page}
          lastPage={lastPage}
          total={total}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={(n) => { setPerPage(n); setPage(1) }}
        />
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type TabId = 'general' | 'audit-log'

const ALL_TABS: { id: TabId; label: string; icon: React.ReactNode; permission?: string }[] = [
  { id: 'general', label: 'ทั่วไป', icon: <Settings className="w-4 h-4" /> },
  { id: 'audit-log', label: 'Audit Log', icon: <ClipboardList className="w-4 h-4" />, permission: 'audit_logs.view' },
]

export default function SettingsPage() {
  const { can } = useAuth()
  const [activeTab, setActiveTab] = useState<TabId>('general')

  if (!can('settings.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  // Only show tabs the current user is allowed to see
  const visibleTabs = ALL_TABS.filter((tab) => !tab.permission || can(tab.permission))

  // If the active tab got hidden (permission revoked), fall back to 'general'
  const safeTab = visibleTabs.find((t) => t.id === activeTab) ? activeTab : 'general'

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <div className="flex items-center gap-2">
          <Settings className="w-6 h-6 text-slate-600" />
          <h1 className="text-2xl font-bold text-slate-800">ตั้งค่าระบบ</h1>
        </div>
        <p className="text-slate-500 text-sm mt-1">จัดการการตั้งค่าทั่วไปของระบบ</p>
      </div>

      {/* Tab bar — only renders tabs the user can access */}
      <div className="flex gap-1 border-b border-slate-200">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${
              safeTab === tab.id
                ? 'border-violet-600 text-violet-700 bg-violet-50'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {safeTab === 'general' && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center text-slate-400 gap-3">
          <Settings className="w-10 h-10 opacity-30" />
          <p className="text-sm">ยังไม่มีการตั้งค่าในขณะนี้</p>
        </div>
      )}

      {safeTab === 'audit-log' && can('audit_logs.view') && <AuditLogTab />}

      {/* Fallback guard — shown only if tab is active but permission is missing */}
      {safeTab === 'audit-log' && !can('audit_logs.view') && (
        <div className="flex flex-col items-center justify-center h-64 text-slate-400">
          <Lock className="w-12 h-12 mb-3" />
          <p className="font-medium">ไม่มีสิทธิ์ดู Audit Log</p>
        </div>
      )}
    </div>
  )
}

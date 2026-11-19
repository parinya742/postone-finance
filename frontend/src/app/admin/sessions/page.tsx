'use client'

import api from '@/lib/api'
import { PostoneSession, PaginatedResponse } from '@/lib/types'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useState, useMemo } from 'react'
import { Search, Lock, Trash2, Circle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import clsx from 'clsx'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-slate-100 text-slate-500',
}

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })
}

export default function SessionsPage() {
  const { can } = useAuth()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<PostoneSession>>({
    queryKey: ['postone-sessions', search, statusFilter, page, perPage],
    queryFn: () =>
      api.get('/postone-sessions', { params: { search, status: statusFilter, page, per_page: perPage } }).then((r) => r.data),
    enabled: can('sessions.view'),
    placeholderData: keepPreviousData,
  })

  const deleteSession = useMutation({
    mutationFn: (id: number) => api.delete(`/postone-sessions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['postone-sessions'] }),
  })

  const canDelete = can('sessions.delete')
  const deleteMutate = deleteSession.mutate

  const columnDefs = useMemo<ColDef<PostoneSession>[]>(
    () => [
      { field: 'username', headerName: 'Username', width: 180, pinned: 'left', cellClass: 'font-medium text-slate-800' },
      { field: 'postone_uid', headerName: 'UID', width: 200, cellClass: 'text-slate-500 font-mono text-xs' },
      {
        field: 'status',
        headerName: 'สถานะ',
        width: 130,
        cellRenderer: ({ data: item }: ICellRendererParams<PostoneSession>) =>
          item ? (
            <span className={clsx('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium', STATUS_COLORS[item.status] ?? 'bg-slate-100 text-slate-500')}>
              <Circle className="w-1.5 h-1.5 fill-current" />
              {item.status}
            </span>
          ) : null,
      },
      { field: 'login_at', headerName: 'เข้าสู่ระบบ', width: 170, cellClass: 'text-slate-500 text-xs', valueFormatter: (p) => fmtDate(p.value ?? null) },
      { field: 'last_used_at', headerName: 'ใช้งานล่าสุด', width: 170, cellClass: 'text-slate-500 text-xs', valueFormatter: (p) => fmtDate(p.value ?? null) },
      {
        colId: 'actions',
        headerName: '',
        width: 70,
        pinned: 'right',
        sortable: false,
        resizable: false,
        cellRenderer: ({ data: item }: ICellRendererParams<PostoneSession>) =>
          item && canDelete ? (
            <button
              onClick={() => { if (confirm(`ลบ session ของ "${item.username}"?`)) deleteMutate(item.id) }}
              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : null,
      },
    ],
    [canDelete, deleteMutate],
  )

  if (!can('sessions.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  const items = data?.data ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Postone Sessions</h1>
          <p className="text-slate-500 text-sm mt-1">ทั้งหมด {data?.total ?? 0} sessions</p>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="ค้นหา username..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">ทุกสถานะ</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<PostoneSession>
          rowData={items}
          columnDefs={columnDefs}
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

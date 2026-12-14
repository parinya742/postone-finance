'use client'

import api from '@/lib/api'
import { SoDocument, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

const SOURCE_BADGE: Record<string, string> = {
  SO: 'bg-blue-50 text-blue-700',
  OO: 'bg-amber-50 text-amber-700',
  IO: 'bg-emerald-50 text-emerald-700',
  Other: 'bg-slate-100 text-slate-600',
}

function SourceTypeBadge({ value }: ICellRendererParams<SoDocument, SoDocument['SourceType']>) {
  if (!value) return null
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${SOURCE_BADGE[value] ?? SOURCE_BADGE.Other}`}>
      {value}
    </span>
  )
}

const mono = 'font-mono'

const columnDefs: ColDef<SoDocument>[] = [
  { field: 'SourceType', headerName: 'Type', pinned: 'left', width: 90, cellRenderer: SourceTypeBadge },
  { field: 'SODate', width: 110, cellClass: `${mono} text-blue-700` },
  { field: 'SONo', pinned: 'left', width: 140, cellClass: mono },
  { field: 'SOStatus', width: 100 },
  { field: 'OODate', width: 110, cellClass: mono },
  { field: 'OONo', width: 140, cellClass: mono },
  { field: 'IODate', width: 110, cellClass: mono },
  { field: 'IONo', width: 140, cellClass: mono },
  { field: 'PIDate', width: 110, cellClass: mono },
  { field: 'PINo', width: 140, cellClass: mono },
  { field: 'PIStatus', width: 100 },
  { field: 'DINo', width: 140, cellClass: mono },
  { field: 'SINo', width: 140, cellClass: mono },
  { field: 'DTNo', width: 140, cellClass: mono },
  { field: 'RefPONo', width: 140 },
  { field: 'CustId', width: 110 },
  { field: 'CustType', width: 100 },
  { field: 'CustName', width: 240, tooltipField: 'CustName' },
  { field: 'CountItem', width: 100, type: 'rightAligned' },
  { field: 'SaleReptId', width: 110 },
  { field: 'SaleReptName', width: 180 },
  { field: 'CreateBy', width: 110 },
  { field: 'CreateByName', width: 180 },
  { field: 'SORemark', width: 220, tooltipField: 'SORemark' },
  { field: 'ACCRemark', width: 220, tooltipField: 'ACCRemark' },
]

const SOURCE_FILTERS = ['', 'SO', 'OO', 'IO'] as const

export default function SoDocumentsPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [sourceType, setSourceType] = useState<string>('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<SoDocument>>({
    queryKey: ['iscode-so-documents', search, sourceType, page, perPage],
    queryFn: () =>
      api
        .get('/iscode/so-documents', {
          params: { search, source_type: sourceType || undefined, page, per_page: perPage },
        })
        .then((r) => r.data),
    enabled: can('iscode.view'),
    placeholderData: keepPreviousData,
  })

  if (!can('iscode.view')) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">เอกสาร SO / OO / IO</h1>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} รายการ · ISCODE Replication
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-50 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="SONo, OONo, IONo, PINo, DINo, DTNo, CustName..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={sourceType}
          onChange={(e) => { setSourceType(e.target.value); setPage(1) }}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {SOURCE_FILTERS.map((s) => (
            <option key={s} value={s}>{s || 'ทุกประเภท'}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<SoDocument>
          rowData={data?.data ?? []}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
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

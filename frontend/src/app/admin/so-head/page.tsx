'use client'

import api from '@/lib/api'
import { SoHead, PaginatedResponse } from '@/lib/types'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { Search, Lock } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/ui/DataGrid'
import ServerPagination from '@/components/ui/ServerPagination'

const mono = 'font-mono'

const columnDefs: ColDef<SoHead>[] = [
  { field: 'SODate', pinned: 'left', width: 110, cellClass: `${mono} text-blue-700` },
  { field: 'SoNo', pinned: 'left', width: 140, cellClass: mono },
  { field: 'PINo', width: 140, cellClass: mono },
  { field: 'DINo', width: 140, cellClass: mono },
  { field: 'PONo', width: 140 },
  { field: 'CustID', width: 120 },
  { field: 'CustName', width: 240 },
  { field: 'NumOfItem', width: 110, type: 'rightAligned' },
  { field: 'FieldSaleID', width: 120 },
  { field: 'FieldSaleName', width: 180 },
  { field: 'CreateBy', width: 110 },
  { field: 'CreateByName', width: 180 },
  { field: 'DocRemark', width: 220, tooltipField: 'DocRemark' },
  { field: 'ACCRemark', width: 220, tooltipField: 'ACCRemark' },
]

export default function SoHeadPage() {
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)

  const { data, isLoading, isFetching } = useQuery<PaginatedResponse<SoHead>>({
    queryKey: ['iscode-so-head', search, page, perPage],
    queryFn: () =>
      api.get('/iscode/so-head', { params: { search, page, per_page: perPage } }).then((r) => r.data),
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
        <h1 className="text-2xl font-bold text-slate-800">SO Head</h1>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total?.toLocaleString('th-TH') ?? 0} รายการ · ISCODE
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-50 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="CustName, SoNo, PINo, DINo, PONo..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<SoHead>
          rowData={data?.data ?? []}
          columnDefs={columnDefs}
          getRowId={(p) => p.data.SoNo ?? JSON.stringify(p.data)}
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

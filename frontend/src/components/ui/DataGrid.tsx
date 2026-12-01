'use client'

import { AgGridReact, type AgGridReactProps } from 'ag-grid-react'
import { AllCommunityModule, ModuleRegistry, themeQuartz, type ColDef } from 'ag-grid-community'
import { useMemo } from 'react'

ModuleRegistry.registerModules([AllCommunityModule])

/** Shared AG Grid theme, tuned to match the existing Tailwind tables. */
export const gridTheme = themeQuartz.withParams({
  fontFamily: 'inherit',
  fontSize: 12,
  headerFontSize: 12,
  headerFontWeight: 600,
  accentColor: '#0070F2',
  foregroundColor: '#32363A',
  headerTextColor: '#475569',
  headerBackgroundColor: '#F8FAFC',
  borderColor: '#E2E8F0',
  rowHoverColor: '#F1F5F9',
  oddRowBackgroundColor: '#FFFFFF',
  wrapperBorder: false,
  wrapperBorderRadius: 0,
  spacing: 6,
})

const isEmpty = (v: unknown) => v === null || v === undefined || v === ''

type DataGridProps<T> = Omit<AgGridReactProps<T>, 'theme'> & {
  /** true while the first page is loading — shows skeleton rows. */
  initialLoading?: boolean
}

/**
 * Thin AgGridReact wrapper with the app's theme and defaults:
 * sortable + resizable columns, "—" for empty cells, selectable text, auto height.
 * Pass `defaultColDef` to extend (it is merged over the base defaults).
 */
export default function DataGrid<T>({ initialLoading, loading, defaultColDef, ...props }: DataGridProps<T>) {
  const mergedDefaultColDef = useMemo<ColDef<T>>(
    () => ({
      sortable: true,
      resizable: true,
      valueFormatter: (p) => (isEmpty(p.value) ? '—' : String(p.value)),
      ...defaultColDef,
    }),
    [defaultColDef],
  )

  return (
    <AgGridReact<T>
      theme={gridTheme}
      domLayout="autoHeight"
      enableCellTextSelection
      ensureDomOrder
      tooltipShowDelay={300}
      overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบข้อมูล</span>'
      loading={loading || initialLoading}
      loadingRows={initialLoading}
      defaultColDef={mergedDefaultColDef}
      {...props}
    />
  )
}

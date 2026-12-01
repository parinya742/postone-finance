'use client'

export const PAGE_SIZES = [20, 50, 100]

type Props = {
  page: number
  lastPage: number
  total: number
  perPage: number
  onPageChange: (page: number) => void
  onPerPageChange: (perPage: number) => void
}

/** Footer bar for server-paginated (Laravel `paginate()`) tables. */
export default function ServerPagination({ page, lastPage, total, perPage, onPageChange, onPerPageChange }: Props) {
  // Keep a page's original default size (e.g. 12, 15) selectable alongside the standard ones.
  const sizes = PAGE_SIZES.includes(perPage) ? PAGE_SIZES : [perPage, ...PAGE_SIZES].sort((a, b) => a - b)

  return (
    <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap gap-3 items-center justify-between text-sm text-slate-500">
      <div className="flex items-center gap-3">
        <span>
          หน้า {page} จาก {lastPage} (ทั้งหมด {total.toLocaleString('th-TH')} รายการ)
        </span>
        <select
          value={perPage}
          onChange={(e) => onPerPageChange(Number(e.target.value))}
          className="px-2 py-1 border border-slate-300 rounded-lg text-sm"
        >
          {sizes.map((n) => <option key={n} value={n}>{n} / หน้า</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="px-3 py-1.5 border border-slate-300 rounded-lg disabled:opacity-50 hover:bg-slate-50">ก่อนหน้า</button>
        <button disabled={page >= lastPage} onClick={() => onPageChange(page + 1)} className="px-3 py-1.5 border border-slate-300 rounded-lg disabled:opacity-50 hover:bg-slate-50">ถัดไป</button>
      </div>
    </div>
  )
}

// Formatting shared by the "แก้วันที่รับฝาก" dialog (line-files) and the deposit-date history page.

/** "2026-12-01" → "1 ธ.ค. 2569" */
export const fmtDay = (d: string | null | undefined) =>
  d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString('th-TH', { dateStyle: 'medium' }) : '—'

/** One day, or "min – max" when the file's rows span several days */
export const fmtDayRange = (min: string | null | undefined, max: string | null | undefined) =>
  !min ? '—' : !max || min === max ? fmtDay(min) : `${fmtDay(min)} – ${fmtDay(max)}`

export const fmtBaht = (n: number | null | undefined) =>
  `฿${Number(n ?? 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const fmtDateTime = (d: string | null | undefined) =>
  d ? new Date(d.replace(' ', 'T')).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '—'

export const ACTION_LABEL = {
  update_deposit_date: 'แก้วันที่',
  reset_deposit_date: 'คืนค่าเดิม',
} as const

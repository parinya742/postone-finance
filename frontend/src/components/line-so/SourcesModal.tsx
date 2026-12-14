'use client'

import api from '@/lib/api'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { Database, ExternalLink, FileSpreadsheet, Filter, Info, Package, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { fmtBaht, fmtDateTime, fmtDay, fmtDayRange } from '@/components/line-files/depositDate'

type MatchCounts = { replication: number; old: number; none: number }

export type SourceFileFilter = { id: number; name: string | null; sub?: string | null }

interface SourceFile {
  file_id: number | null
  file_name: string | null
  source_type: string | null
  imported_by: string | null
  created_at: string | null
  deposit_date: string | null
  deposit_date_note: string | null
  rows: number
  fee: number
  date_min: string | null
  date_max: string | null
  match: MatchCounts
  sub_files: { name: string | null; rows: number; fee: number }[]
}

interface SourcesResponse {
  total: number
  truncated: boolean
  service_fee: number
  match: MatchCounts
  files: SourceFile[]
  postone: {
    in_postone: number
    not_in_postone: number
    export_files: { export_file_id: number | null; rows: number; file_name: string | null; s3_url: string | null; account_name: string | null; created_at: string | null }[]
    account_types: { name: string | null; rows: number }[]
  }
  doc_keys: Record<'pi_number' | 'fi_number' | 'so_number' | 'di_number' | 'product_details' | 'none', number>
}

const SOURCE_TYPE_LABEL: Record<string, string> = {
  line_bot: 'LINE Bot',
  manual: 'อัปโหลดเอง',
  upload: 'อัปโหลดเอง',
}

const DOC_KEY_LABEL: { key: keyof SourcesResponse['doc_keys']; label: string; hint: string }[] = [
  { key: 'pi_number', label: 'PI No (Postone)', hint: 'คอลัมน์ pi_number ของรายการพัสดุ Postone' },
  { key: 'fi_number', label: 'FI No (Postone)', hint: 'คอลัมน์ fi_number' },
  { key: 'so_number', label: 'SO No (Postone)', hint: 'คอลัมน์ so_number' },
  { key: 'di_number', label: 'DI No (Postone)', hint: 'คอลัมน์ di_number' },
  { key: 'product_details', label: 'เลขเอกสารในรายละเอียดสินค้า', hint: 'เช่น "ส่งของแถม DT-261100039", "PIIO-261100519"' },
  { key: 'none', label: 'ไม่มีเลขเอกสาร', hint: 'ไม่มีเลข PI / SO / DI / DT ให้ใช้จับคู่' },
]

const num = (n: number) => n.toLocaleString('th-TH')
const pct = (n: number, total: number) => (total > 0 ? `${Math.round((n / total) * 100)}%` : '—')

function MatchBar({ match, total }: { match: MatchCounts; total: number }) {
  if (total === 0) return null
  const seg = (n: number, cls: string) => n > 0 && <div className={cls} style={{ width: `${(n / total) * 100}%` }} />
  return (
    <div className="flex h-1.5 w-full rounded-full overflow-hidden bg-slate-100">
      {seg(match.replication, 'bg-[#0070F2]')}
      {seg(match.old, 'bg-[#E9730C]')}
      {seg(match.none, 'bg-slate-300')}
    </div>
  )
}

function Section({ icon: Icon, title, sub, children }: { icon: typeof Info; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
          <Icon className="w-4 h-4 text-[#0070F2]" />
          {title}
        </h3>
        {sub && <p className="text-xs text-slate-500 mt-0.5 ml-6">{sub}</p>}
      </div>
      {children}
    </section>
  )
}

/**
 * "อ้างอิง": where the filtered rows come from — service files (LINE), Postone shipments and their export files,
 * the document number each row was matched by, and the ISCODE base that supplied customer / sales data.
 */
export default function SourcesModal({
  params,
  filterLabels,
  onPickFile,
  onClose,
}: {
  params: Record<string, string | number | undefined>
  filterLabels: string[]
  onPickFile: (f: SourceFileFilter) => void
  onClose: () => void
}) {
  const { can } = useAuth()
  const canOpenFile = can('line-files.view')

  const { data, isLoading, isError } = useQuery<SourcesResponse>({
    queryKey: ['line-so-replication-sources', params],
    queryFn: () => api.get('/iscode/line-so-replication/sources', { params }).then((r) => r.data),
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-5xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="font-semibold text-slate-800 flex items-center gap-2">
              <Info className="w-5 h-5 text-[#0070F2]" />
              อ้างอิงที่มาของข้อมูล
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              {filterLabels.length === 0
                ? <span className="text-slate-500">ไม่ได้กรอง (ข้อมูลทั้งหมด)</span>
                : filterLabels.map((l) => <span key={l} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">{l}</span>)}
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 shrink-0"><X className="w-5 h-5" /></button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-6">
          {isLoading && <p className="text-sm text-slate-500 animate-pulse py-10 text-center">กำลังรวบรวมที่มาของข้อมูล...</p>}
          {isError && <p className="text-sm text-red-600 py-10 text-center">โหลดข้อมูลอ้างอิงไม่สำเร็จ</p>}

          {data && (
            <>
              {data.truncated && (
                <p className="text-xs text-[#C44500] bg-[#FEF7F1] border border-[#F8C592] rounded px-3 py-2">
                  ข้อมูลเกิน 50,000 รายการ — แสดงเฉพาะ 50,000 รายการแรก กรุณากรองให้แคบลง
                </p>
              )}

              {/* Overview */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">พัสดุที่กรองได้</div>
                  <div className="text-lg font-semibold text-slate-800">{num(data.total)}</div>
                  <div className="text-xs text-slate-500">จาก {num(data.files.length)} ไฟล์บริการ</div>
                </div>
                <div className="rounded-lg border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">ค่าบริการรวม (ไฟล์บริการ)</div>
                  <div className="text-lg font-semibold text-slate-800">{fmtBaht(data.service_fee)}</div>
                </div>
                <div className="rounded-lg border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">พบในรายการพัสดุ Postone</div>
                  <div className="text-lg font-semibold text-slate-800">{num(data.postone.in_postone)} <span className="text-xs font-normal text-slate-500">({pct(data.postone.in_postone, data.total)})</span></div>
                  <div className="text-xs text-slate-500">ไม่พบ {num(data.postone.not_in_postone)}</div>
                </div>
                <div className="rounded-lg border border-slate-200 px-3 py-2 space-y-1">
                  <div className="text-xs text-slate-500">ข้อมูลลูกค้า (ISCODE)</div>
                  <MatchBar match={data.match} total={data.total} />
                  <div className="text-xs space-y-0.5">
                    <div className="flex justify-between"><span className="text-[#0070F2]">● Replication</span><span>{num(data.match.replication)}</span></div>
                    <div className="flex justify-between"><span className="text-[#E9730C]">● Base เก่า</span><span>{num(data.match.old)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">● ไม่พบ</span><span>{num(data.match.none)}</span></div>
                  </div>
                </div>
              </div>

              {/* Service files */}
              <Section
                icon={FileSpreadsheet}
                title="1. ไฟล์บริการไปรษณีย์ (LINE)"
                sub="ที่มาของ วันฝากส่ง · Barcode · ปลายทาง · น้ำหนัก · บริการ · ค่าบริการ — กด “ดูพัสดุ” เพื่อกรองตารางเฉพาะไฟล์นั้น"
              >
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="text-left font-medium px-3 py-2">ไฟล์</th>
                        <th className="text-left font-medium px-3 py-2 whitespace-nowrap">ส่งเข้าระบบ</th>
                        <th className="text-left font-medium px-3 py-2 whitespace-nowrap">วันฝากส่ง</th>
                        <th className="text-right font-medium px-3 py-2">พัสดุ</th>
                        <th className="text-right font-medium px-3 py-2 whitespace-nowrap">ค่าบริการ</th>
                        <th className="text-left font-medium px-3 py-2 w-32 whitespace-nowrap">พบใน ISCODE</th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.files.map((f) => (
                        <FileRows key={f.file_id ?? 'none'} f={f} canOpenFile={canOpenFile} onPickFile={onPickFile} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>

              {/* Postone */}
              <Section
                icon={Package}
                title="2. รายการพัสดุ Postone"
                sub="ที่มาของ ชื่อผู้รับ · สินค้า · แผนกที่ส่ง · เลข PI / SO / DI — จับคู่กับไฟล์บริการด้วย Barcode = Tracking No"
              >
                <div className="grid md:grid-cols-3 gap-3">
                  <div className="md:col-span-2 border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="text-left font-medium px-3 py-2">ไฟล์ Export จาก Postone (ล่าสุดที่มีพัสดุนั้น)</th>
                          <th className="text-left font-medium px-3 py-2">บัญชี</th>
                          <th className="text-left font-medium px-3 py-2 whitespace-nowrap">ดึงข้อมูลเมื่อ</th>
                          <th className="text-right font-medium px-3 py-2">พัสดุ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.postone.export_files.map((e) => (
                          <tr key={e.export_file_id ?? 'none'}>
                            <td className="px-3 py-1.5 font-mono break-all">
                              {e.export_file_id == null
                                ? <span className="text-slate-400 font-sans">ไม่ระบุไฟล์</span>
                                : e.s3_url
                                  ? <a href={e.s3_url} target="_blank" rel="noreferrer" className="text-[#0070F2] hover:underline inline-flex items-center gap-1">{e.file_name}<ExternalLink className="w-3 h-3 shrink-0" /></a>
                                  : (e.file_name ?? `#${e.export_file_id}`)}
                            </td>
                            <td className="px-3 py-1.5 whitespace-nowrap">{e.account_name ?? '—'}</td>
                            <td className="px-3 py-1.5 whitespace-nowrap text-slate-500">{fmtDateTime(e.created_at)}</td>
                            <td className="px-3 py-1.5 text-right">{num(e.rows)}</td>
                          </tr>
                        ))}
                        {data.postone.not_in_postone > 0 && (
                          <tr className="bg-[#FEF7F1]">
                            <td className="px-3 py-1.5 text-[#C44500]" colSpan={3}>ไม่พบใน Postone (Barcode ไม่ตรงกับ Tracking No ใด)</td>
                            <td className="px-3 py-1.5 text-right text-[#C44500]">{num(data.postone.not_in_postone)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="border border-slate-200 rounded-lg px-3 py-2">
                    <div className="text-xs text-slate-500 mb-1.5">แผนกที่ส่ง (บัญชี Postone)</div>
                    <ul className="space-y-1 text-xs">
                      {data.postone.account_types.map((a) => (
                        <li key={a.name ?? 'none'} className="flex justify-between gap-2">
                          <span className="truncate">{a.name ?? <span className="text-slate-400">ไม่ระบุ</span>}</span>
                          <span className="text-slate-600">{num(a.rows)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Section>

              {/* Document numbers */}
              <Section
                icon={FileSpreadsheet}
                title="3. เลขเอกสารที่ใช้จับคู่กับ ISCODE"
                sub="แต่ละพัสดุใช้เลขเอกสารจากช่องแรกที่มีค่า ตามลำดับนี้"
              >
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {DOC_KEY_LABEL.map(({ key, label, hint }) => (
                    <div key={key} className="flex items-center gap-3 px-3 py-1.5 text-xs">
                      <div className="w-56 shrink-0">
                        <div className={key === 'none' ? 'text-slate-500' : 'text-slate-700'}>{label}</div>
                        <div className="text-slate-400">{hint}</div>
                      </div>
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={key === 'none' ? 'h-full bg-slate-300' : 'h-full bg-[#0070F2]'} style={{ width: data.total ? `${(data.doc_keys[key] / data.total) * 100}%` : 0 }} />
                      </div>
                      <div className="w-24 text-right text-slate-600">{num(data.doc_keys[key])} <span className="text-slate-400">({pct(data.doc_keys[key], data.total)})</span></div>
                    </div>
                  ))}
                </div>
              </Section>

              {/* ISCODE */}
              <Section icon={Database} title="4. ข้อมูลลูกค้า / เซลล์ / แผนก (ISCODE)">
                <ul className="text-xs text-slate-600 space-y-1.5 border border-slate-200 rounded-lg px-3 py-2">
                  <li><span className="text-[#0070F2] font-medium">Replication</span> — ฐาน ISCODE Replication: PI_Head → SH_Head → SO_Head / OO_Head / IO_Head → DT_Head ให้ PI No, DI No, DT No, PO No, ลูกค้า, เซลล์, Doc Remark</li>
                  <li><span className="text-[#E9730C] font-medium">Base เก่า</span> — ใช้เมื่อไม่พบใน Replication: dbctl.ct_so_head</li>
                  <li><span className="font-medium">Area</span> — จากรหัสลูกค้าพิเศษ / prefix ของเลข SO-PI / ชื่อเซลล์</li>
                  <li><span className="font-medium">แผนก</span> — Area MT: ชื่อจาก Cust_Master ของ CustGroupId (ย่อเป็น DH / CRC / Homepro / GBH) · อื่น ๆ: แผนกที่ส่งจาก Postone</li>
                  <li><span className="font-medium">พื้นที่พิเศษ</span> — ตาราง special_postal_zones จับคู่ด้วยชื่อปลายทาง · <span className="font-medium">ค่าขนส่ง</span> — อัตรา EMS / จดหมายในประเทศ ตามน้ำหนัก</li>
                </ul>
              </Section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function FileRows({ f, canOpenFile, onPickFile }: { f: SourceFile; canOpenFile: boolean; onPickFile: (f: SourceFileFilter) => void }) {
  const total = f.match.replication + f.match.old + f.match.none
  return (
    <>
      <tr className="align-top">
        <td className="px-3 py-1.5">
          {f.file_id == null ? (
            <span className="text-slate-400">ไม่มีไฟล์ต้นทาง</span>
          ) : (
            <>
              <div className="font-mono break-all text-slate-700">{f.file_name ?? `#${f.file_id}`}</div>
              <div className="text-slate-400">
                #{f.file_id}
                {f.deposit_date && <span className="text-[#C44500]"> · แก้วันที่รับฝากเป็น {fmtDay(f.deposit_date)}{f.deposit_date_note ? ` (${f.deposit_date_note})` : ''}</span>}
              </div>
            </>
          )}
        </td>
        <td className="px-3 py-1.5 whitespace-nowrap text-slate-500">
          <div>{fmtDateTime(f.created_at)}</div>
          <div className="text-slate-400">{SOURCE_TYPE_LABEL[f.source_type ?? ''] ?? f.source_type ?? ''}{f.imported_by ? ` · ${f.imported_by}` : ''}</div>
        </td>
        <td className="px-3 py-1.5 whitespace-nowrap">{fmtDayRange(f.date_min, f.date_max)}</td>
        <td className="px-3 py-1.5 text-right">{num(f.rows)}</td>
        <td className="px-3 py-1.5 text-right whitespace-nowrap">{fmtBaht(f.fee)}</td>
        <td className="px-3 py-1.5">
          <MatchBar match={f.match} total={total} />
          <div className="text-slate-500 mt-0.5 whitespace-nowrap">{num(f.match.replication + f.match.old)} / {num(total)}</div>
        </td>
        <td className="px-3 py-1.5 whitespace-nowrap text-right">
          {f.file_id != null && (
            <div className="flex items-center justify-end gap-2">
              <button onClick={() => onPickFile({ id: f.file_id!, name: f.file_name })} className="text-[#0070F2] hover:underline">ดูพัสดุ</button>
              {canOpenFile && (
                <Link href={`/admin/line-files?file_id=${f.file_id}`} target="_blank" className="text-slate-500 hover:text-[#0070F2] inline-flex items-center gap-0.5" title="เปิดไฟล์บริการ">
                  ไฟล์<ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
          )}
        </td>
      </tr>
      {f.sub_files.map((s) => (
        <tr key={s.name ?? 'none'} className="bg-slate-50/60">
          <td className="pl-7 pr-3 py-1 font-mono break-all text-slate-500" colSpan={3}>└ {s.name ?? 'ไม่ระบุไฟล์ย่อย'}</td>
          <td className="px-3 py-1 text-right text-slate-500">{num(s.rows)}</td>
          <td className="px-3 py-1 text-right text-slate-500 whitespace-nowrap">{fmtBaht(s.fee)}</td>
          <td />
          <td className="px-3 py-1 text-right">
            {s.name && f.file_id != null && (
              <button onClick={() => onPickFile({ id: f.file_id!, name: f.file_name, sub: s.name })} className="text-[#0070F2] hover:underline">ดูพัสดุ</button>
            )}
          </td>
        </tr>
      ))}
    </>
  )
}

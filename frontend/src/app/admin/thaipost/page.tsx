"use client";

import api from "@/lib/api";
import { ThailandPostAcceptance, PaginatedResponse } from "@/lib/types";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Lock, Info, Download, ExternalLink, Pencil } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import clsx from "clsx";
import * as XLSX from "xlsx";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import DataGrid from "@/components/ui/DataGrid";
import ServerPagination from "@/components/ui/ServerPagination";

const SOURCE_COLORS: Record<string, string> = {
  zip_extracted: "bg-yellow-100 text-yellow-700",
  direct: "bg-blue-100 text-blue-700",
  excel_upload: "bg-green-100 text-green-700",
};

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
  if (!d) return "—";
  const normalized = d.includes('T') ? d : d.replace(' ', 'T');
  let dt = new Date(normalized);
  if (isNaN(dt.getTime())) {
    const parsed = parseBuddhistDateStr(d);
    if (!parsed) return d;
    dt = parsed;
  }
  return dt.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
}

function fmtNum(n: number | null, decimals = 2) {
  if (n == null) return "—";
  return n.toLocaleString("th-TH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

type Row = ThailandPostAcceptance;

const mono = "font-mono text-xs";

/** parent_file_id → link to its source file on รายการไฟล์บริการ (only for users who can open that page). */
function parentFileColumn(canOpenFile: boolean): ColDef<Row> {
  return {
    field: "parent_file_id",
    headerName: "parent_file_id",
    width: 130,
    cellClass: "text-xs",
    cellRenderer: ({ value }: ICellRendererParams<Row, number | null>) =>
      value == null ? (
        <span className="text-slate-300">—</span>
      ) : canOpenFile ? (
        <Link
          href={`/admin/line-files?file_id=${value}`}
          title="เปิดไฟล์ต้นทาง"
          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:underline font-mono"
        >
          {value}
          <ExternalLink className="w-3 h-3" />
        </Link>
      ) : (
        <span className="text-slate-400 font-mono">{value}</span>
      ),
  };
}

function buildColumnDefs(canOpenFile: boolean): ColDef<Row>[] {
  return [
  { field: "barcode", headerName: "Barcode", width: 150, cellClass: `${mono} text-blue-700` },
  { field: "tr_number", headerName: "หมายเลข TR", width: 140, cellClass: `${mono} text-slate-600` },
  {
    field: "deposit_datetime",
    headerName: "วันเวลาที่รับฝาก",
    width: 160,
    cellClass: "text-xs text-slate-500",
    valueFormatter: (p) => fmtDate(p.value),
    // Date edited on รายการไฟล์บริการ → amber + ✎, tooltip shows the file's original date and the note
    cellRenderer: ({ data, valueFormatted }: ICellRendererParams<Row>) => {
      const original = data?.deposit_datetime_original;
      if (!original || original === data?.deposit_datetime) return valueFormatted;
      const pf = data?.parent_file;
      const tip = [
        `แก้วันที่จากไฟล์บริการ · เดิม ${fmtDate(original)}`,
        pf?.deposit_date_note ? `หมายเหตุ: ${pf.deposit_date_note}` : null,
        pf?.deposit_date_updated_by ? `โดย ${pf.deposit_date_updated_by}` : null,
      ].filter(Boolean).join("\n");
      return (
        <span title={tip} className="inline-flex items-center gap-1 text-amber-700 font-medium">
          {valueFormatted}
          <Pencil className="w-3 h-3" />
        </span>
      );
    },
  },
  { field: "sender_name", headerName: "ผู้ฝากส่ง", width: 160, cellClass: "text-xs text-slate-700", tooltipField: "sender_name" },
  { field: "recipient_name", headerName: "ผู้รับ", width: 160, cellClass: "text-xs text-slate-700", tooltipField: "recipient_name" },
  { field: "recipient_phone", headerName: "เบอร์ผู้รับ", width: 120, cellClass: `${mono} text-slate-500` },
  { field: "destination", headerName: "ปลายทาง", width: 140, cellClass: "text-xs text-slate-600", tooltipField: "destination" },
  { field: "destination_code", headerName: "รหัสปลายทาง", width: 120, cellClass: "text-xs text-slate-500" },
  { field: "destination_name", headerName: "ชื่อปลายทาง", width: 150, cellClass: "text-xs text-slate-600", tooltipField: "destination_name" },
  { field: "service_name", headerName: "บริการ", width: 140, cellClass: "text-xs text-slate-600", tooltipField: "service_name" },
  {
    field: "weight_grams",
    headerName: "น้ำหนัก (g)",
    width: 110,
    type: "rightAligned",
    cellClass: "text-xs text-slate-600",
    valueFormatter: (p) => fmtNum(p.value, 0),
  },
  {
    field: "service_fee",
    headerName: "ค่าบริการ",
    width: 110,
    type: "rightAligned",
    cellClass: "text-xs text-slate-700",
    valueFormatter: (p) => fmtNum(p.value),
  },
  {
    field: "cod_amount",
    headerName: "COD",
    width: 110,
    type: "rightAligned",
    cellClass: "text-xs text-slate-700",
    valueFormatter: (p) => fmtNum(p.value),
  },
  { field: "wallet_phone", headerName: "เบอร์ Wallet", width: 120, cellClass: `${mono} text-slate-500` },
  {
    colId: "office",
    headerName: "ที่ทำการ",
    width: 150,
    cellClass: "text-xs text-slate-500",
    valueGetter: (p) => p.data?.office_name ?? p.data?.office_code ?? null,
    tooltipValueGetter: (p) => p.value,
  },
  {
    field: "file_source_type",
    headerName: "แหล่งข้อมูล",
    width: 130,
    cellRenderer: ({ value }: ICellRendererParams<Row, string | null>) =>
      value ? (
        <span
          className={clsx(
            "px-2 py-0.5 rounded text-[10px] font-medium",
            SOURCE_COLORS[value] ?? "bg-slate-100 text-slate-600",
          )}
        >
          {value}
        </span>
      ) : (
        "—"
      ),
  },
  parentFileColumn(canOpenFile),
  { field: "extracted_file_id", headerName: "extracted_file_id", width: 140, cellClass: "text-slate-400 text-xs" },
  {
    field: "imported_at",
    headerName: "นำเข้า",
    width: 150,
    cellClass: "text-slate-400 text-xs",
    valueFormatter: (p) => fmtDate(p.value),
  },
  ];
}

export default function ThaipostPage() {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [exporting, setExporting] = useState(false);
  const canOpenFile = can("line-files.view");
  const columnDefs = useMemo(() => buildColumnDefs(canOpenFile), [canOpenFile]);

  const resetPage = () => setPage(1);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await api.get("/thaipost/export", {
        params: { search: search || undefined, file_source_type: sourceType || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined },
      });
      const rows = res.data as ThailandPostAcceptance[];
      const wsData = rows.map((item) => ({
        "Barcode": item.barcode ?? "",
        "หมายเลข TR": item.tr_number ?? "",
        "วันเวลาที่รับฝาก": fmtDate(item.deposit_datetime),
        "ผู้ฝากส่ง": item.sender_name ?? "",
        "ผู้รับ": item.recipient_name ?? "",
        "เบอร์ผู้รับ": item.recipient_phone ?? "",
        "ปลายทาง": item.destination ?? "",
        "รหัสปลายทาง": item.destination_code ?? "",
        "ชื่อปลายทาง": item.destination_name ?? "",
        "บริการ": item.service_name ?? "",
        "น้ำหนัก (g)": item.weight_grams ?? "",
        "ค่าบริการ": item.service_fee ?? "",
        "COD": item.cod_amount ?? "",
        "เบอร์ Wallet": item.wallet_phone ?? "",
        "ที่ทำการ": item.office_name ?? item.office_code ?? "",
        "แหล่งข้อมูล": item.file_source_type ?? "",
        "นำเข้า": fmtDate(item.imported_at),
      }));
      const ws = XLSX.utils.json_to_sheet(wsData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "รายการพัสดุ");
      XLSX.writeFile(wb, `thaipost-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } finally {
      setExporting(false);
    }
  };

  const { data, isLoading, isFetching } = useQuery<
    PaginatedResponse<ThailandPostAcceptance>
  >({
    queryKey: ["thaipost", search, sourceType, dateFrom, dateTo, page, perPage],
    queryFn: () =>
      api
        .get("/thaipost", {
          params: { search, file_source_type: sourceType, date_from: dateFrom || undefined, date_to: dateTo || undefined, page, per_page: perPage },
        })
        .then((r) => r.data),
    enabled: can("thaipost.view"),
    placeholderData: keepPreviousData,
  });

  if (!can("thaipost.view")) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Lock className="w-12 h-12 mb-3" />
        <p className="font-medium">ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    );
  }

  const items = data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-800">รายการพัสดุไฟล์บริการ (Files Data Server Fee)</h1>
          <div className="relative group flex items-center">
            <Info className="w-4 h-4 text-slate-400 hover:text-slate-650 cursor-pointer transition-colors" />
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 hidden group-hover:block w-64 bg-slate-900 text-slate-100 text-xs rounded-lg py-2 px-3 shadow-xl z-20 pointer-events-none border border-slate-800 text-center font-normal leading-normal">
                แสดงข้อมูลรายละเอียดไฟล์ที่ถูกนำเข้า 
              <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
            </div>
          </div>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total?.toLocaleString("th-TH") ?? 0} รายการ
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPage(); }}
            placeholder="Barcode, ชื่อผู้รับ, ผู้ส่ง, TR No..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={sourceType}
          onChange={(e) => { setSourceType(e.target.value); resetPage(); }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">ทุกประเภท</option>
          <option value="zip_extracted">Zip Extracted</option>
          <option value="direct">Direct</option>
          <option value="excel_upload">excel_upload</option>
        </select>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 whitespace-nowrap">วันฝากส่ง</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); resetPage(); }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-slate-400 text-sm">—</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); resetPage(); }}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="ml-auto flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Download className="w-4 h-4" />
          {exporting ? "กำลัง Export..." : "Export Excel"}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<ThailandPostAcceptance>
          rowData={items}
          columnDefs={columnDefs}
          initialLoading={isLoading}
          loading={isFetching}
          getRowId={(p) => String(p.data.id)}
          overlayNoRowsTemplate='<span class="text-slate-400 text-sm">ไม่พบข้อมูล</span>'
        />
        <ServerPagination
          page={data?.current_page ?? 1}
          lastPage={data?.last_page ?? 1}
          total={data?.total ?? 0}
          perPage={perPage}
          onPageChange={setPage}
          onPerPageChange={(n) => { setPerPage(n); resetPage(); }}
        />
      </div>
    </div>
  );
}

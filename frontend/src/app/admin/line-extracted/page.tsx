"use client";

import api from "@/lib/api";
import { LineGroupExtractedFile, PaginatedResponse } from "@/lib/types";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Lock, ExternalLink, Info } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import clsx from "clsx";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import DataGrid from "@/components/ui/DataGrid";
import ServerPagination from "@/components/ui/ServerPagination";

const TYPE_COLORS: Record<string, string> = {
  thailand_post: "bg-amber-100 text-amber-700",
  image: "bg-purple-100 text-purple-700",
  document: "bg-blue-100 text-blue-700",
};

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("th-TH", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function LineExtractedPage() {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  const { data, isLoading, isFetching } = useQuery<
    PaginatedResponse<LineGroupExtractedFile>
  >({
    queryKey: ["line-extracted", search, typeFilter, page, perPage],
    queryFn: () =>
      api
        .get("/line-extracted", {
          params: { search, file_type: typeFilter, page, per_page: perPage },
        })
        .then((r) => r.data),
    enabled: can("line-files.view"),
    placeholderData: keepPreviousData,
  });

  const columnDefs = useMemo<ColDef<LineGroupExtractedFile>[]>(
    () => [
      {
        field: "id",
        headerName: "ID",
        width: 90,
        cellClass: "text-slate-400 text-xs font-mono",
      },
      {
        field: "file_name",
        headerName: "ชื่อไฟล์",
        flex: 1,
        minWidth: 220,
        autoHeight: true,
        tooltipField: "file_name",
        cellRenderer: ({ data: item }: ICellRendererParams<LineGroupExtractedFile>) =>
          item ? (
            <div className="py-2 leading-tight">
              <p className="font-medium text-slate-800 truncate max-w-50">
                {item.file_name ?? "—"}
              </p>
              {item.file_extension && (
                <span className="text-xs text-slate-400 font-mono">
                  .{item.file_extension}
                </span>
              )}
            </div>
          ) : null,
      },
      {
        field: "file_type",
        headerName: "ประเภท",
        width: 150,
        cellRenderer: ({ data: item }: ICellRendererParams<LineGroupExtractedFile>) =>
          item ? (
            item.file_type ? (
              <span
                className={clsx(
                  "px-2.5 py-1 rounded-full text-xs font-medium",
                  TYPE_COLORS[item.file_type] ?? "bg-slate-100 text-slate-600",
                )}
              >
                {item.file_type}
              </span>
            ) : (
              "—"
            )
          ) : null,
      },
      {
        colId: "parent",
        headerName: "ต้นทาง (Parent)",
        flex: 1,
        minWidth: 180,
        cellClass: "text-slate-500 text-xs",
        valueGetter: (p) =>
          p.data
            ? (p.data.parent_file?.original_file_name ??
              (p.data.parent_file_id ? `#${p.data.parent_file_id}` : "—"))
            : null,
        tooltipValueGetter: (p) => p.value,
      },
      {
        field: "created_at",
        headerName: "วันที่",
        width: 150,
        cellClass: "text-slate-400 text-xs",
        valueFormatter: (p) => fmtDate(p.value),
      },
      {
        colId: "actions",
        headerName: "",
        width: 70,
        pinned: "right",
        sortable: false,
        resizable: false,
        cellRenderer: ({ data: item }: ICellRendererParams<LineGroupExtractedFile>) =>
          item?.s3_url ? (
            <div className="flex items-center h-full">
              <a
                href={item.s3_url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors inline-flex"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          ) : null,
      },
    ],
    [],
  );

  if (!can("line-files.view")) {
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
          <h1 className="text-2xl font-bold text-slate-800">
           รายการคัดแยกไฟล์บริการ (zip) (Header Files Extracted)
          </h1>
          <div className="relative group flex items-center">
            <Info className="w-4 h-4 text-slate-400 hover:text-slate-650 cursor-pointer transition-colors" />
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 hidden group-hover:block w-64 bg-slate-900 text-slate-100 text-xs rounded-lg py-2 px-3 shadow-xl z-20 pointer-events-none border border-slate-800 text-center font-normal leading-normal">
                แสดงข้อมูลไฟล์ที่ถูกนำเข้าในรูปแบบ .zip โดยจะแสดงรายการไฟล์ทั้งหมดที่อยู่ภายในไฟล์ .zip ที่ถูก Import เข้ามา
              <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
            </div>
          </div>
        </div>

        <p className="text-slate-500 text-sm mt-1">
          ทั้งหมด {data?.total ?? 0} ไฟล์
        </p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="ชื่อไฟล์, Message ID..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">ทุกประเภท</option>
          <option value="thailand_post">Thailand Post</option>
          <option value="image">Image</option>
          <option value="document">Document</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <DataGrid<LineGroupExtractedFile>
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
          onPerPageChange={(n) => {
            setPerPage(n);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}

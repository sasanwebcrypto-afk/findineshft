"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  Lock,
  Search,
  X,
} from "lucide-react";
import { useAdmin } from "./AdminContext";
import type { DateRangePreset } from "@/lib/adminTypes";

export function formatMoney(n: number | undefined | null): string {
  const num = Number(n || 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-[#17211D]">
          {title}
        </h1>
        {description && (
          <p className="text-xs text-[#748078] mt-0.5">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

const DATE_PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom" },
];

export function DateRangeSelector() {
  const { range, setRange, customFrom, customTo, setCustomRange } = useAdmin();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={range}
        onChange={(e) => setRange(e.target.value as DateRangePreset)}
        className="h-8 px-2.5 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium text-[#17211D] focus:outline-none focus:border-[#176B50]"
      >
        {DATE_PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
      {range === "custom" && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => setCustomRange(e.target.value, customTo || e.target.value)}
            className="h-8 px-2 rounded-lg bg-white border border-[#E7ECE8] text-xs text-[#17211D]"
          />
          <span className="text-[11px] text-[#748078]">to</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => setCustomRange(customFrom || e.target.value, e.target.value)}
            className="h-8 px-2 rounded-lg bg-white border border-[#E7ECE8] text-xs text-[#17211D]"
          />
        </div>
      )}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  tone = "default",
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "success" | "warning" | "error" | "brand";
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const valColor =
    tone === "success"
      ? "text-[#16A36A]"
      : tone === "warning"
      ? "text-[#C27D1A]"
      : tone === "error"
      ? "text-[#DC4C4C]"
      : tone === "brand"
      ? "text-[#176B50]"
      : "text-[#17211D]";

  return (
    <div className="rounded-xl bg-white border border-[#E7ECE8] p-4 shadow-[0_1px_2px_rgba(23,33,29,0.03)] hover:border-[#D3DDD6] transition">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium text-[#748078] leading-snug">
          {label}
        </span>
        {Icon && (
          <div className="w-7 h-7 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] flex items-center justify-center text-[#176B50] shrink-0">
            <Icon className="w-3.5 h-3.5" />
          </div>
        )}
      </div>
      <div className={`text-2xl font-semibold tracking-tight tabular-nums mt-2 ${valColor}`}>
        {value}
      </div>
      {hint && <div className="text-[11px] text-[#748078] mt-1">{hint}</div>}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-white border border-[#E7ECE8] p-5 shadow-[0_1px_2px_rgba(23,33,29,0.03)] flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#17211D]">{title}</h3>
          {subtitle && <p className="text-[11px] text-[#748078] mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="flex-1 min-h-[220px]">{children}</div>
    </div>
  );
}

const BADGE_STYLES: Record<string, string> = {
  active: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  operational: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  connected: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  healthy: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  verified: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  completed: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  settled: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  paid: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  approved: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  resolved: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  success: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  sent: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  delivered: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",
  reconciled: "bg-[#16A36A]/10 text-[#127A50] border-[#16A36A]/20",

  pending: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  under_review: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  temporary_access: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  payment_pending: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  partially_paid: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  preparing: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  in_progress: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  waiting_customer: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  degraded: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  warning: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  medium: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  charged: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  manual_review: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  initiated: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  missing_key: "bg-[#E9A23B]/15 text-[#9C6514] border-[#E9A23B]/25",
  high: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/25",

  suspended: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  admin_blocked: "bg-[#DC4C4C]/15 text-[#9A1D1D] border-[#DC4C4C]/30",
  payment_due: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/25",
  unpaid: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/25",
  rejected: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  cancelled: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  failed: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  failure: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  denied: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  down: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  error: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
  critical: "bg-[#DC4C4C]/15 text-[#9A1D1D] border-[#DC4C4C]/30",
  reversed: "bg-[#DC4C4C]/10 text-[#B42F2F] border-[#DC4C4C]/20",
};

export function StatusBadge({ status, label }: { status?: string; label?: string }) {
  const key = String(status || "unknown").toLowerCase();
  const cls =
    BADGE_STYLES[key] || "bg-[#F7F9F8] text-[#424E47] border-[#E7ECE8]";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold capitalize whitespace-nowrap ${cls}`}
    >
      {(label || key).replace(/_/g, " ")}
    </span>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-white border border-[#E7ECE8]" />
        ))}
      </div>
      <div className="rounded-xl bg-white border border-[#E7ECE8] p-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-9 rounded-lg bg-[#F0F3F1]" />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-white border border-[#E7ECE8] p-10 text-center flex flex-col items-center gap-2">
      <div className="w-10 h-10 rounded-xl bg-[#F7F9F8] border border-[#E7ECE8] flex items-center justify-center text-[#748078]">
        <Inbox className="w-5 h-5" />
      </div>
      <div className="text-sm font-semibold text-[#17211D]">{title}</div>
      {description && (
        <p className="text-xs text-[#748078] max-w-md">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl bg-white border border-[#DC4C4C]/30 p-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#DC4C4C]/10 text-[#DC4C4C] flex items-center justify-center shrink-0">
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div>
          <div className="text-xs font-semibold text-[#17211D]">Unable to load data</div>
          <div className="text-[11px] text-[#748078]">{message}</div>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded-lg bg-[#176B50] text-white text-xs font-semibold hover:bg-[#124B3B]"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function PermissionDenied({ permission }: { permission: string }) {
  return (
    <div className="rounded-xl bg-white border border-[#E7ECE8] p-12 text-center max-w-lg mx-auto mt-8 space-y-3">
      <div className="w-11 h-11 rounded-xl bg-[#E9A23B]/15 text-[#9C6514] flex items-center justify-center mx-auto">
        <Lock className="w-5 h-5" />
      </div>
      <h2 className="text-base font-semibold text-[#17211D]">Access Restricted</h2>
      <p className="text-xs text-[#748078]">
        Your current admin role does not include the{" "}
        <code className="px-1.5 py-0.5 rounded bg-[#F7F9F8] font-mono text-[11px]">
          {permission}
        </code>{" "}
        permission. Contact a Super Admin to request access.
      </p>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[75] bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white border border-[#E7ECE8] p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h3 className="text-sm font-semibold text-[#17211D]">{title}</h3>
          <p className="text-xs text-[#748078] mt-1 leading-relaxed">{message}</p>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8] text-xs font-medium text-[#424E47] hover:bg-[#F7F9F8]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white ${
              danger
                ? "bg-[#DC4C4C] hover:bg-[#B83B3B]"
                : "bg-[#176B50] hover:bg-[#124B3B]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl bg-white border border-[#E7ECE8] shadow-2xl my-auto max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E7ECE8] flex items-center justify-between shrink-0">
          <h3 className="text-sm font-semibold text-[#17211D]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#748078] hover:bg-[#F7F9F8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export interface TableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T extends { id?: string; key?: string }>({
  rows,
  columns,
  searchPlaceholder = "Search...",
  searchFilter,
  exportUrl,
  pageSize = 20,
  emptyTitle = "No records found",
  emptyDescription,
  toolbarExtra,
}: {
  rows: T[];
  columns: TableColumn<T>[];
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  exportUrl?: string;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarExtra?: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<string>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q && searchFilter ? rows.filter((r) => searchFilter(r, q)) : rows;
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        const dir = sortDir === "asc" ? 1 : -1;
        list = [...list].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
          return String(av).localeCompare(String(bv)) * dir;
        });
      }
    }
    return list;
  }, [rows, query, searchFilter, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  return (
    <div className="rounded-xl bg-white border border-[#E7ECE8] shadow-[0_1px_2px_rgba(23,33,29,0.03)] overflow-hidden">
      {(searchFilter || exportUrl || toolbarExtra) && (
        <div className="px-4 py-3 border-b border-[#E7ECE8] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
            {searchFilter && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#748078] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
                />
              </div>
            )}
            {toolbarExtra}
          </div>
          {exportUrl && (
            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium text-[#17211D] hover:bg-[#F7F9F8]"
            >
              <Download className="w-3.5 h-3.5 text-[#176B50]" /> Export CSV
            </a>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[640px]">
          <thead className="bg-[#F7F9F8] border-b border-[#E7ECE8] text-[10.5px] font-semibold uppercase tracking-wider text-[#748078]">
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  onClick={() => c.sortable && toggleSort(c.key)}
                  className={`px-4 py-2.5 whitespace-nowrap ${
                    c.sortable ? "cursor-pointer select-none hover:text-[#17211D]" : ""
                  } ${
                    c.align === "right"
                      ? "text-right"
                      : c.align === "center"
                      ? "text-center"
                      : "text-left"
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {c.label}
                    {c.sortable && sortKey === c.key && (
                      sortDir === "asc" ? (
                        <ArrowUp className="w-3 h-3 text-[#176B50]" />
                      ) : (
                        <ArrowDown className="w-3 h-3 text-[#176B50]" />
                      )
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2EF]">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center">
                  <div className="text-xs font-semibold text-[#17211D]">{emptyTitle}</div>
                  {emptyDescription && (
                    <div className="text-[11px] text-[#748078] mt-0.5">{emptyDescription}</div>
                  )}
                </td>
              </tr>
            ) : (
              paged.map((row, idx) => (
                <tr
                  key={row.id || row.key || idx}
                  className="hover:bg-[#F7F9F8]/70 transition"
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`px-4 py-3 align-middle ${
                        c.align === "right"
                          ? "text-right"
                          : c.align === "center"
                          ? "text-center"
                          : "text-left"
                      }`}
                    >
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > pageSize && (
        <div className="px-4 py-2.5 border-t border-[#E7ECE8] bg-[#FBFDFB] flex items-center justify-between text-[11px] text-[#748078]">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of{" "}
            {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1 rounded border border-[#E7ECE8] bg-white disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-medium text-[#17211D]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1 rounded border border-[#E7ECE8] bg-white disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

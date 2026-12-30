"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
} from "@/components/admin/AdminPrimitives";
import type { AuditLogEntry } from "@/lib/adminTypes";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [summary, setSummary] = useState({ total: 0, success: 0, failure: 0, denied: 0 });
  const [result, setResult] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/audit?result=${encodeURIComponent(result)}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load audit logs.");
        return;
      }
      setLogs(data.logs || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [result]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        description="Immutable append-only log of all administrative actions, logins, settings changes, and exports."
        actions={
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Events" value={summary.total} />
        <KpiCard label="Succeeded" value={summary.success} tone="success" />
        <KpiCard label="Failed" value={summary.failure} tone="warning" />
        <KpiCard label="Access Denied" value={summary.denied} tone="error" />
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={logs}
          exportUrl="/api/admin/export?type=audit"
          searchPlaceholder="Search admin, action, entity, ID..."
          searchFilter={(l, q) =>
            l.admin_email.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q) ||
            l.target_entity.toLowerCase().includes(q) ||
            (l.target_id || "").toLowerCase().includes(q)
          }
          toolbarExtra={
            <select value={result} onChange={(e) => setResult(e.target.value)} className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs">
              <option value="all">All results</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
              <option value="denied">Denied</option>
            </select>
          }
          columns={[
            { key: "created_at", label: "Timestamp", render: (l) => <span className="text-[11px] text-[#748078] whitespace-nowrap">{formatDateTime(l.created_at)}</span> },
            { key: "admin_email", label: "Admin", render: (l) => <div><div className="font-medium">{l.admin_email}</div><div className="text-[10px] text-[#748078]">{l.admin_role}</div></div> },
            { key: "action", label: "Action", render: (l) => <span className="font-mono font-semibold text-[#124B3B]">{l.action}</span> },
            { key: "target", label: "Target", render: (l) => <span>{l.target_entity}{l.target_id ? ` · ${l.target_id}` : ""}</span> },
            { key: "ip_address", label: "IP", render: (l) => <span className="font-mono text-[11px]">{l.ip_address || "—"}</span> },
            { key: "result", label: "Result", render: (l) => <StatusBadge status={l.result} /> },
          ]}
        />
      )}
    </div>
  );
}

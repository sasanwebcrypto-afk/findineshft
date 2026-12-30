"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
} from "@/components/admin/AdminPrimitives";

interface HealthResponse {
  ok: boolean;
  checked_at: string;
  maintenance_mode: boolean;
  services: { key: string; name: string; status: string; latency_ms: number | null; detail: string }[];
  metrics: {
    db_latency_ms: number;
    avg_event_latency_ms: number;
    unresolved_critical: number;
    unresolved_high: number;
    failed_logins_24h: number;
    sms_failures_recent: number;
    total_events: number;
  };
  events: { id: string; service: string; severity: string; event_type: string; message: string; resolved: boolean; created_at: string }[];
}

export default function SystemHealthPage() {
  const { toast } = useAdmin();
  const [data, setData] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/health", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to check system health.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const resolve = async (id: string) => {
    const res = await fetch("/api/admin/health", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      toast(json?.error || "Failed to resolve incident", "error");
      return;
    }
    toast("Incident resolved", "success");
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="System Health"
        description="Live database ping latency, service checks, error logs, and security alerts."
        actions={
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
            <RefreshCw className="w-3.5 h-3.5" /> Re-check Now
          </button>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error || !data ? (
        <ErrorState message={error || "No data"} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard label="Database Latency" value={`${data.metrics.db_latency_ms} ms`} tone={data.metrics.db_latency_ms > 1200 ? "warning" : "success"} />
            <KpiCard label="Open Critical / High" value={`${data.metrics.unresolved_critical} / ${data.metrics.unresolved_high}`} tone={data.metrics.unresolved_critical > 0 ? "error" : "success"} />
            <KpiCard label="Failed Logins (24h)" value={data.metrics.failed_logins_24h} tone={data.metrics.failed_logins_24h > 5 ? "warning" : "default"} />
            <KpiCard label="Recent SMS Failures" value={data.metrics.sms_failures_recent} tone={data.metrics.sms_failures_recent > 0 ? "warning" : "success"} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.services.map((s) => (
              <div key={s.key} className="rounded-xl bg-white border border-[#E7ECE8] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#17211D]">{s.name}</span>
                  <StatusBadge status={s.status} />
                </div>
                <div className="text-[11px] text-[#748078]">{s.detail}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7ECE8] text-sm font-semibold">
              System &amp; Error Events ({data.events.length})
            </div>
            <div className="divide-y divide-[#EEF2EF] text-xs">
              {data.events.length === 0 ? (
                <div className="p-8 text-center text-[#748078]">No incidents recorded.</div>
              ) : (
                data.events.map((ev) => (
                  <div key={ev.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={ev.severity} />
                        <span className="font-semibold">{ev.service} · {ev.event_type}</span>
                        {ev.resolved && <span className="text-[10px] text-[#16A36A] font-semibold">Resolved</span>}
                      </div>
                      <div className="text-[11px] text-[#748078] mt-0.5">{ev.message} · {formatDateTime(ev.created_at)}</div>
                    </div>
                    {!ev.resolved && (
                      <button type="button" onClick={() => resolve(ev.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16A36A]/10 text-[#127A50] text-[11px] font-semibold">
                        <Check className="w-3 h-3" /> Resolve
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

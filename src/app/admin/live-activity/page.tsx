"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Radio } from "lucide-react";
import { realtimeManager } from "@/lib/realtimeClient";
import { RealtimeStatusBadge } from "@/components/RealtimeStatusBadge";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
} from "@/components/admin/AdminPrimitives";

interface ActivityEvent {
  id: string;
  kind: "order" | "payment" | "signup" | "sms" | "audit" | "system" | "notification";
  severity: string;
  title: string;
  subtitle: string;
  tenant_code?: string;
  amount?: number;
  timestamp: string;
}

const KINDS = ["all", "order", "payment", "signup", "sms", "audit", "system", "notification"];

export default function LiveActivityPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [kindFilter, setKindFilter] = useState("all");
  const [autoPoll, setAutoPoll] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/live-activity?limit=120", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load activity stream.");
        return;
      }
      setEvents(data.events || []);
      setError("");
    } catch {
      setError("Network error loading live activity.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = setTimeout(() => { void load(); }, 0);
    if (!autoPoll) return () => clearTimeout(init);
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const unsub = realtimeManager.subscribe({
      authScope: "admin",
      onEvent: () => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          debounceTimer = null;
          void load();
        }, 120);
      },
      onReconcile: () => void load(),
    });
    return () => {
      clearTimeout(init);
      unsub();
      if (debounceTimer) clearTimeout(debounceTimer);
    };
  }, [load, autoPoll]);

  const filtered = events.filter((e) => kindFilter === "all" || e.kind === kindFilter);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Live Activity"
        description="Real-time operational, financial, SMS, authentication, and audit event stream."
        actions={
          <>
            <RealtimeStatusBadge />
            <button
              type="button"
              onClick={() => setAutoPoll((v) => !v)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-medium ${
                autoPoll
                  ? "bg-[#16A36A]/10 border-[#16A36A]/30 text-[#127A50]"
                  : "bg-white border-[#E7ECE8] text-[#748078]"
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${autoPoll ? "animate-pulse" : ""}`} />
              {autoPoll ? "Live Stream" : "Paused"}
            </button>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium text-[#17211D]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKindFilter(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition ${
              kindFilter === k
                ? "bg-[#176B50] border-[#176B50] text-white"
                : "bg-white border-[#E7ECE8] text-[#424E47] hover:bg-[#F7F9F8]"
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No events matching filter" description="New orders, signups, SMS, and admin audit events appear here automatically." />
      ) : (
        <div className="rounded-xl bg-white border border-[#E7ECE8] divide-y divide-[#EEF2EF]">
          {filtered.map((ev) => (
            <div key={ev.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F7F9F8]/60">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={ev.severity} label={ev.kind} />
                  <span className="text-xs font-semibold text-[#17211D]">{ev.title}</span>
                  {ev.tenant_code && (
                    <span className="px-1.5 py-0.5 rounded bg-[#F7F9F8] border border-[#E7ECE8] font-mono text-[10px] text-[#424E47]">
                      {ev.tenant_code}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#748078]">{ev.subtitle}</p>
              </div>
              <div className="text-right shrink-0">
                {typeof ev.amount === "number" && (
                  <div className="text-xs font-semibold text-[#176B50] tabular-nums">
                    {formatMoney(ev.amount)}
                  </div>
                )}
                <div className="text-[10.5px] text-[#748078]">{formatDateTime(ev.timestamp)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/admin/AdminPrimitives";

interface IntegrationItem {
  key: string;
  name: string;
  category: string;
  configured: boolean;
  status: string;
  detail: string;
}

export default function IntegrationsPage() {
  const [items, setItems] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/integrations", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load integrations.");
        return;
      }
      setItems(data.integrations || []);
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="API & Integrations"
        description="Server-side integration status. API keys and secrets are never exposed to the browser."
        actions={
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {items.map((it) => (
            <div key={it.key} className="rounded-xl bg-white border border-[#E7ECE8] p-5 flex items-start justify-between gap-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#748078]">
                  {it.category}
                </div>
                <div className="text-sm font-semibold text-[#17211D] mt-0.5">{it.name}</div>
                <p className="text-xs text-[#748078] mt-1">{it.detail}</p>
              </div>
              <StatusBadge status={it.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

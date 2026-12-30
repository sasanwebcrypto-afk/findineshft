"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
} from "@/components/admin/AdminPrimitives";

interface RetentionRestaurant {
  id: string;
  tenant_code: string;
  restaurant_name: string;
  owner_name: string;
  city?: string;
  idle_days: number;
  live_orders_count: number;
  last_active_at: string;
  account_status: string;
}

interface RetentionResponse {
  ok: boolean;
  thresholds: { inactivity_days: number; churn_days: number };
  summary: {
    monthly_active: number;
    monthly_inactive: number;
    new_this_month: number;
    at_risk_count: number;
    churned_count: number;
    churn_rate: number;
    retention_rate: number;
    avg_lifetime_days: number;
  };
  at_risk_restaurants: RetentionRestaurant[];
  churned_restaurants: RetentionRestaurant[];
}

export default function RetentionChurnPage() {
  const [data, setData] = useState<RetentionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/retention", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to load retention analytics.");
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

  const cols = [
    {
      key: "restaurant_name",
      label: "Restaurant",
      render: (r: RetentionRestaurant) => (
        <Link href={`/admin/restaurants/${encodeURIComponent(r.tenant_code)}`} className="font-semibold text-[#176B50] hover:underline">
          {r.restaurant_name} <span className="font-mono text-[10px] text-[#748078]">({r.tenant_code})</span>
        </Link>
      ),
    },
    { key: "owner_name", label: "Owner", render: (r: RetentionRestaurant) => r.owner_name },
    { key: "live_orders_count", label: "Orders", align: "right" as const, render: (r: RetentionRestaurant) => r.live_orders_count },
    { key: "idle_days", label: "Days Idle", align: "right" as const, render: (r: RetentionRestaurant) => <span className="font-semibold text-[#DC4C4C]">{r.idle_days}d</span> },
    { key: "last_active_at", label: "Last Active", render: (r: RetentionRestaurant) => <span className="text-[11px] text-[#748078]">{formatDateTime(r.last_active_at)}</span> },
    { key: "status", label: "Status", render: (r: RetentionRestaurant) => <StatusBadge status={r.account_status} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Retention & Churn"
        description={data ? `Inactive threshold: ${data.thresholds.inactivity_days} days · Churn threshold: ${data.thresholds.churn_days} days.` : "Monitor active retention, at-risk accounts, and churn."}
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error || !data ? (
        <ErrorState message={error || "No data"} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard label="Monthly Active" value={data.summary.monthly_active} tone="success" />
            <KpiCard label="Retention Rate" value={`${data.summary.retention_rate}%`} tone="brand" hint={`Churn rate: ${data.summary.churn_rate}%`} />
            <KpiCard label="At-Risk Restaurants" value={data.summary.at_risk_count} tone={data.summary.at_risk_count > 0 ? "warning" : "default"} />
            <KpiCard label="Churned / Suspended" value={data.summary.churned_count} tone={data.summary.churned_count > 0 ? "error" : "default"} hint={`Avg lifetime: ${data.summary.avg_lifetime_days}d`} />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17211D]">At-Risk Restaurants ({data.at_risk_restaurants.length})</h3>
            <DataTable
              rows={data.at_risk_restaurants}
              columns={cols}
              emptyTitle="Zero at-risk restaurants"
              emptyDescription="Every active restaurant has processed orders within the inactivity threshold."
              searchFilter={(r, q) => r.restaurant_name.toLowerCase().includes(q) || r.owner_name.toLowerCase().includes(q)}
            />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17211D]">Churned / Suspended ({data.churned_restaurants.length})</h3>
            <DataTable
              rows={data.churned_restaurants}
              columns={cols}
              emptyTitle="Zero churned restaurants"
              searchFilter={(r, q) => r.restaurant_name.toLowerCase().includes(q) || r.owner_name.toLowerCase().includes(q)}
            />
          </div>
        </>
      )}
    </div>
  );
}

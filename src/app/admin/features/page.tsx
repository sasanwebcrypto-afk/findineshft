"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChartCard,
  DataTable,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";
import { SimpleBarChart } from "@/components/admin/AdminCharts";

interface FeatureRow {
  key: string;
  label: string;
  category: string;
  restaurants_using: number;
  adoption_rate: number;
  total_events: number;
  events_last_7d: number;
  failed_operations: number;
  active_users: number;
}

export default function FeatureUsagePage() {
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [totalRestaurants, setTotalRestaurants] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/features", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load feature usage.");
        return;
      }
      setFeatures(data.features || []);
      setTotalRestaurants(data.total_restaurants || 0);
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

  const columns: TableColumn<FeatureRow>[] = [
    { key: "label", label: "Feature", sortable: true, sortValue: (f) => f.label, render: (f) => <div><div className="font-semibold text-[#17211D]">{f.label}</div><div className="text-[10.5px] text-[#748078]">{f.category}</div></div> },
    { key: "restaurants_using", label: "Restaurants Using", align: "right", sortable: true, sortValue: (f) => f.restaurants_using, render: (f) => `${f.restaurants_using} / ${totalRestaurants}` },
    {
      key: "adoption_rate",
      label: "Adoption Rate",
      sortable: true,
      sortValue: (f) => f.adoption_rate,
      render: (f) => (
        <div className="flex items-center gap-2 w-36">
          <div className="flex-1 h-2 rounded-full bg-[#EEF2EF] overflow-hidden">
            <div className="h-full bg-[#176B50]" style={{ width: `${Math.min(100, f.adoption_rate)}%` }} />
          </div>
          <span className="tabular-nums text-[11px] font-semibold w-10 text-right">{f.adoption_rate}%</span>
        </div>
      ),
    },
    { key: "total_events", label: "Total Events", align: "right", sortable: true, sortValue: (f) => f.total_events, render: (f) => <span className="tabular-nums font-medium">{f.total_events}</span> },
    { key: "active_users", label: "Active Users", align: "right", sortable: true, sortValue: (f) => f.active_users, render: (f) => f.active_users },
    { key: "failed_operations", label: "Failures", align: "right", sortable: true, sortValue: (f) => f.failed_operations, render: (f) => <span className={f.failed_operations > 0 ? "text-[#DC4C4C] font-semibold" : "text-[#748078]"}>{f.failed_operations}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Feature Usage Analytics"
        description="Adoption measured strictly from actual qualifying operational records and logged usage events."
      />

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <ChartCard title="Feature Adoption Rate (%)" subtitle="Share of restaurants with real successful usage">
            <SimpleBarChart
              data={features as unknown as Record<string, unknown>[]}
              xKey="label"
              yKey="adoption_rate"
              label="Adoption %"
            />
          </ChartCard>
          <DataTable
            rows={features}
            columns={columns}
            searchPlaceholder="Search feature..."
            searchFilter={(f, q) => f.label.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)}
          />
        </>
      )}
    </div>
  );
}

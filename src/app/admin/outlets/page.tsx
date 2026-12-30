"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import {
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";

interface OutletRow {
  id: string;
  tenant_code: string;
  restaurant_name: string;
  name: string;
  city: string;
  orders_count: number;
  billable_orders_count: number;
  restaurant_sales: number;
  platform_revenue: number;
  avg_order_value: number;
  tables_count: number;
  kds_tickets: number;
  upi_connected: boolean;
  printer_width: string;
  is_active: boolean;
  last_sync_at: string;
}

export default function OutletsPage() {
  const [outlets, setOutlets] = useState<OutletRow[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [city, setCity] = useState("all");
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, total_tables: 0, upi_connected: 0, total_orders: 0, total_sales: 0, platform_revenue: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const qs = city !== "all" ? `?city=${encodeURIComponent(city)}` : "";
      const res = await fetch(`/api/admin/outlets${qs}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load outlets.");
        return;
      }
      setOutlets(data.outlets || []);
      setCities(data.cities || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [city]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const columns: TableColumn<OutletRow>[] = [
    {
      key: "name",
      label: "Outlet / Restaurant",
      sortable: true,
      sortValue: (o) => o.name,
      render: (o) => (
        <div>
          <div className="font-semibold text-[#17211D]">{o.name}</div>
          <Link
            href={`/admin/restaurants/${encodeURIComponent(o.tenant_code)}`}
            className="text-[11px] text-[#176B50] hover:underline"
          >
            {o.restaurant_name} ({o.tenant_code})
          </Link>
        </div>
      ),
    },
    { key: "city", label: "City", sortable: true, sortValue: (o) => o.city, render: (o) => o.city },
    { key: "orders_count", label: "Orders", align: "right", sortable: true, sortValue: (o) => o.orders_count, render: (o) => <span className="tabular-nums font-medium">{o.orders_count}</span> },
    { key: "restaurant_sales", label: "Gross Sales", align: "right", sortable: true, sortValue: (o) => o.restaurant_sales, render: (o) => <span className="tabular-nums">{formatMoney(o.restaurant_sales)}</span> },
    { key: "platform_revenue", label: "Findine Fee", align: "right", sortable: true, sortValue: (o) => o.platform_revenue, render: (o) => <span className="tabular-nums font-semibold text-[#176B50]">{formatMoney(o.platform_revenue)}</span> },
    { key: "avg_order_value", label: "AOV", align: "right", sortable: true, sortValue: (o) => o.avg_order_value, render: (o) => <span className="tabular-nums">{formatMoney(o.avg_order_value)}</span> },
    { key: "tables_count", label: "QR Tables", align: "center", sortable: true, sortValue: (o) => o.tables_count, render: (o) => o.tables_count },
    { key: "kds_tickets", label: "KDS Tickets", align: "center", sortable: true, sortValue: (o) => o.kds_tickets, render: (o) => o.kds_tickets },
    { key: "upi", label: "UPI / Printer", render: (o) => <div className="flex items-center gap-1"><StatusBadge status={o.upi_connected ? "connected" : "pending"} label={o.upi_connected ? "UPI" : "No UPI"} /><span className="text-[10px] text-[#748078]">{o.printer_width}</span></div> },
    { key: "last_sync_at", label: "Last Sync", sortable: true, sortValue: (o) => Date.parse(o.last_sync_at) || 0, render: (o) => <span className="text-[11px] text-[#748078]">{formatDateTime(o.last_sync_at)}</span> },
    { key: "is_active", label: "Status", render: (o) => <StatusBadge status={o.is_active ? "active" : "inactive"} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Outlets & Branches"
        description="Multi-outlet operational visibility across connected restaurants."
        actions={
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Outlets" value={summary.total} hint={`${summary.active} active · ${summary.inactive} inactive`} />
        <KpiCard label="QR Tables" value={summary.total_tables} />
        <KpiCard label="Total Orders" value={summary.total_orders} />
        <KpiCard label="Platform Revenue" value={formatMoney(summary.platform_revenue)} tone="brand" hint={`UPI connected: ${summary.upi_connected}`} />
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={outlets}
          columns={columns}
          exportUrl="/api/admin/export?type=outlets"
          searchPlaceholder="Search outlet, restaurant, city..."
          searchFilter={(o, q) =>
            o.name.toLowerCase().includes(q) ||
            o.restaurant_name.toLowerCase().includes(q) ||
            o.city.toLowerCase().includes(q) ||
            o.tenant_code.toLowerCase().includes(q)
          }
          toolbarExtra={
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs"
            >
              <option value="all">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          }
        />
      )}
    </div>
  );
}

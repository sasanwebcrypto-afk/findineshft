"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Shield } from "lucide-react";
import {
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  formatDateTime,
  formatMoney,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";

interface CustomerRow {
  key: string;
  name: string;
  phone: string;
  email: string;
  restaurant_name: string;
  tenant_code: string;
  orders_count: number;
  total_spent: number;
  loyalty_points: number;
  last_seen: string;
}

export default function CustomersAnalyticsPage() {
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [unmasked, setUnmasked] = useState(false);
  const [summary, setSummary] = useState({
    total_unique_customers: 0,
    qr_registered_devices: 0,
    new_customers_30d: 0,
    returning_customers: 0,
    active_customers_30d: 0,
    inactive_customers: 0,
    repeat_purchase_rate: 0,
    avg_orders_per_customer: 0,
    avg_clv_inr: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/customers", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load customer analytics.");
        return;
      }
      setRows(data.customers || []);
      setUnmasked(Boolean(data.pii_unmasked));
      if (data.summary) setSummary(data.summary);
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

  const columns: TableColumn<CustomerRow>[] = [
    { key: "name", label: "Customer", sortable: true, sortValue: (c) => c.name, render: (c) => <span className="font-semibold">{c.name}</span> },
    { key: "contact", label: "Contact", render: (c) => <div className="text-[11px] font-mono"><div>{c.phone}</div><div className="text-[#748078]">{c.email}</div></div> },
    { key: "restaurant_name", label: "Restaurant", render: (c) => <div><div>{c.restaurant_name}</div><div className="text-[10.5px] text-[#748078] font-mono">{c.tenant_code}</div></div> },
    { key: "orders_count", label: "Visits / Orders", align: "right", sortable: true, sortValue: (c) => c.orders_count, render: (c) => <span className="tabular-nums font-medium">{c.orders_count}</span> },
    { key: "total_spent", label: "Spent (LTV)", align: "right", sortable: true, sortValue: (c) => c.total_spent, render: (c) => <span className="tabular-nums font-semibold text-[#176B50]">{formatMoney(c.total_spent)}</span> },
    { key: "loyalty_points", label: "Points", align: "right", sortable: true, sortValue: (c) => c.loyalty_points, render: (c) => c.loyalty_points },
    { key: "last_seen", label: "Last Seen", render: (c) => <span className="text-[11px] text-[#748078]">{formatDateTime(c.last_seen)}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Analytics"
        description="Tenant-isolated customer engagement, repeat rate, and privacy-safe contact directory."
        actions={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#176B50]/10 text-[#124B3B] text-[11px] font-semibold">
            <Shield className="w-3.5 h-3.5" />
            {unmasked ? "PII Unmasked (Authorized)" : "PII Masked"}
          </span>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Unique Customers" value={summary.total_unique_customers} hint={`QR devices: ${summary.qr_registered_devices}`} />
        <KpiCard label="New (30d) / Returning" value={`${summary.new_customers_30d} / ${summary.returning_customers}`} />
        <KpiCard label="Repeat Purchase Rate" value={`${summary.repeat_purchase_rate}%`} tone="brand" hint={`Avg orders: ${summary.avg_orders_per_customer}`} />
        <KpiCard label="Avg Customer LTV" value={formatMoney(summary.avg_clv_inr)} tone="success" hint={`Active 30d: ${summary.active_customers_30d}`} />
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          searchPlaceholder="Search customer or restaurant..."
          searchFilter={(c, q) =>
            c.name.toLowerCase().includes(q) || c.restaurant_name.toLowerCase().includes(q)
          }
        />
      )}
    </div>
  );
}

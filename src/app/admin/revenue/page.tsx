"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  ChartCard,
  DataTable,
  DateRangeSelector,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";
import { SimpleAreaChart, SimpleBarChart } from "@/components/admin/AdminCharts";

interface LedgerRow {
  id: string;
  idempotency_key: string;
  tenant_code: string;
  restaurant_name: string;
  outlet_id: string;
  order_id: string;
  order_number: string;
  city: string;
  billable_amount: number;
  billing_date: string;
  payment_status: string;
  reconciliation_status: string;
  adjustments_count: number;
}

interface BillingResponse {
  ok: boolean;
  fee_rate_inr: number;
  eligible_statuses: string[];
  summary: {
    revenue_today: number;
    revenue_yesterday: number;
    revenue_week: number;
    revenue_month: number;
    revenue_year: number;
    revenue_lifetime: number;
    total_billable_orders: number;
    collected_fees: number;
    outstanding_fees: number;
    refunds_and_reversals: number;
    collection_rate: number;
    arpar: number;
    total_restaurant_sales: number;
  };
  reports: {
    daily: { date: string; revenue: number; orders: number }[];
    monthly: { month: string; revenue: number; orders: number }[];
    by_city: { city: string; revenue: number; orders: number }[];
    by_state: { state: string; revenue: number; orders: number }[];
    by_restaurant: { id: string; tenant_code: string; restaurant_name: string; billable_orders: number; platform_revenue: number; collected_fees: number; outstanding_fees: number; restaurant_sales: number }[];
  };
  ledger: LedgerRow[];
  adjustments: { id: string; tenant_code: string; entry_type: string; amount: number; reason: string; admin_email?: string; created_at: string }[];
}

export default function RevenueBillingPage() {
  const { rangeQuery, can, toast } = useAdmin();
  const [data, setData] = useState<BillingResponse | null>(null);
  const [tab, setTab] = useState<"ledger" | "restaurants" | "adjustments">("ledger");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjForm, setAdjForm] = useState({
    tenant_code: "",
    order_id: "",
    entry_type: "settlement" as "settlement" | "refund" | "reversal" | "adjustment",
    amount: "1",
    reason: "",
    reference_no: "",
  });

  const load = useCallback(async () => {
    try {
      const qs = `${rangeQuery}&status=${encodeURIComponent(statusFilter)}`;
      const res = await fetch(`/api/admin/billing?${qs}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to load billing intelligence.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [rangeQuery, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...adjForm,
        amount: Number(adjForm.amount),
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      toast(json?.error || "Failed to record adjustment", "error");
      return;
    }
    toast(json.duplicate ? "Duplicate blocked by idempotency key" : "Ledger adjustment recorded", json.duplicate ? "warning" : "success");
    setAdjOpen(false);
    load();
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !data) return <ErrorState message={error || "No data"} onRetry={load} />;

  const { summary: s } = data;

  const ledgerCols: TableColumn<LedgerRow>[] = [
    { key: "id", label: "Transaction ID", render: (l) => <span className="font-mono text-[10.5px]">{l.id}</span> },
    { key: "restaurant_name", label: "Restaurant", sortable: true, sortValue: (l) => l.restaurant_name, render: (l) => <div><div className="font-medium">{l.restaurant_name}</div><div className="text-[10.5px] text-[#748078] font-mono">{l.tenant_code}</div></div> },
    { key: "order_number", label: "Order", render: (l) => <span className="font-mono">{l.order_number}</span> },
    { key: "billable_amount", label: "Fee Amount", align: "right", sortable: true, sortValue: (l) => l.billable_amount, render: (l) => <span className="font-semibold text-[#176B50] tabular-nums">{formatMoney(l.billable_amount)}</span> },
    { key: "billing_date", label: "Billing Date", sortable: true, sortValue: (l) => Date.parse(l.billing_date) || 0, render: (l) => <span className="text-[11px] text-[#748078]">{formatDateTime(l.billing_date)}</span> },
    { key: "payment_status", label: "Payment", render: (l) => <StatusBadge status={l.payment_status} /> },
    { key: "reconciliation_status", label: "Reconciliation", render: (l) => <StatusBadge status={l.reconciliation_status} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Revenue & Billing Intelligence"
        description={`Immutable ledger · Formula: Eligible Billable Orders (${data.eligible_statuses.join(", ")}) × ₹${data.fee_rate_inr}. Restaurant gross sales (${formatMoney(s.total_restaurant_sales)}) are strictly separated.`}
        actions={
          <>
            <DateRangeSelector />
            {can("billing:manage") && (
              <button type="button" onClick={() => setAdjOpen(true)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#176B50] text-white text-xs font-semibold">
                <Plus className="w-3.5 h-3.5" /> Record Adjustment
              </button>
            )}
            <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Revenue Today" value={formatMoney(s.revenue_today)} tone="brand" hint={`Yesterday: ${formatMoney(s.revenue_yesterday)}`} />
        <KpiCard label="Revenue This Week" value={formatMoney(s.revenue_week)} />
        <KpiCard label="Revenue This Month" value={formatMoney(s.revenue_month)} tone="brand" hint={`This year: ${formatMoney(s.revenue_year)}`} />
        <KpiCard label="Lifetime Platform Revenue" value={formatMoney(s.revenue_lifetime)} tone="success" />
        <KpiCard label="Total Billable Orders" value={s.total_billable_orders} />
        <KpiCard label="Collected Fees" value={formatMoney(s.collected_fees)} tone="success" hint={`Collection rate: ${s.collection_rate}%`} />
        <KpiCard label="Outstanding Fees" value={formatMoney(s.outstanding_fees)} tone={s.outstanding_fees > 0 ? "error" : "default"} />
        <KpiCard label="Refunds / Reversals" value={formatMoney(s.refunds_and_reversals)} hint={`ARPAR: ${formatMoney(s.arpar)}`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Daily Platform Revenue" subtitle="Net eligible order fees (₹)">
          <SimpleAreaChart data={data.reports.daily as unknown as Record<string, unknown>[]} xKey="date" yKey="revenue" label="Revenue" valuePrefix="₹" />
        </ChartCard>
        <ChartCard title="Revenue by City" subtitle="City-wise Findine platform fee revenue">
          <SimpleBarChart data={data.reports.by_city as unknown as Record<string, unknown>[]} xKey="city" yKey="revenue" label="Revenue" valuePrefix="₹" horizontal />
        </ChartCard>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["ledger", "restaurants", "adjustments"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border ${
              tab === t ? "bg-[#176B50] border-[#176B50] text-white" : "bg-white border-[#E7ECE8] text-[#424E47]"
            }`}
          >
            {t === "ledger" ? `Immutable Ledger (${data.ledger.length})` : t === "restaurants" ? "Restaurant-wise Billing" : `Adjustments (${data.adjustments.length})`}
          </button>
        ))}
      </div>

      {tab === "ledger" && (
        <DataTable
          rows={data.ledger}
          columns={ledgerCols}
          exportUrl="/api/admin/export?type=billing"
          searchPlaceholder="Search restaurant, order, ledger ID..."
          searchFilter={(l, q) =>
            l.restaurant_name.toLowerCase().includes(q) ||
            l.order_number.toLowerCase().includes(q) ||
            l.idempotency_key.toLowerCase().includes(q)
          }
          toolbarExtra={
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs">
              <option value="all">All statuses</option>
              <option value="charged">Charged</option>
              <option value="settled">Settled</option>
              <option value="reversed">Reversed</option>
            </select>
          }
        />
      )}

      {tab === "restaurants" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-[#F7F9F8] border-b border-[#E7ECE8] text-[10.5px] uppercase text-[#748078]">
              <tr>
                <th className="px-4 py-2.5">Restaurant</th>
                <th className="px-4 py-2.5 text-right">Billable Orders</th>
                <th className="px-4 py-2.5 text-right">Findine Revenue</th>
                <th className="px-4 py-2.5 text-right">Collected</th>
                <th className="px-4 py-2.5 text-right">Outstanding</th>
                <th className="px-4 py-2.5 text-right">Restaurant Sales (Separate)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF]">
              {data.reports.by_restaurant.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-medium">{r.restaurant_name} <span className="font-mono text-[10px] text-[#748078]">({r.tenant_code})</span></td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.billable_orders}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-[#176B50] tabular-nums">{formatMoney(r.platform_revenue)}</td>
                  <td className="px-4 py-2.5 text-right text-[#16A36A] tabular-nums">{formatMoney(r.collected_fees)}</td>
                  <td className="px-4 py-2.5 text-right text-[#DC4C4C] tabular-nums">{formatMoney(r.outstanding_fees)}</td>
                  <td className="px-4 py-2.5 text-right text-[#748078] tabular-nums">{formatMoney(r.restaurant_sales)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "adjustments" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] divide-y divide-[#EEF2EF] text-xs">
          {data.adjustments.length === 0 ? (
            <div className="p-8 text-center text-[#748078]">No settlements, refunds, or reversals recorded yet.</div>
          ) : (
            data.adjustments.map((a) => (
              <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={a.entry_type === "settlement" ? "settled" : "warning"} label={a.entry_type} />
                    <span className="font-mono font-semibold">{a.tenant_code}</span>
                  </div>
                  <div className="text-[11px] text-[#748078] mt-0.5">{a.reason} · by {a.admin_email || "system"}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{formatMoney(a.amount)}</div>
                  <div className="text-[10px] text-[#748078]">{formatDateTime(a.created_at)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <Modal open={adjOpen} title="Record Immutable Billing Adjustment" onClose={() => setAdjOpen(false)}>
        <form onSubmit={submitAdjustment} className="space-y-3 text-xs">
          <div>
            <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Tenant Code *</label>
            <input required value={adjForm.tenant_code} onChange={(e) => setAdjForm((p) => ({ ...p, tenant_code: e.target.value.toUpperCase() }))} placeholder="e.g. FN-123456" className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Entry Type</label>
              <select value={adjForm.entry_type} onChange={(e) => setAdjForm((p) => ({ ...p, entry_type: e.target.value as typeof adjForm.entry_type }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]">
                <option value="settlement">Settlement</option>
                <option value="refund">Refund</option>
                <option value="reversal">Reversal</option>
                <option value="adjustment">Adjustment</option>
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Amount (₹) *</label>
              <input required type="number" step="0.01" min="0.01" value={adjForm.amount} onChange={(e) => setAdjForm((p) => ({ ...p, amount: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
            </div>
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Order ID (optional)</label>
            <input value={adjForm.order_id} onChange={(e) => setAdjForm((p) => ({ ...p, order_id: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Audit Reason *</label>
            <textarea required rows={2} value={adjForm.reason} onChange={(e) => setAdjForm((p) => ({ ...p, reason: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#176B50] text-white font-semibold">Record Entry</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

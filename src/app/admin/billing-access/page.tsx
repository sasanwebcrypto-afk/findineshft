"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Wallet,
  X,
} from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import { realtimeManager } from "@/lib/realtimeClient";
import {
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  PermissionDenied,
  StatusBadge,
  formatDateTime,
  formatMoney,
} from "@/components/admin/AdminPrimitives";

interface BillingAccessRow {
  tenant_code: string;
  restaurant_id: string;
  restaurant_name: string;
  owner_name: string;
  email: string;
  phone: string;
  city: string;
  subscription: {
    cycle_number: number;
    cycle_start_at: string;
    cycle_end_at: string;
    price_per_order: number;
    billing_cycle_days: number;
    subscription_status: string;
  };
  access_control: {
    access_status: string;
    manual_block_active: boolean;
    suspended_active: boolean;
    scheduled_block_at: string | null;
    access_start_at: string | null;
    access_expires_at: string | null;
    access_reason: string | null;
    admin_note: string | null;
    updated_by: string | null;
  };
  decision: {
    allowed: boolean;
    effective_status: string;
    reason: string;
    temp_access_active: boolean;
    temp_access_expires_at: string | null;
    temp_access_expires_ist: string | null;
    temp_access_reason: string | null;
    has_unpaid_invoice: boolean;
    due_invoice_id: string | null;
    amount_due: number;
  };
  current_cycle_orders: number;
  current_cycle_amount: number;
  due_invoice: {
    id: string;
    invoice_number: string;
    total_billable_orders: number;
    total_amount: number;
    paid_amount: number;
    payment_status: string;
  } | null;
  last_payment_ist: string | null;
  cycle_start_ist: string;
  cycle_end_ist: string;
  days_elapsed: number;
  days_remaining: number;
}

interface BillingAccessOverviewData {
  kpis: {
    total_restaurants: number;
    active_restaurants: number;
    payment_due_restaurants: number;
    admin_blocked_restaurants: number;
    temp_access_restaurants: number;
    suspended_restaurants: number;
    total_outstanding_payments: number;
    revenue_collected_this_month: number;
    revenue_collected_previous_cycle: number;
    upcoming_billing_expiries: number;
  };
  restaurants: BillingAccessRow[];
  expiring_temp_access: {
    tenant_code: string;
    restaurant_name: string;
    owner_name: string;
    expires_at: string | null;
    expires_at_ist: string | null;
    amount_pending: number;
    reason: string;
    granted_by: string;
    cycle_end_ist: string;
  }[];
  audit_logs: {
    id: string;
    tenant_code: string;
    admin_email: string | null;
    action: string;
    previous_status: string | null;
    new_status: string | null;
    reason: string | null;
    notes: string | null;
    created_at: string;
  }[];
}

const FILTER_TABS = [
  { id: "all", label: "All Accounts" },
  { id: "active", label: "Active" },
  { id: "payment_due", label: "Payment Due" },
  { id: "temporarily_blocked", label: "Temporarily Blocked" },
  { id: "admin_blocked", label: "Admin Blocked" },
  { id: "temporary_access", label: "Temporary Access" },
  { id: "suspended", label: "Suspended" },
  { id: "upcoming_expiry", label: "Upcoming Expiry" },
  { id: "overdue_payments", label: "Overdue Payments" },
];

function defaultIstFutureInputs(daysAhead = 2): { date: string; time: string } {
  const target = new Date(Date.now() + daysAhead * 86_400_000 + 330 * 60_000);
  return {
    date: target.toISOString().slice(0, 10),
    time: "23:59",
  };
}

function isoToIstInputs(iso?: string | null): { date: string; time: string } {
  if (!iso) return defaultIstFutureInputs(2);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return defaultIstFutureInputs(2);
  const ist = new Date(d.getTime() + 330 * 60_000);
  return {
    date: ist.toISOString().slice(0, 10),
    time: ist.toISOString().slice(11, 16),
  };
}

function sanitizeCsvCell(v: unknown): string {
  const raw = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminBillingAccessPage() {
  const { can, toast } = useAdmin();
  const [data, setData] = useState<BillingAccessOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [submitting, setSubmitting] = useState(false);

  // Modal State
  const [blockTarget, setBlockTarget] = useState<BillingAccessRow | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [blockNotes, setBlockNotes] = useState("");
  const [blockImmediate, setBlockImmediate] = useState(true);
  const [blockSchedDate, setBlockSchedDate] = useState(() => defaultIstFutureInputs(1).date);
  const [blockSchedTime, setBlockSchedTime] = useState("23:59");

  const [unblockTarget, setUnblockTarget] = useState<BillingAccessRow | null>(null);
  const [unblockReason, setUnblockReason] = useState("");

  const [tempTarget, setTempTarget] = useState<BillingAccessRow | null>(null);
  const [tempStartDate, setTempStartDate] = useState(() => isoToIstInputs(new Date().toISOString()).date);
  const [tempExpDate, setTempExpDate] = useState(() => defaultIstFutureInputs(2).date);
  const [tempExpTime, setTempExpTime] = useState("23:59");
  const [tempReason, setTempReason] = useState("");
  const [tempNotes, setTempNotes] = useState("");

  const [settleTarget, setSettleTarget] = useState<BillingAccessRow | null>(null);
  const [settleUtr, setSettleUtr] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const res = await fetch(`/api/admin/billing-access?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setData(json as BillingAccessOverviewData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load billing & access data");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 150);
    let rtTimer: ReturnType<typeof setTimeout> | null = null;
    const unsub = realtimeManager.subscribe({
      authScope: "admin",
      onEvent: (ev) => {
        if (
          ev.event_type === "billing_updated" ||
          ev.event_type === "invoice_generated" ||
          ev.event_type === "payment_confirmed" ||
          ev.event_type === "payment_failed" ||
          ev.event_type === "account_blocked" ||
          ev.event_type === "account_unblocked" ||
          ev.event_type === "temp_access_updated" ||
          ev.event_type === "tenant_registered" ||
          ev.event_type === "admin_overview_dirty"
        ) {
          if (rtTimer) clearTimeout(rtTimer);
          rtTimer = setTimeout(() => {
            rtTimer = null;
            void loadData();
          }, 200);
        }
      },
      onReconcile: () => void loadData(),
    });
    return () => {
      clearTimeout(t);
      unsub();
      if (rtTimer) clearTimeout(rtTimer);
    };
  }, [loadData]);

  const rows = useMemo(() => data?.restaurants || [], [data]);

  const invokeAction = async (payload: Record<string, unknown>, okMsg: string) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/billing-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast(json.error || "Action failed", "error");
        return false;
      }
      toast(okMsg, "success");
      await loadData();
      return true;
    } catch {
      toast("Network error updating restaurant access.", "error");
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    if (!rows.length) return;
    const headers = [
      "Tenant Code",
      "Restaurant Name",
      "Owner Name",
      "Email",
      "Phone",
      "Effective Status",
      "Cycle Start (IST)",
      "Cycle Expiry (IST)",
      "Cycle Billable Orders",
      "Amount Due (INR)",
      "Last Payment (IST)",
      "Admin Access Status",
      "Access Expiry (IST)",
    ];
    const lines = [
      headers.map(sanitizeCsvCell).join(","),
      ...rows.map((r) =>
        [
          r.tenant_code,
          r.restaurant_name,
          r.owner_name,
          r.email,
          r.phone,
          r.decision.effective_status,
          r.cycle_start_ist,
          r.cycle_end_ist,
          r.due_invoice?.total_billable_orders ?? r.current_cycle_orders,
          r.decision.amount_due,
          r.last_payment_ist || "—",
          r.access_control.access_status,
          r.decision.temp_access_expires_ist || "—",
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `findine-billing-access-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!can("billing:read")) return <PermissionDenied permission="billing:read" />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Restaurant Billing & Access Management"
        description="30-day usage cycle control (₹1/billable order, no cap), overdue access enforcement, temporary access grants, and admin locks (all timestamps shown in IST)."
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium text-[#17211D] hover:bg-[#F7F9F8] inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium text-[#17211D] hover:bg-[#F7F9F8] inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={loadData} />}

      {loading && !data ? (
        <LoadingSkeleton rows={6} />
      ) : data ? (
        <>
          {/* Overview KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <KpiCard label="Total Restaurants" value={data.kpis.total_restaurants} icon={ShieldCheck} />
            <KpiCard
              label="Active Restaurants"
              value={data.kpis.active_restaurants}
              tone="success"
              icon={CheckCircle2}
            />
            <KpiCard
              label="Payment-Due"
              value={data.kpis.payment_due_restaurants}
              tone={data.kpis.payment_due_restaurants > 0 ? "error" : "default"}
              icon={Wallet}
            />
            <KpiCard
              label="Admin-Blocked"
              value={data.kpis.admin_blocked_restaurants}
              tone={data.kpis.admin_blocked_restaurants > 0 ? "error" : "default"}
              icon={Ban}
            />
            <KpiCard
              label="Temporary Access"
              value={data.kpis.temp_access_restaurants}
              tone={data.kpis.temp_access_restaurants > 0 ? "warning" : "default"}
              icon={Clock}
            />
            <KpiCard
              label="Total Outstanding"
              value={formatMoney(data.kpis.total_outstanding_payments)}
              tone={data.kpis.total_outstanding_payments > 0 ? "error" : "default"}
            />
            <KpiCard
              label="Collected This Month"
              value={formatMoney(data.kpis.revenue_collected_this_month)}
              tone="brand"
            />
            <KpiCard
              label="Collected Prev Cycle"
              value={formatMoney(data.kpis.revenue_collected_previous_cycle)}
            />
            <KpiCard
              label="Upcoming Cycle Expiries"
              value={data.kpis.upcoming_billing_expiries}
              hint="Ending within 5 days"
            />
          </div>

          {/* Temporary Access Expiring Soon */}
          <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7ECE8] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#C27D1A]" />
                <h2 className="text-sm font-semibold text-[#17211D]">
                  Temporary Access Expiring Soon ({data.expiring_temp_access.length})
                </h2>
              </div>
              <span className="text-[11px] text-[#748078]">
                Auto-revokes at expiry IST without resetting 30-day billing cycle
              </span>
            </div>
            {data.expiring_temp_access.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#748078]">
                No active temporary access overrides right now.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F7F9F8] border-b border-[#E7ECE8] text-[11px] text-[#748078]">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-medium">Restaurant</th>
                      <th className="px-4 py-2.5 text-left font-medium">Expiry (IST)</th>
                      <th className="px-4 py-2.5 text-right font-medium">Amount Pending</th>
                      <th className="px-4 py-2.5 text-left font-medium">Reason</th>
                      <th className="px-4 py-2.5 text-left font-medium">Granted By</th>
                      <th className="px-4 py-2.5 text-right font-medium">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF]">
                    {data.expiring_temp_access.map((ex) => {
                      const matched = rows.find((r) => r.tenant_code === ex.tenant_code);
                      return (
                        <tr key={ex.tenant_code} className="hover:bg-[#F7F9F8]">
                          <td className="px-4 py-2.5 font-semibold text-[#17211D]">
                            {ex.restaurant_name}
                            <div className="text-[10px] text-[#748078] font-normal">
                              {ex.tenant_code} · {ex.owner_name}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-medium text-[#9C6514]">
                            {ex.expires_at_ist || "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                            {formatMoney(ex.amount_pending)}
                          </td>
                          <td className="px-4 py-2.5 text-[#47544D] max-w-xs truncate">{ex.reason}</td>
                          <td className="px-4 py-2.5 text-[#748078]">{ex.granted_by}</td>
                          <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            {matched && (
                              <button
                                type="button"
                                onClick={() => {
                                  const ist = isoToIstInputs(matched.decision.temp_access_expires_at);
                                  setTempTarget(matched);
                                  setTempStartDate(
                                    isoToIstInputs(matched.access_control.access_start_at || new Date().toISOString()).date
                                  );
                                  setTempExpDate(ist.date);
                                  setTempExpTime(ist.time);
                                  setTempReason(ex.reason || "");
                                  setTempNotes(matched.access_control.admin_note || "");
                                }}
                                className="px-2.5 py-1 rounded-md border border-[#E7ECE8] bg-white hover:bg-[#F7F9F8] font-medium"
                              >
                                Edit Expiry
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void invokeAction(
                                  {
                                    action: "remove_temp_access",
                                    tenant_code: ex.tenant_code,
                                    reason: "Removed from expiring access panel",
                                  },
                                  `Removed temporary access for ${ex.restaurant_name}`
                                )
                              }
                              className="px-2.5 py-1 rounded-md border border-[#DC4C4C]/30 text-[#B42F2F] hover:bg-[#DC4C4C]/10 font-medium"
                            >
                              Revoke
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Search & Filters */}
          <div className="rounded-xl bg-white border border-[#E7ECE8] p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-3.5 h-3.5 text-[#748078] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search restaurant, owner, email, phone, code..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#E7ECE8] bg-[#FBFDFB] text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FILTER_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStatusFilter(t.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                      statusFilter === t.id
                        ? "bg-[#176B50] border-[#176B50] text-white"
                        : "bg-white border-[#E7ECE8] text-[#47544D] hover:bg-[#F7F9F8]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Restaurant Billing & Access Directory */}
            <div className="overflow-x-auto border border-[#E7ECE8] rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-[#F7F9F8] border-b border-[#E7ECE8] text-[11px] text-[#748078]">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-medium">Restaurant</th>
                    <th className="px-3 py-2.5 text-left font-medium">Owner / Contact</th>
                    <th className="px-3 py-2.5 text-left font-medium">Account Status</th>
                    <th className="px-3 py-2.5 text-left font-medium">Billing Cycle (IST)</th>
                    <th className="px-3 py-2.5 text-right font-medium">Billable Orders</th>
                    <th className="px-3 py-2.5 text-right font-medium">Amount Due</th>
                    <th className="px-3 py-2.5 text-left font-medium">Last Payment (IST)</th>
                    <th className="px-3 py-2.5 text-left font-medium">Admin Access / Expiry (IST)</th>
                    <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF]">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-[#748078]">
                        No restaurants match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.tenant_code} className="hover:bg-[#F7F9F8]/70">
                        <td className="px-3 py-3 align-top">
                          <Link
                            href={`/admin/restaurants/${encodeURIComponent(r.tenant_code)}`}
                            className="font-semibold text-[#17211D] hover:text-[#176B50] hover:underline"
                          >
                            {r.restaurant_name}
                          </Link>
                          <div className="text-[10px] font-mono text-[#748078]">
                            {r.tenant_code} · {r.city || "—"}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <div className="font-medium text-[#17211D]">{r.owner_name}</div>
                          <div className="text-[10px] text-[#748078]">{r.email || "—"}</div>
                          <div className="text-[10px] text-[#748078]">{r.phone || "—"}</div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <StatusBadge status={r.decision.effective_status} />
                          <div className="text-[10px] text-[#748078] mt-1">
                            {r.decision.allowed ? "Operational Access Open" : "Workspace Restricted"}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <div className="font-medium text-[#17211D]">
                            Cycle #{r.subscription.cycle_number} · Day {r.days_elapsed} of{" "}
                            {r.subscription.billing_cycle_days}
                          </div>
                          <div className="text-[10px] text-[#748078]">Start: {r.cycle_start_ist}</div>
                          <div className="text-[10px] text-[#176B50] font-medium">
                            Next / Expiry: {r.cycle_end_ist}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top text-right tabular-nums">
                          <div className="font-semibold text-[#17211D]">
                            {r.due_invoice
                              ? r.due_invoice.total_billable_orders
                              : r.current_cycle_orders}
                          </div>
                          <div className="text-[10px] text-[#748078]">
                            ₹{r.subscription.price_per_order}/order
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top text-right tabular-nums">
                          <div
                            className={`font-semibold ${
                              r.decision.amount_due > 0 ? "text-[#B42F2F]" : "text-[#17211D]"
                            }`}
                          >
                            {formatMoney(r.decision.amount_due)}
                          </div>
                          <div className="text-[10px] text-[#748078]">
                            {r.due_invoice
                              ? r.due_invoice.payment_status.replace(/_/g, " ")
                              : `Accruing: ${formatMoney(r.current_cycle_amount)}`}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap text-[11px] text-[#47544D]">
                          {r.last_payment_ist || "—"}
                        </td>
                        <td className="px-3 py-3 align-top">
                          <StatusBadge status={r.access_control.access_status} />
                          {r.decision.temp_access_active && (
                            <div className="text-[10px] text-[#9C6514] mt-1 font-medium">
                              Until {r.decision.temp_access_expires_ist}
                            </div>
                          )}
                          {r.access_control.scheduled_block_at && !r.access_control.manual_block_active && (
                            <div className="text-[10px] text-[#B42F2F] mt-1">
                              Scheduled block: {formatDateTime(r.access_control.scheduled_block_at)}
                            </div>
                          )}
                          {r.access_control.access_reason && (
                            <div className="text-[10px] text-[#748078] mt-0.5 max-w-[180px] truncate">
                              {r.access_control.access_reason}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 align-top text-right">
                          <div className="flex flex-col items-end gap-1 whitespace-nowrap">
                            {r.access_control.manual_block_active ||
                            r.decision.effective_status === "ADMIN_BLOCKED" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setUnblockTarget(r);
                                  setUnblockReason("Account reviewed and unblocked by admin");
                                }}
                                className="px-2.5 py-1 rounded-md bg-[#176B50] text-white text-[11px] font-medium hover:bg-[#124B3B] inline-flex items-center gap-1"
                              >
                                <Unlock className="w-3 h-3" />
                                Unblock
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setBlockTarget(r);
                                  setBlockReason("");
                                  setBlockNotes("");
                                  setBlockImmediate(true);
                                }}
                                className="px-2.5 py-1 rounded-md border border-[#DC4C4C]/30 text-[#B42F2F] hover:bg-[#DC4C4C]/10 text-[11px] font-medium inline-flex items-center gap-1"
                              >
                                <Ban className="w-3 h-3" />
                                Block User
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                const def = r.decision.temp_access_expires_at
                                  ? isoToIstInputs(r.decision.temp_access_expires_at)
                                  : defaultIstFutureInputs(2);
                                setTempTarget(r);
                                setTempStartDate(
                                  isoToIstInputs(
                                    r.access_control.access_start_at || new Date().toISOString()
                                  ).date
                                );
                                setTempExpDate(def.date);
                                setTempExpTime(def.time);
                                setTempReason(
                                  r.access_control.access_reason || "Payment promised — temporary extension"
                                );
                                setTempNotes(r.access_control.admin_note || "");
                              }}
                              className="px-2.5 py-1 rounded-md border border-[#E7ECE8] bg-white hover:bg-[#F7F9F8] text-[#17211D] text-[11px] font-medium inline-flex items-center gap-1"
                            >
                              <CalendarClock className="w-3 h-3 text-[#176B50]" />
                              {r.decision.temp_access_active
                                ? "Set / Extend Expiry"
                                : "Grant Temp Access"}
                            </button>

                            {r.due_invoice && r.decision.amount_due > 0 && can("billing:manage") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSettleTarget(r);
                                  setSettleUtr("");
                                }}
                                className="px-2.5 py-1 rounded-md border border-[#176B50]/30 text-[#176B50] hover:bg-[#176B50]/10 text-[11px] font-medium inline-flex items-center gap-1"
                              >
                                <Wallet className="w-3 h-3" />
                                Verify Payment
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Access & Billing Override Audit Trail */}
          <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7ECE8] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#176B50]" />
                <h2 className="text-sm font-semibold text-[#17211D]">
                  Recent Billing &amp; Access Audit Log
                </h2>
              </div>
              <Link href="/admin/audit-logs" className="text-xs font-medium text-[#176B50] hover:underline">
                Full Platform Audit →
              </Link>
            </div>
            {data.audit_logs.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#748078]">
                No billing or access overrides logged yet.
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2EF] max-h-72 overflow-y-auto">
                {data.audit_logs.slice(0, 25).map((log) => (
                  <div key={log.id} className="px-4 py-2.5 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-[#17211D]">{log.tenant_code}</span>{" "}
                      · <span className="font-medium text-[#176B50]">{log.action.replace(/_/g, " ")}</span>{" "}
                      ({log.previous_status || "—"} → <strong>{log.new_status || "—"}</strong>)
                      {log.reason && (
                        <div className="text-[11px] text-[#47544D] mt-0.5">{log.reason}</div>
                      )}
                    </div>
                    <div className="text-right text-[10px] text-[#748078] shrink-0">
                      <div>{log.admin_email || "system"}</div>
                      <div>{formatDateTime(log.created_at)} IST</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}

      {/* Block User Confirmation Modal */}
      {blockTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E7ECE8] shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E7ECE8] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#17211D]">
                Block Restaurant Access — {blockTarget.restaurant_name}
              </h3>
              <button type="button" onClick={() => setBlockTarget(null)} className="text-[#748078]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-[#748078]">
                Blocking changes account status to <strong>ADMIN_BLOCKED</strong> and denies protected dashboard, API, and ordering operations server-side.
              </p>
              <div>
                <label className="block font-semibold text-[#17211D] mb-1">Reason for blocking *</label>
                <input
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Enter reason shown to owner"
                  className="w-full h-9 px-3 rounded-lg border border-[#E7ECE8]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#17211D] mb-1">Internal admin note</label>
                <textarea
                  rows={2}
                  value={blockNotes}
                  onChange={(e) => setBlockNotes(e.target.value)}
                  placeholder="Internal verification note"
                  className="w-full p-2.5 rounded-lg border border-[#E7ECE8]"
                />
              </div>
              <div className="flex items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 font-medium">
                  <input
                    type="radio"
                    checked={blockImmediate}
                    onChange={() => setBlockImmediate(true)}
                  />
                  Block immediately
                </label>
                <label className="inline-flex items-center gap-1.5 font-medium">
                  <input
                    type="radio"
                    checked={!blockImmediate}
                    onChange={() => setBlockImmediate(false)}
                  />
                  Schedule block (IST)
                </label>
              </div>
              {!blockImmediate && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={blockSchedDate}
                    onChange={(e) => setBlockSchedDate(e.target.value)}
                    className="h-9 px-2.5 rounded-lg border border-[#E7ECE8]"
                  />
                  <input
                    type="time"
                    value={blockSchedTime}
                    onChange={(e) => setBlockSchedTime(e.target.value)}
                    className="h-9 px-2.5 rounded-lg border border-[#E7ECE8]"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBlockTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E7ECE8] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting || !blockReason.trim()}
                  onClick={async () => {
                    const ok = await invokeAction(
                      {
                        action: "block",
                        tenant_code: blockTarget.tenant_code,
                        reason: blockReason.trim(),
                        notes: blockNotes.trim(),
                        immediate: blockImmediate,
                        scheduled_date: blockSchedDate,
                        scheduled_time: blockSchedTime,
                      },
                      `${blockTarget.restaurant_name} access restricted.`
                    );
                    if (ok) setBlockTarget(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#DC4C4C] text-white font-semibold disabled:opacity-50"
                >
                  Confirm Block
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unblock Confirmation Modal */}
      {unblockTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E7ECE8] shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E7ECE8] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#17211D]">
                Unblock Restaurant — {unblockTarget.restaurant_name}
              </h3>
              <button type="button" onClick={() => setUnblockTarget(null)} className="text-[#748078]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-[#748078]">
                Unblocking removes manual admin lock. If this restaurant still has an expired unpaid 30-day billing period, its status will safely evaluate to <strong>PAYMENT_DUE</strong> without resetting its billing cycle.
              </p>
              <div>
                <label className="block font-semibold text-[#17211D] mb-1">Reason / Audit Note</label>
                <input
                  value={unblockReason}
                  onChange={(e) => setUnblockReason(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#E7ECE8]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUnblockTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E7ECE8] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    const ok = await invokeAction(
                      {
                        action: "unblock",
                        tenant_code: unblockTarget.tenant_code,
                        reason: unblockReason.trim(),
                      },
                      `${unblockTarget.restaurant_name} unblocked.`
                    );
                    if (ok) setUnblockTarget(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#176B50] text-white font-semibold"
                >
                  Confirm Unblock
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grant / Set Temporary Access Expiry Modal */}
      {tempTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E7ECE8] shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E7ECE8] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#17211D]">
                Set Temporary Access Expiry — {tempTarget.restaurant_name}
              </h3>
              <button type="button" onClick={() => setTempTarget(null)} className="text-[#748078]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-[#748078]">
                Allows temporary platform access until the selected <strong>India Standard Time (IST)</strong> timestamp without resetting the 30-day billing cycle. Automatically rechecks billing upon expiry.
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-[#17211D] mb-1">Start Date (IST)</label>
                  <input
                    type="date"
                    value={tempStartDate}
                    onChange={(e) => setTempStartDate(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-[#E7ECE8]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17211D] mb-1">Until Date (IST) *</label>
                  <input
                    type="date"
                    value={tempExpDate}
                    onChange={(e) => setTempExpDate(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-[#E7ECE8]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#17211D] mb-1">Until Time (IST)</label>
                  <input
                    type="time"
                    value={tempExpTime}
                    onChange={(e) => setTempExpTime(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-[#E7ECE8]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 5, 7].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      const base = new Date(`${tempExpDate || defaultIstFutureInputs(0).date}T00:00:00Z`).getTime();
                      const baseOrNow = Number.isFinite(base) ? Math.max(base, Date.now()) : Date.now();
                      const next = new Date(baseOrNow + days * 86_400_000 + 330 * 60_000);
                      setTempExpDate(next.toISOString().slice(0, 10));
                      setTempExpTime("23:59");
                    }}
                    className="px-2 py-1 rounded border border-[#E7ECE8] bg-[#F7F9F8] hover:bg-[#EAF3EC] text-[11px] font-medium"
                  >
                    + {days} Day{days > 1 ? "s" : ""}
                  </button>
                ))}
              </div>
              <div>
                <label className="block font-semibold text-[#17211D] mb-1">Reason *</label>
                <input
                  value={tempReason}
                  onChange={(e) => setTempReason(e.target.value)}
                  placeholder="e.g., Payment promised in two days"
                  className="w-full h-9 px-3 rounded-lg border border-[#E7ECE8]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#17211D] mb-1">Internal note</label>
                <textarea
                  rows={2}
                  value={tempNotes}
                  onChange={(e) => setTempNotes(e.target.value)}
                  placeholder="Optional admin notes"
                  className="w-full p-2.5 rounded-lg border border-[#E7ECE8]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {tempTarget.decision.temp_access_active ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      const ok = await invokeAction(
                        {
                          action: "remove_temp_access",
                          tenant_code: tempTarget.tenant_code,
                          reason: "Removed by administrator",
                        },
                        `Removed temporary access for ${tempTarget.restaurant_name}`
                      );
                      if (ok) setTempTarget(null);
                    }}
                    className="px-3 py-2 rounded-lg border border-[#DC4C4C]/30 text-[#B42F2F] font-medium"
                  >
                    Remove Temp Access
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTempTarget(null)}
                    className="px-3.5 py-2 rounded-lg border border-[#E7ECE8] font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !tempReason.trim() || !tempExpDate}
                    onClick={async () => {
                      const ok = await invokeAction(
                        {
                          action: tempTarget.decision.temp_access_active
                            ? "set_access_expiry"
                            : "grant_temp_access",
                          tenant_code: tempTarget.tenant_code,
                          start_date: tempStartDate,
                          start_time: "00:00",
                          expires_date: tempExpDate,
                          expires_time: tempExpTime,
                          reason: tempReason.trim(),
                          notes: tempNotes.trim(),
                        },
                        `Temporary access updated until ${tempExpDate} ${tempExpTime} IST`
                      );
                      if (ok) setTempTarget(null);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#176B50] text-white font-semibold disabled:opacity-50"
                  >
                    Save Access Expiry
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Verify & Settle Invoice Modal */}
      {settleTarget?.due_invoice && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E7ECE8] shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E7ECE8] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#17211D]">
                Verify Payment — {settleTarget.restaurant_name}
              </h3>
              <button type="button" onClick={() => setSettleTarget(null)} className="text-[#748078]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="rounded-xl bg-[#F7F9F8] border border-[#E7ECE8] p-3 space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#748078]">Invoice:</span>
                  <span className="font-mono font-semibold">
                    {settleTarget.due_invoice.invoice_number}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#748078]">Billable Orders:</span>
                  <span className="font-semibold">
                    {settleTarget.due_invoice.total_billable_orders} × ₹
                    {settleTarget.subscription.price_per_order}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#748078]">Amount Due:</span>
                  <span className="font-bold text-[#176B50]">
                    {formatMoney(settleTarget.decision.amount_due)}
                  </span>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#17211D] mb-1">
                  Bank / UPI UTR Reference (optional)
                </label>
                <input
                  value={settleUtr}
                  onChange={(e) => setSettleUtr(e.target.value)}
                  placeholder="Enter verified transaction reference / UTR"
                  className="w-full h-9 px-3 rounded-lg border border-[#E7ECE8]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettleTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E7ECE8] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    const ok = await invokeAction(
                      {
                        action: "verify_settle_invoice",
                        tenant_code: settleTarget.tenant_code,
                        invoice_id: settleTarget.due_invoice!.id,
                        utr: settleUtr.trim(),
                      },
                      `Invoice settled & ${settleTarget.restaurant_name} reactivated.`
                    );
                    if (ok) setSettleTarget(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#176B50] text-white font-semibold"
                >
                  Confirm &amp; Unlock Account
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

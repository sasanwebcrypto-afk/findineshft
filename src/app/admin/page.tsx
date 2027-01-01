"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  ClipboardCheck,
  HeartPulse,
  ReceiptIndianRupee,
  RefreshCw,
  ShoppingBag,
  Store,
  TrendingDown,
  Users,
  Wallet,
} from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import { realtimeManager } from "@/lib/realtimeClient";
import {
  ChartCard,
  DateRangeSelector,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
} from "@/components/admin/AdminPrimitives";
import {
  SimpleAreaChart,
  SimpleBarChart,
  SimpleDonutChart,
  SimpleLineChart,
} from "@/components/admin/AdminCharts";

interface OverviewResponse {
  ok: boolean;
  generated_at: string;
  range: { label: string };
  kpis: {
    total_restaurants: number;
    active_restaurants: number;
    inactive_restaurants: number;
    suspended_restaurants: number;
    pending_applications: number;
    total_outlets: number;
    orders_today: number;
    orders_this_month: number;
    orders_in_range: number;
    lifetime_orders: number;
    revenue_today: number;
    revenue_this_month: number;
    revenue_in_range: number;
    revenue_lifetime: number;
    active_customers: number;
    monthly_active_restaurants: number;
    churn_rate: number;
    outstanding_platform_charges: number;
    api_health: string;
    db_latency_ms: number;
    fee_rate_inr: number;
  };
  charts: {
    revenue_over_time: { date: string; revenue: number; orders: number }[];
    registration_growth: { date: string; registrations: number }[];
    monthly_active_restaurants: { month: string; restaurants: number }[];
    revenue_by_city: { city: string; revenue: number; orders: number; restaurants: number }[];
    orders_by_channel: { channel: string; count: number }[];
    feature_usage: { key: string; name: string; restaurants: number; adoptionPct: number }[];
  };
  top_restaurants: {
    id: string;
    tenant_code: string;
    restaurant_name: string;
    city?: string;
    billable_orders_count: number;
    platform_revenue: number;
    account_status: string;
  }[];
  recent_restaurants: {
    id: string;
    tenant_code: string;
    restaurant_name: string;
    owner_name: string;
    city?: string;
    created_at: string;
    account_status: string;
  }[];
  recent_transactions: {
    id: string;
    order_ref: string;
    merchant_name: string;
    amount: number;
    status: string;
    created_at: string;
  }[];
  live_activity: {
    id: string;
    kind: string;
    severity: string;
    title: string;
    subtitle: string;
    timestamp: string;
  }[];
  alerts: {
    id: string;
    severity: string;
    title: string;
    message: string;
    href: string;
  }[];
  health: {
    database: { status: string; latency_ms: number };
    sms: { status: string; provider: string };
    email: { status: string };
    payments: { connected_merchants: number };
  };
}

export default function AdminOverviewPage() {
  const { rangeQuery, toast } = useAdmin();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    async (force = false) => {
      setError("");
      try {
        const res = await fetch(
          `/api/admin/overview?${rangeQuery}${force ? "&refresh=1" : ""}`,
          { cache: "no-store" }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.ok) {
          setError(json?.error || "Failed to load overview metrics.");
          return;
        }
        setData(json as OverviewResponse);
        if (force) toast("Dashboard metrics refreshed", "success");
      } catch {
        setError("Network error loading overview.");
      } finally {
        setLoading(false);
      }
    },
    [rangeQuery, toast]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      void load(false);
    }, 0);
    let rtTimer: ReturnType<typeof setTimeout> | null = null;
    const unsub = realtimeManager.subscribe({
      authScope: "admin",
      onEvent: () => {
        if (rtTimer) clearTimeout(rtTimer);
        rtTimer = setTimeout(() => {
          rtTimer = null;
          void load(false);
        }, 250);
      },
      onReconcile: () => void load(false),
    });
    return () => {
      clearTimeout(t);
      unsub();
      if (rtTimer) clearTimeout(rtTimer);
    };
  }, [load]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Platform Overview" description="Loading real-time metrics..." />
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <PageHeader title="Platform Overview" />
        <ErrorState message={error || "No data"} onRetry={() => load(true)} />
      </div>
    );
  }

  const { kpis, charts } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Overview"
        description={`Live intelligence across all Findine restaurants · ₹0/month + ₹${kpis.fee_rate_inr}/eligible order`}
        actions={
          <>
            <DateRangeSelector />
            <button
              type="button"
              onClick={() => load(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium text-[#17211D] hover:bg-[#F7F9F8]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <a
              href="/api/admin/export?type=billing"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#176B50] text-white text-xs font-semibold hover:bg-[#124B3B]"
            >
              Export Ledger
            </a>
          </>
        }
      />

      {/* Important Alerts */}
      {data.alerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.alerts.map((al) => (
            <Link
              key={al.id}
              href={al.href}
              className={`rounded-xl border p-3.5 bg-white flex items-start gap-3 hover:shadow-sm transition ${
                al.severity === "critical"
                  ? "border-[#DC4C4C]/35"
                  : al.severity === "warning"
                  ? "border-[#E9A23B]/40"
                  : "border-[#E7ECE8]"
              }`}
            >
              <AlertTriangle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  al.severity === "critical"
                    ? "text-[#DC4C4C]"
                    : al.severity === "warning"
                    ? "text-[#E9A23B]"
                    : "text-[#176B50]"
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#17211D]">{al.title}</div>
                <div className="text-[11px] text-[#748078] mt-0.5">{al.message}</div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#748078] shrink-0 mt-0.5" />
            </Link>
          ))}
        </div>
      )}

      {/* 16 Core KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Restaurants" value={kpis.total_restaurants} icon={Building2} />
        <KpiCard label="Active Restaurants" value={kpis.active_restaurants} tone="success" icon={Building2} />
        <KpiCard label="Inactive Restaurants" value={kpis.inactive_restaurants} tone="warning" icon={Building2} />
        <KpiCard label="Pending Applications" value={kpis.pending_applications} tone={kpis.pending_applications > 0 ? "warning" : "default"} icon={ClipboardCheck} />

        <KpiCard label="Total Outlets" value={kpis.total_outlets} icon={Store} />
        <KpiCard label="Orders Today" value={kpis.orders_today} icon={ShoppingBag} />
        <KpiCard label="Orders This Month" value={kpis.orders_this_month} icon={ShoppingBag} />
        <KpiCard label="Lifetime Orders" value={kpis.lifetime_orders} icon={ShoppingBag} />

        <KpiCard label="Today's Platform Revenue" value={formatMoney(kpis.revenue_today)} tone="brand" icon={ReceiptIndianRupee} hint={`₹${kpis.fee_rate_inr}/eligible order`} />
        <KpiCard label="Monthly Platform Revenue" value={formatMoney(kpis.revenue_this_month)} tone="brand" icon={ReceiptIndianRupee} />
        <KpiCard label="Lifetime Platform Revenue" value={formatMoney(kpis.revenue_lifetime)} tone="success" icon={ReceiptIndianRupee} />
        <KpiCard label="Outstanding Charges" value={formatMoney(kpis.outstanding_platform_charges)} tone={kpis.outstanding_platform_charges > 0 ? "error" : "default"} icon={Wallet} />

        <KpiCard label="Active Customers" value={kpis.active_customers} icon={Users} />
        <KpiCard label="Monthly Active Restaurants" value={kpis.monthly_active_restaurants} icon={Activity} />
        <KpiCard label="Restaurant Churn Rate" value={`${kpis.churn_rate}%`} tone={kpis.churn_rate > 15 ? "error" : "default"} icon={TrendingDown} />
        <KpiCard
          label="API & Database Health"
          value={kpis.api_health}
          tone={kpis.api_health === "Healthy" ? "success" : "error"}
          icon={HeartPulse}
          hint={`DB ping: ${kpis.db_latency_ms}ms`}
        />
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Platform Revenue Over Time"
          subtitle={`Eligible billable orders × ₹${kpis.fee_rate_inr} (${data.range.label})`}
        >
          <SimpleAreaChart
            data={charts.revenue_over_time as unknown as Record<string, unknown>[]}
            xKey="date"
            yKey="revenue"
            label="Revenue"
            valuePrefix="₹"
          />
        </ChartCard>

        <ChartCard
          title="Daily Order Volume"
          subtitle={`Orders processed across POS & QR (${data.range.label})`}
        >
          <SimpleBarChart
            data={charts.revenue_over_time as unknown as Record<string, unknown>[]}
            xKey="date"
            yKey="orders"
            label="Orders"
            color="#124B3B"
          />
        </ChartCard>

        <ChartCard
          title="Restaurant Registration Growth"
          subtitle={`New restaurant signups (${data.range.label})`}
        >
          <SimpleLineChart
            data={charts.registration_growth as unknown as Record<string, unknown>[]}
            xKey="date"
            yKey="registrations"
            label="Registrations"
          />
        </ChartCard>

        <ChartCard
          title="Monthly Active Restaurants"
          subtitle="Distinct restaurants with orders each month"
        >
          <SimpleBarChart
            data={charts.monthly_active_restaurants as unknown as Record<string, unknown>[]}
            xKey="month"
            yKey="restaurants"
            label="Active Restaurants"
            color="#2C8A6A"
          />
        </ChartCard>

        <ChartCard
          title="Revenue by City"
          subtitle="Platform fee revenue per city"
        >
          <SimpleBarChart
            data={charts.revenue_by_city as unknown as Record<string, unknown>[]}
            xKey="city"
            yKey="revenue"
            label="Revenue"
            valuePrefix="₹"
            horizontal
          />
        </ChartCard>

        <ChartCard
          title="Orders by Ordering Channel"
          subtitle="POS vs QR vs Waiter vs Online"
        >
          <SimpleDonutChart
            data={charts.orders_by_channel as unknown as Record<string, unknown>[]}
            nameKey="channel"
            valueKey="count"
          />
        </ChartCard>
      </div>

      {/* Feature Usage Chart */}
      <ChartCard
        title="Platform Feature Usage & Adoption"
        subtitle="Restaurants actively using each Findine capability"
        action={
          <Link href="/admin/features" className="text-xs font-medium text-[#176B50] hover:underline">
            View details →
          </Link>
        }
      >
        <SimpleBarChart
          data={charts.feature_usage as unknown as Record<string, unknown>[]}
          xKey="name"
          yKey="restaurants"
          label="Restaurants"
          color="#176B50"
        />
      </ChartCard>

      {/* Lists Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7ECE8] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#17211D]">Top-Performing Restaurants</h3>
            <Link href="/admin/restaurants" className="text-xs font-medium text-[#176B50] hover:underline">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-[#EEF2EF]">
            {data.top_restaurants.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#748078]">No restaurants yet.</div>
            ) : (
              data.top_restaurants.map((r) => (
                <Link
                  key={r.id}
                  href={`/admin/restaurants/${encodeURIComponent(r.tenant_code)}`}
                  className="px-4 py-3 flex items-center justify-between hover:bg-[#F7F9F8] transition text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#17211D] truncate">{r.restaurant_name}</div>
                    <div className="text-[11px] text-[#748078]">
                      {r.tenant_code} · {r.city || "India"}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-[#176B50] tabular-nums">
                      {formatMoney(r.platform_revenue)}
                    </div>
                    <div className="text-[10px] text-[#748078] tabular-nums">
                      {r.billable_orders_count} billable orders
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7ECE8] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#17211D]">Recently Registered</h3>
            <Link href="/admin/restaurants" className="text-xs font-medium text-[#176B50] hover:underline">
              Manage →
            </Link>
          </div>
          <div className="divide-y divide-[#EEF2EF]">
            {data.recent_restaurants.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#748078]">No registrations yet.</div>
            ) : (
              data.recent_restaurants.map((r) => (
                <Link
                  key={r.id}
                  href={`/admin/restaurants/${encodeURIComponent(r.tenant_code)}`}
                  className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-[#F7F9F8] transition text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#17211D] truncate">{r.restaurant_name}</div>
                    <div className="text-[11px] text-[#748078] truncate">
                      {r.owner_name} · {formatDateTime(r.created_at)}
                    </div>
                  </div>
                  <StatusBadge status={r.account_status} />
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7ECE8] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#17211D]">Recent UPI Transactions</h3>
            <Link href="/admin/payments" className="text-xs font-medium text-[#176B50] hover:underline">
              Monitor →
            </Link>
          </div>
          <div className="divide-y divide-[#EEF2EF]">
            {data.recent_transactions.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#748078]">No payment transactions yet.</div>
            ) : (
              data.recent_transactions.map((tx) => (
                <div key={tx.id} className="px-4 py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-[#17211D] font-mono">{tx.order_ref}</div>
                    <div className="text-[11px] text-[#748078]">{tx.merchant_name}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold tabular-nums">{formatMoney(tx.amount)}</div>
                    <StatusBadge status={tx.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E7ECE8] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#17211D]">Live Platform Activity</h3>
            <Link href="/admin/live-activity" className="text-xs font-medium text-[#176B50] hover:underline">
              Live feed →
            </Link>
          </div>
          <div className="divide-y divide-[#EEF2EF] max-h-72 overflow-y-auto">
            {data.live_activity.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#748078]">No activity recorded yet.</div>
            ) : (
              data.live_activity.map((ev) => (
                <div key={ev.id} className="px-4 py-2.5 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-[#17211D] truncate">{ev.title}</div>
                    <div className="text-[11px] text-[#748078] truncate">{ev.subtitle}</div>
                  </div>
                  <span className="text-[10px] text-[#748078] whitespace-nowrap shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* System Health Snapshot */}
      <div className="rounded-xl bg-white border border-[#E7ECE8] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#748078]">Database:</span>
            <StatusBadge status={data.health.database.status} />
            <span className="text-[11px] text-[#748078]">{data.health.database.latency_ms}ms</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#748078]">SMS:</span>
            <StatusBadge status={data.health.sms.status} label={data.health.sms.provider} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#748078]">Email:</span>
            <StatusBadge status={data.health.email.status} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#748078]">Merchant UPIs:</span>
            <span className="font-semibold text-[#17211D]">{data.health.payments.connected_merchants}</span>
          </div>
        </div>
        <Link href="/admin/billing-access" className="text-xs font-medium text-[#176B50] hover:underline">
          Billing &amp; Access Control →
        </Link>
        <Link href="/admin/system-health" className="text-xs font-medium text-[#176B50] hover:underline">
          Open System Health →
        </Link>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Calculator,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  QrCode,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Utensils,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { TimeAgo } from "@/components/TimeAgo";
import type { OrderStatus } from "@/types/dineos";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildRealChartData(
  orders: { created_at: string; total_amount: number }[],
  period: "This week" | "This month"
) {
  const now = new Date();
  if (period === "This week") {
    const dayOfWeek = (now.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
    const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);
    const totals = [0, 0, 0, 0, 0, 0, 0];
    for (const o of orders) {
      const d = new Date(o.created_at);
      if (d >= weekStart && d < weekEnd) {
        const idx = (d.getDay() + 6) % 7;
        totals[idx] += o.total_amount;
      }
    }
    return WEEK_DAYS.map((day, idx) => ({ day, sales: Math.round(totals[idx]) }));
  }

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const weeks = [0, 0, 0, 0];
  for (const o of orders) {
    const d = new Date(o.created_at);
    if (d >= monthStart && d < nextMonthStart) {
      const wkIdx = Math.min(3, Math.floor((d.getDate() - 1) / 7));
      weeks[wkIdx] += o.total_amount;
    }
  }
  return [
    { day: "Wk 1", sales: Math.round(weeks[0]) },
    { day: "Wk 2", sales: Math.round(weeks[1]) },
    { day: "Wk 3", sales: Math.round(weeks[2]) },
    { day: "Wk 4", sales: Math.round(weeks[3]) },
  ];
}

export default function DashboardOverviewPage() {
  const { org, activeOutlet, orders, kots, tables, menuItems, updateOrderStatus } = useDineos();
  const [period, setPeriod] = useState<"This week" | "This month">("This week");
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [uiMode, setUiMode] = useState<"modern" | "classic">("modern");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("findine_ui_mode");
      if (saved === "classic" || saved === "modern") setUiMode(saved);
    } catch {
      // ignore
    }
    const onMode = (e: Event) => {
      const detail = (e as CustomEvent<"modern" | "classic">).detail;
      if (detail === "modern" || detail === "classic") setUiMode(detail);
    };
    window.addEventListener("findine-ui-mode", onMode);
    return () => window.removeEventListener("findine-ui-mode", onMode);
  }, []);

  const validOrders = orders.filter(
    (o) => o.status !== "cancelled" && o.status !== "refunded"
  );
  const totalRevenue = validOrders.reduce((s, o) => s + o.total_amount, 0);
  const aov = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
  const occupiedTables = tables.filter((t) => t.status === "occupied").length;
  const openKotsCount = kots.filter((k) => k.status !== "ready").length;

  // Channel mix
  const dineInCount = orders.filter((o) => o.order_type === "dine_in" && o.source !== "qr").length;
  const takeawayCount = orders.filter((o) => o.order_type === "takeaway").length;
  const qrCount = orders.filter((o) => o.source === "qr").length;
  const totalMix = Math.max(1, dineInCount + takeawayCount + qrCount);
  const dineInPct = Math.round((dineInCount / totalMix) * 100);
  const takeawayPct = Math.round((takeawayCount / totalMix) * 100);
  const qrPct = Math.max(0, 100 - dineInPct - takeawayPct);

  const chartData = buildRealChartData(validOrders, period);

  const periodTotal = chartData.reduce((s, d) => s + d.sales, 0);
  const maxChartSales = Math.max(0, ...chartData.map((d) => d.sales));
  const sparkSeries =
    maxChartSales > 0
      ? chartData.map((d) => Math.max(4, Math.round((d.sales / maxChartSales) * 60)))
      : [0, 0, 0, 0, 0, 0, 0];

  // Top performers
  const prodStats: Record<string, { name: string; category: string; sold: number; revenue: number }> = {};
  validOrders.forEach((o) => {
    o.items.forEach((it) => {
      if (!prodStats[it.name]) {
        prodStats[it.name] = {
          name: it.name,
          category:
            menuItems.find((m) => m.id === it.menu_item_id)?.kitchen_station || "Menu",
          sold: 0,
          revenue: 0,
        };
      }
      prodStats[it.name].sold += it.quantity;
      prodStats[it.name].revenue += it.total_price;
    });
  });
  const topProducts = Object.values(prodStats)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 4);
  const maxTopRevenue = Math.max(1, ...topProducts.map((p) => p.revenue));

  const cycleOrderStatus = (id: string, current: OrderStatus) => {
    const next: OrderStatus =
      current === "new"
        ? "preparing"
        : current === "preparing"
        ? "ready"
        : current === "ready"
        ? "completed"
        : "preparing";
    updateOrderStatus(id, next);
  };

  const avatarTones = ["peach", "lilac", "mint", "blue"];

  /* ============================================================================
     STORED CLASSIC (OLD) DASHBOARD UI
     ============================================================================ */
  if (uiMode === "classic") {
    return (
      <div>
        {/* Welcome Row */}
        <section className="welcome-row">
          <div>
            <h1>
              Good afternoon<span className="wave">✳</span>
            </h1>
          </div>
          <div className="welcome-actions">
            <Link href="/dashboard/tables" className="dineos-btn dineos-btn-secondary">
              <QrCode size={15} /> Table QRs
            </Link>
            <Link href="/dashboard/pos" className="dineos-btn dineos-btn-primary">
              <Calculator size={15} /> Open POS
            </Link>
            <Link href="/dashboard/kds" className="dineos-btn dineos-btn-secondary">
              <ChefHat size={15} /> Live KDS
            </Link>
          </div>
        </section>

        {/* Metric Grid */}
        <section className="metric-grid">
          <MetricCard
            label="Today's revenue"
            value={formatINR(totalRevenue)}
            change={totalRevenue > 0 ? "Live" : "0%"}
            note="incl. GST"
            icon={<Wallet size={18} />}
            tone="green"
            spark={sparkSeries}
          />
          <MetricCard
            label="Total orders"
            value={String(orders.length)}
            change={orders.length > 0 ? "Live" : "0%"}
            note="all channels"
            icon={<ShoppingBag size={18} />}
            tone="peach"
            spark={sparkSeries}
          />
          <MetricCard
            label="Average order value"
            value={formatINR(aov)}
            change={aov > 0 ? "Live" : "0%"}
            note="per ticket"
            icon={<TrendingUp size={18} />}
            tone="lavender"
            spark={sparkSeries}
          />
          <MetricCard
            label="Tables occupied"
            value={`${occupiedTables} / ${tables.length}`}
            change={`${Math.round((occupiedTables / Math.max(1, tables.length)) * 100)}%`}
            note={`${tables.length - occupiedTables} available`}
            icon={<Utensils size={18} />}
            tone="blue"
            spark={sparkSeries}
          />
        </section>

        {/* Insights Grid */}
        <section className="insights-grid">
          <div className="dineos-panel">
            <div className="panel-heading">
              <div>
                <h2>Sales overview</h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  className="select-button"
                  onClick={() =>
                    setPeriod(period === "This week" ? "This month" : "This week")
                  }
                >
                  {period} <ChevronDown size={14} />
                </button>
                <Link href="/dashboard/analytics" className="icon-button">
                  <Ellipsis size={18} />
                </Link>
              </div>
            </div>

            <div className="chart-summary">
              <strong>{formatINR(periodTotal)}</strong>
              <span className="trend-pill">
                <ArrowUpRight size={13} /> {periodTotal > 0 ? "Live" : "0%"}
              </span>
            </div>

            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={180} minWidth={0}>
                <AreaChart
                  data={chartData}
                  margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B6E8C" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#3B6E8C" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#edf0eb" vertical={false} strokeDasharray="3 5" />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#929b92", fontSize: 11 }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#929b92", fontSize: 11 }}
                    domain={[0, (dataMax: number) => (dataMax > 0 ? Math.ceil(dataMax * 1.2) : 1000)]}
                    tickFormatter={(v) =>
                      v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      border: "1px solid #e8ece6",
                      borderRadius: 12,
                      boxShadow: "0 8px 24px #243b2d12",
                      fontSize: 12,
                    }}
                    formatter={(value) => [
                      `₹${Number(value).toLocaleString("en-IN")}`,
                      "Sales",
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#3B6E8C"
                    strokeWidth={2.6}
                    fill="url(#salesFill)"
                    isAnimationActive={false}
                    dot={{ r: 3.5, fill: "#3B6E8C", stroke: "#FFFFFF", strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: "#3B6E8C", stroke: "#FFFFFF", strokeWidth: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-foot">
              <span>
                <i className="legend-dot" /> Revenue
              </span>
              <span>Daily sales performance</span>
            </div>
          </div>

          <div className="dineos-panel">
            <div className="panel-heading">
              <div>
                <h2>Where orders come from</h2>
              </div>
              <Link href="/dashboard/orders" className="icon-button">
                <Ellipsis size={18} />
              </Link>
            </div>

            <div className="donut-area">
              <div
                className="donut"
                style={{
                  background: `conic-gradient(#3E8E7E 0 ${dineInPct}%, #C27D38 ${dineInPct}% ${
                    dineInPct + takeawayPct
                  }%, #3B6E8C ${dineInPct + takeawayPct}% 100%)`,
                }}
              >
                <div className="donut-center">
                  <strong>{orders.length}</strong>
                  <span>Total orders</span>
                </div>
              </div>
            </div>

            <div className="channel-legend">
              <ChannelRow
                color="channel-green"
                label="Dine in"
                value={`${dineInPct}%`}
                count={`${dineInCount} orders`}
              />
              <ChannelRow
                color="channel-orange"
                label="Takeaway"
                value={`${takeawayPct}%`}
                count={`${takeawayCount} orders`}
              />
              <ChannelRow
                color="channel-blue"
                label="QR ordering"
                value={`${qrPct}%`}
                count={`${qrCount} orders`}
              />
            </div>
          </div>
        </section>

        {/* Lower Grid */}
        <section className="lower-grid">
          <div className="dineos-panel">
            <div className="panel-heading">
              <div>
                <h2>
                  Recent orders{" "}
                  <span className="live-badge">
                    <i /> LIVE
                  </span>
                </h2>
              </div>
              <button
                className="text-button"
                onClick={() => setShowAllOrders((p) => !p)}
              >
                {showAllOrders ? "Show recent" : "View all"} <ArrowUpRight size={14} />
              </button>
            </div>

            <div className="dineos-table-wrap">
              <table className="dineos-table">
                <thead>
                  <tr>
                    <th>ORDER</th>
                    <th>CUSTOMER</th>
                    <th>TYPE</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(showAllOrders ? orders : orders.slice(0, 4)).map((order, idx) => {
                    const guest = order.customer_name || "Walk-in Guest";
                    const initials = guest
                      .split(" ")
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <tr key={order.id}>
                        <td>
                          <b className="order-id">{order.order_number}</b>
                          <small>
                            <TimeAgo iso={order.created_at} />
                          </small>
                        </td>
                        <td>
                          <div className="customer-cell">
                            <span
                              className={`customer-avatar ${
                                avatarTones[idx % avatarTones.length]
                              }`}
                            >
                              {initials}
                            </span>
                            <b>{guest}</b>
                          </div>
                        </td>
                        <td>
                          {order.source === "qr"
                            ? `QR order · ${order.table_number || "T1"}`
                            : order.table_number
                            ? `Dine in · ${order.table_number}`
                            : order.order_type}
                        </td>
                        <td className="font-bold text-[#1E293B]">
                          {formatINR(order.total_amount)}
                        </td>
                        <td>
                          <span className={`status-pill status-${order.status}`}>
                            <i />
                            {order.status}
                          </span>
                        </td>
                        <td>
                          <button
                            className="row-more"
                            title="Advance order status"
                            onClick={() => cycleOrderStatus(order.id, order.status)}
                          >
                            <ChevronRight size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dineos-panel">
            <div className="panel-heading">
              <div>
                <h2>Top performers</h2>
              </div>
              <Link href="/dashboard/menu" className="icon-button">
                <Ellipsis size={18} />
              </Link>
            </div>

            <div className="product-list">
              {topProducts.slice(0, 3).map((product, index) => (
                <div className="product-row" key={product.name}>
                  <div className="product-emoji">
                    {index === 0 ? "☕" : index === 1 ? "🥑" : "🍰"}
                  </div>
                  <div className="product-info">
                    <b>{product.name}</b>
                    <span>
                      {product.category} · {product.sold} sold
                    </span>
                  </div>
                  <div className="product-revenue">
                    <b>{formatINR(product.revenue)}</b>
                    <span>Revenue</span>
                  </div>
                </div>
              ))}
            </div>

            <Link
              href="/dashboard/menu"
              className="text-button justify-center w-full pt-3"
            >
              Explore menu performance <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>
      </div>
    );
  }

  /* ============================================================================
     REDESIGNED MODERN COMMAND-CENTER DASHBOARD UI (NORDIC SLATE & MIST)
     ============================================================================ */
  return (
    <div className="space-y-5">
      {/* Executive Command Banner */}
      <section className="modern-command-bar">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#EAF2F6] border border-[#D4E3ED] text-[11px] font-bold text-[#3B6E8C]">
            <Activity className="w-3.5 h-3.5 text-[#3E8E7E]" />
            <span>
              {activeOutlet.name} · {org.tenant_code}
            </span>
            <span className="text-[#94A3B8]">•</span>
            <span className="text-[#3E8E7E]">{openKotsCount} active KOTs</span>
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]"
            style={{ fontFamily: "var(--font-manrope), Manrope, sans-serif" }}
          >
            {org.name} Command Center
          </h1>
          <p className="text-xs text-[#64748B]">
            Real-time POS billing, kitchen queue, table occupancy, and QR self-ordering in sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/dashboard/tables" className="dineos-btn dineos-btn-secondary">
            <QrCode size={15} className="text-[#3B6E8C]" /> Table QRs
          </Link>
          <Link href="/dashboard/kds" className="dineos-btn dineos-btn-secondary">
            <ChefHat size={15} className="text-[#C27D38]" /> Live KDS ({openKotsCount})
          </Link>
          <Link href="/dashboard/pos" className="dineos-btn dineos-btn-primary">
            <Calculator size={15} /> New POS Order
          </Link>
        </div>
      </section>

      {/* Modern 4-Card KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <ModernKpiCard
          title="Today's Revenue"
          value={formatINR(totalRevenue)}
          badge={totalRevenue > 0 ? "Live" : "₹0 today"}
          badgeTone="seafoam"
          subtitle="Inclusive of GST"
          icon={<Wallet className="w-4 h-4" />}
          accent="#3B6E8C"
        />
        <ModernKpiCard
          title="Total Orders"
          value={String(orders.length)}
          badge={`${qrCount} QR · ${dineInCount + takeawayCount} Counter`}
          badgeTone="steel"
          subtitle="Across all channels"
          icon={<ShoppingBag className="w-4 h-4" />}
          accent="#3E8E7E"
        />
        <ModernKpiCard
          title="Average Ticket"
          value={formatINR(aov)}
          badge={aov > 0 ? "Per order" : "No tickets yet"}
          badgeTone="amber"
          subtitle="Calculated on valid bills"
          icon={<TrendingUp className="w-4 h-4" />}
          accent="#C27D38"
        />
        <ModernKpiCard
          title="Tables Occupied"
          value={`${occupiedTables} / ${tables.length}`}
          badge={`${Math.round((occupiedTables / Math.max(1, tables.length)) * 100)}% full`}
          badgeTone="seafoam"
          subtitle={`${Math.max(0, tables.length - occupiedTables)} tables available`}
          icon={<Utensils className="w-4 h-4" />}
          accent="#1E293B"
        />
      </section>

      {/* Primary Insights Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Revenue Velocity Area Chart */}
        <div className="dineos-panel lg:col-span-8 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="panel-kicker">REVENUE STREAM</div>
              <div className="flex items-baseline gap-3 mt-1">
                <h2 className="text-2xl font-bold text-[#1E293B] tracking-tight">
                  {formatINR(periodTotal)}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F4F1] text-[#3E8E7E] text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" /> {periodTotal > 0 ? "Live" : "0%"}
                </span>
              </div>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-[#F2F5F7] border border-[#E2E8F0]">
              {(["This week", "This month"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition ${
                    period === p
                      ? "bg-white text-[#3B6E8C] shadow-xs"
                      : "text-[#64748B] hover:text-[#1E293B]"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[220px] w-full mt-4">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="modernSalesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B6E8C" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#3B6E8C" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E2E8F0" vertical={false} strokeDasharray="3 5" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  domain={[0, (dataMax: number) => (dataMax > 0 ? Math.ceil(dataMax * 1.2) : 1000)]}
                  tickFormatter={(v) =>
                    v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                  }
                />
                <Tooltip
                  contentStyle={{
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    backgroundColor: "#FFFFFF",
                    boxShadow: "0 10px 25px -5px rgba(30,41,59,0.1)",
                    fontSize: 12,
                    color: "#1E293B",
                  }}
                  formatter={(value) => [
                    `₹${Number(value).toLocaleString("en-IN")}`,
                    "Sales",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#3B6E8C"
                  strokeWidth={2.8}
                  fill="url(#modernSalesFill)"
                  isAnimationActive={false}
                  dot={{ r: 4, fill: "#3B6E8C", stroke: "#FFFFFF", strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: "#3B6E8C", stroke: "#FFFFFF", strokeWidth: 3 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Channel Distribution */}
        <div className="dineos-panel lg:col-span-4 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="panel-kicker">CHANNEL MIX</div>
              <h2 className="text-base font-bold text-[#1E293B]">Where orders come from</h2>
            </div>
            <Link href="/dashboard/orders" className="icon-button" title="View all orders">
              <Ellipsis size={18} />
            </Link>
          </div>

          <div className="donut-area py-2">
            <div
              className="donut"
              style={{
                background: `conic-gradient(#3E8E7E 0 ${dineInPct}%, #C27D38 ${dineInPct}% ${
                  dineInPct + takeawayPct
                }%, #3B6E8C ${dineInPct + takeawayPct}% 100%)`,
              }}
            >
              <div className="donut-center">
                <strong>{orders.length}</strong>
                <span>Orders</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
            <ModernChannelBar label="Dine-in POS" pct={dineInPct} count={dineInCount} color="#3E8E7E" />
            <ModernChannelBar label="Takeaway" pct={takeawayPct} count={takeawayCount} color="#C27D38" />
            <ModernChannelBar label="QR Ordering" pct={qrPct} count={qrCount} color="#3B6E8C" />
          </div>
        </div>
      </section>

      {/* Bottom Split: Live Operations Feed & Top Menu Items */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="dineos-panel lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-[#1E293B]">Live Orders Queue</h2>
              <span className="live-badge">
                <i /> LIVE SYNC
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAllOrders((p) => !p)}
              className="text-xs font-bold text-[#3B6E8C] hover:underline inline-flex items-center gap-1"
            >
              {showAllOrders ? "Show latest 5" : `View all (${orders.length})`}{" "}
              <ArrowUpRight size={13} />
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <ShoppingBag className="w-7 h-7 text-[#94A3B8] mx-auto" />
              <div className="text-xs font-bold text-[#1E293B]">No orders yet today</div>
              <div className="text-[11px] text-[#64748B]">
                Orders from POS, Waiter Counter, and Table QRs appear here live.
              </div>
            </div>
          ) : (
            <div className="dineos-table-wrap">
              <table className="dineos-table">
                <thead>
                  <tr>
                    <th>ORDER</th>
                    <th>GUEST</th>
                    <th>CHANNEL</th>
                    <th>TOTAL</th>
                    <th>STATUS</th>
                    <th className="text-right">NEXT STEP</th>
                  </tr>
                </thead>
                <tbody>
                  {(showAllOrders ? orders : orders.slice(0, 5)).map((order, idx) => {
                    const guest = order.customer_name || "Walk-in Guest";
                    const initials = guest
                      .split(" ")
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <tr key={order.id}>
                        <td>
                          <b className="order-id text-[#1E293B]">{order.order_number}</b>
                          <small>
                            <TimeAgo iso={order.created_at} />
                          </small>
                        </td>
                        <td>
                          <div className="customer-cell">
                            <span
                              className={`customer-avatar ${
                                avatarTones[idx % avatarTones.length]
                              }`}
                            >
                              {initials}
                            </span>
                            <b className="text-[#1E293B]">{guest}</b>
                          </div>
                        </td>
                        <td className="text-[#475569]">
                          {order.source === "qr"
                            ? `QR · ${order.table_number || "Table"}`
                            : order.table_number
                            ? `Table ${order.table_number}`
                            : order.order_type}
                        </td>
                        <td className="font-bold text-[#1E293B]">
                          {formatINR(order.total_amount)}
                        </td>
                        <td>
                          <span className={`status-pill status-${order.status}`}>
                            <i />
                            {order.status}
                          </span>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => cycleOrderStatus(order.id, order.status)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F2F5F7] hover:bg-[#EAF2F6] text-[10px] font-bold text-[#3B6E8C] transition"
                          >
                            Advance <ChevronRight size={12} />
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

        <div className="dineos-panel lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div>
                <div className="panel-kicker">MENU LEADERBOARD</div>
                <h2 className="text-base font-bold text-[#1E293B]">Top Performers</h2>
              </div>
              <Link href="/dashboard/analytics" className="text-xs font-bold text-[#3B6E8C] hover:underline">
                Analytics →
              </Link>
            </div>

            {topProducts.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">
                Sell your first item to track top-performing dishes.
              </div>
            ) : (
              <div className="space-y-3.5 mt-4">
                {topProducts.map((product, idx) => {
                  const pct = Math.max(10, Math.round((product.revenue / maxTopRevenue) * 100));
                  return (
                    <div key={product.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="min-w-0">
                          <span className="font-bold text-[#1E293B] truncate block">
                            {idx + 1}. {product.name}
                          </span>
                          <span className="text-[10px] text-[#64748B]">
                            {product.category} · {product.sold} sold
                          </span>
                        </div>
                        <span className="font-bold text-[#3B6E8C] shrink-0">
                          {formatINR(product.revenue)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#F2F5F7] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3B6E8C]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/dashboard/menu"
            className="mt-4 w-full py-2.5 rounded-xl bg-[#F2F5F7] hover:bg-[#EAF2F6] text-xs font-bold text-[#3B6E8C] flex items-center justify-center gap-1.5 transition"
          >
            Manage Menu &amp; Recipes <ArrowUpRight size={14} />
          </Link>
        </div>
      </section>
    </div>
  );
}

function ModernKpiCard({
  title,
  value,
  badge,
  badgeTone,
  subtitle,
  icon,
  accent,
}: {
  title: string;
  value: string;
  badge: string;
  badgeTone: "seafoam" | "steel" | "amber";
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
}) {
  const pillStyle =
    badgeTone === "seafoam"
      ? "bg-[#E6F4F1] text-[#3E8E7E]"
      : badgeTone === "amber"
      ? "bg-[#FDF3E7] text-[#C27D38]"
      : "bg-[#EAF2F6] text-[#3B6E8C]";

  return (
    <div className="metric-card relative overflow-hidden">
      <div
        className="absolute top-0 inset-x-0 h-[3px]"
        style={{ backgroundColor: accent }}
      />
      <div className="flex items-center justify-between pt-1">
        <span className="text-xs font-semibold text-[#64748B]">{title}</span>
        <div className="w-8 h-8 rounded-xl bg-[#F2F5F7] text-[#3B6E8C] flex items-center justify-center">
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-[#1E293B] tracking-tight my-2.5">
        {value}
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className={`px-2 py-0.5 rounded-md font-bold ${pillStyle}`}>
          {badge}
        </span>
        <span className="text-[#64748B] truncate">{subtitle}</span>
      </div>
    </div>
  );
}

function ModernChannelBar({
  label,
  pct,
  count,
  color,
}: {
  label: string;
  pct: number;
  count: number;
  color: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[#1E293B] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
          {label}
        </span>
        <span className="text-[11px] text-[#64748B]">
          {count} · <strong className="text-[#1E293B]">{pct}%</strong>
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-[#F2F5F7] overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  change,
  note,
  icon,
  tone,
  spark,
}: {
  label: string;
  value: string;
  change: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
  spark: number[];
}) {
  const points = spark.map((n, i) => `${i * 10},${42 - n * 0.52}`).join(" ");
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <div className={`metric-icon ${tone}`}>{icon}</div>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-bottom">
        <span className="metric-change">
          <ArrowUpRight size={13} />
          {change}
        </span>
        <span className="metric-note">{note}</span>
        <svg className="sparkline" viewBox="0 0 90 44" preserveAspectRatio="none">
          <polyline
            points={points}
            fill="none"
            stroke="#3B6E8C"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

function ChannelRow({
  color,
  label,
  value,
  count,
}: {
  color: string;
  label: string;
  value: string;
  count: string;
}) {
  return (
    <div className="channel-row">
      <span className={`channel-dot ${color}`} />
      <b>{label}</b>
      <span className="channel-count">{count}</span>
      <strong>{value}</strong>
    </div>
  );
}

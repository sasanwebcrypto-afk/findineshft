"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calculator,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  QrCode,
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
    const dayOfWeek = (now.getDay() + 6) % 7;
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
  const {
    activeOutlet,
    branchOrders: orders,
    branchTables: tables,
    branchMenuItems: menuItems,
    updateOrderStatus,
  } = useDineos();
  const [period, setPeriod] = useState<"This week" | "This month">("This week");
  const [showAllOrders, setShowAllOrders] = useState(false);

  const validOrders = orders.filter(
    (o) => o.status !== "cancelled" && o.status !== "refunded"
  );
  const totalRevenue = validOrders.reduce((s, o) => s + o.total_amount, 0);
  const aov = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
  const occupiedTables = tables.filter((t) => t.status === "occupied").length;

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

  return (
    <div>
      {/* Direct Functional Header */}
      <section className="welcome-row">
        <div>
          <h1>Workspace Overview</h1>
          <p className="text-xs text-[#6E7A73] mt-0.5">
            {activeOutlet.name} ({activeOutlet.city})
          </p>
        </div>
        <div className="welcome-actions">
          <Link href="/dashboard/tables" className="dineos-btn dineos-btn-secondary">
            <QrCode size={15} /> Table QRs
          </Link>
          <Link href="/dashboard/kds" className="dineos-btn dineos-btn-secondary">
            <ChefHat size={15} /> Live KDS
          </Link>
          <Link href="/dashboard/pos" className="dineos-btn dineos-btn-primary">
            <Calculator size={15} /> Open POS
          </Link>
        </div>
      </section>

      {/* Content-First: Live Orders & Top Performers */}
      <section className="lower-grid mb-4">
        <div className="dineos-panel">
          <div className="panel-heading">
            <div>
              <h2>
                Recent orders
                <span className="live-badge">LIVE</span>
              </h2>
            </div>
            <button
              type="button"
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
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-xs text-[#6E7A73]">
                      No orders yet. New POS and QR orders appear here live.
                    </td>
                  </tr>
                ) : (
                  (showAllOrders ? orders : orders.slice(0, 6)).map((order, idx) => {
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
                          <b className="order-id font-mono tabular-nums text-[#176B50]">{order.order_number}</b>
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
                            ? `QR Table ${order.table_number || "T1"}`
                            : order.table_number
                            ? `Dine in ${order.table_number}`
                            : order.order_type}
                        </td>
                        <td className="font-bold font-mono tabular-nums text-[#17211D]">
                          {formatINR(order.total_amount)}
                        </td>
                        <td>
                          <span className={`status-pill status-${order.status}`}>
                            {order.status}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="row-more"
                            title="Advance order status"
                            onClick={() => cycleOrderStatus(order.id, order.status)}
                          >
                            <ChevronRight size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="dineos-panel">
          <div className="panel-heading">
            <div>
              <h2>Top dishes</h2>
            </div>
            <Link href="/dashboard/menu" className="icon-button" aria-label="Menu">
              <Ellipsis size={18} />
            </Link>
          </div>

          <div className="product-list">
            {topProducts.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#6E7A73]">
                No dish sales recorded yet.
              </div>
            ) : (
              topProducts.map((product) => (
                <div className="product-row" key={product.name}>
                  <div className="product-info">
                    <b>{product.name}</b>
                    <span>
                      {product.category} ({product.sold} sold)
                    </span>
                  </div>
                  <div className="product-revenue">
                    <b className="font-mono tabular-nums">{formatINR(product.revenue)}</b>
                    <span>Revenue</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <Link
            href="/dashboard/menu"
            className="text-button justify-center w-full pt-3"
          >
            Explore menu performance <ArrowUpRight size={14} />
          </Link>
        </div>
      </section>

      {/* Sales Overview & Proportional Channel Breakdown */}
      <section className="insights-grid">
        <div className="dineos-panel">
          <div className="panel-heading">
            <div>
              <h2>Sales overview</h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="select-button"
                onClick={() =>
                  setPeriod(period === "This week" ? "This month" : "This week")
                }
              >
                {period} <ChevronDown size={14} />
              </button>
              <Link href="/dashboard/analytics" className="icon-button" aria-label="Analytics">
                <Ellipsis size={18} />
              </Link>
            </div>
          </div>

          <div className="chart-summary">
            <strong className="font-mono tabular-nums">{formatINR(periodTotal)}</strong>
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
                <CartesianGrid stroke="#edf0eb" vertical={false} strokeDasharray="3 5" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6E7A73", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6E7A73", fontSize: 11 }}
                  domain={[0, (dataMax: number) => (dataMax > 0 ? Math.ceil(dataMax * 1.2) : 1000)]}
                  tickFormatter={(v) =>
                    v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                  }
                />
                <Tooltip
                  contentStyle={{
                    border: "1px solid #e5e9e6",
                    borderRadius: 8,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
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
                  stroke="#176B50"
                  strokeWidth={2.2}
                  fill="#176B50"
                  fillOpacity={0.08}
                  isAnimationActive={false}
                  dot={{ r: 3, fill: "#176B50", stroke: "#fff", strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: "#176B50", stroke: "#fff", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="dineos-panel flex flex-col justify-between">
          <div className="panel-heading">
            <div>
              <h2>Order channels</h2>
            </div>
            <Link href="/dashboard/orders" className="icon-button" aria-label="Orders">
              <Ellipsis size={18} />
            </Link>
          </div>

          <div className="space-y-4 my-auto py-3">
            {[
              { label: "Dine in", count: dineInCount, pct: dineInPct, color: "#176B50" },
              { label: "QR ordering", count: qrCount, pct: qrPct, color: "#3B6E8C" },
              { label: "Takeaway", count: takeawayCount, pct: takeawayPct, color: "#C49A5A" },
            ].map((ch) => (
              <div key={ch.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#17211D]">{ch.label}</span>
                  <span className="font-mono tabular-nums text-[#6E7A73]">
                    {ch.count} orders ({ch.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded bg-[#F1F4F2] overflow-hidden">
                  <div
                    className="h-full rounded transition-all duration-150"
                    style={{ width: `${ch.pct}%`, backgroundColor: ch.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E5E9E6] flex items-center justify-between text-xs">
            <span className="text-[#6E7A73]">Total orders</span>
            <strong className="font-mono tabular-nums text-[#17211D]">{orders.length}</strong>
          </div>
        </div>
      </section>

      {/* Compact Operational Summary Strip */}
      <section className="metric-grid">
        <div className="metric-card">
          <div className="text-xs font-semibold text-[#6E7A73]">Revenue (incl. GST)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#17211D] mt-1">
            {formatINR(totalRevenue)}
          </div>
        </div>
        <div className="metric-card">
          <div className="text-xs font-semibold text-[#6E7A73]">Total orders</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#17211D] mt-1">
            {orders.length}
          </div>
        </div>
        <div className="metric-card">
          <div className="text-xs font-semibold text-[#6E7A73]">Average ticket</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#17211D] mt-1">
            {formatINR(aov)}
          </div>
        </div>
        <div className="metric-card">
          <div className="text-xs font-semibold text-[#6E7A73]">Tables occupied</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#17211D] mt-1">
            {occupiedTables} / {tables.length}
          </div>
        </div>
      </section>
    </div>
  );
}

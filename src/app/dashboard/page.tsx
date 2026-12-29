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
  ShoppingBag,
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
    .slice(0, 3);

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
      {/* Welcome Row */}
      <section className="welcome-row">
        <div>
          <h1>
            Good afternoon<span className="wave">✳</span>
          </h1>
          <p className="text-xs text-[#6f7b72] mt-0.5">
            {activeOutlet.name} · {activeOutlet.city}
          </p>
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
                    <stop offset="0%" stopColor="#2c8063" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2c8063" stopOpacity={0.01} />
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
                  stroke="#287758"
                  strokeWidth={2.6}
                  fill="url(#salesFill)"
                  isAnimationActive={false}
                  dot={{ r: 3.5, fill: "#287758", stroke: "#fff", strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: "#287758", stroke: "#fff", strokeWidth: 3 }}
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
                background: `conic-gradient(#2c7957 0 ${dineInPct}%, #e9a36f ${dineInPct}% ${
                  dineInPct + takeawayPct
                }%, #8ba9c1 ${dineInPct + takeawayPct}% 100%)`,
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
                      <td className="font-bold text-[#435247]">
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
            {topProducts.map((product, index) => (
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
            stroke="#5b9a7b"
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

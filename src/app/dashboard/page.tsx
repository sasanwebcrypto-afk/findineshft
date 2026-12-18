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

const WEEKLY_DATA = [
  { day: "Mon", sales: 18500 },
  { day: "Tue", sales: 22400 },
  { day: "Wed", sales: 19800 },
  { day: "Thu", sales: 27600 },
  { day: "Fri", sales: 24300 },
  { day: "Sat", sales: 34800 },
  { day: "Sun", sales: 31200 },
];

export default function DashboardOverviewPage() {
  const { org, orders, tables, menuItems, updateOrderStatus } = useDineos();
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

  const chartData =
    period === "This week"
      ? WEEKLY_DATA.map((d, i) =>
          i === WEEKLY_DATA.length - 1
            ? { ...d, sales: Math.max(d.sales, Math.round(totalRevenue)) }
            : d
        )
      : [
          { day: "Wk 1", sales: 142000 },
          { day: "Wk 2", sales: 168000 },
          { day: "Wk 3", sales: 154000 },
          { day: "Wk 4", sales: 178800 },
        ];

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
          change="+12.8%"
          note="incl. GST"
          icon={<Wallet size={18} />}
          tone="green"
          spark={[18, 25, 20, 34, 29, 44, 38, 52, 46, 62]}
        />
        <MetricCard
          label="Total orders"
          value={String(orders.length)}
          change="+8.2%"
          note="all channels"
          icon={<ShoppingBag size={18} />}
          tone="peach"
          spark={[22, 18, 30, 26, 37, 33, 48, 42, 55, 62]}
        />
        <MetricCard
          label="Average order value"
          value={formatINR(aov)}
          change="+4.6%"
          note="per ticket"
          icon={<TrendingUp size={18} />}
          tone="lavender"
          spark={[28, 35, 31, 38, 34, 46, 41, 51, 48, 59]}
        />
        <MetricCard
          label="Tables occupied"
          value={`${occupiedTables} / ${tables.length}`}
          change={`${Math.round((occupiedTables / Math.max(1, tables.length)) * 100)}%`}
          note={`${tables.length - occupiedTables} available`}
          icon={<Utensils size={18} />}
          tone="blue"
          spark={[20, 28, 24, 38, 33, 46, 41, 53, 49, 58]}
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
              <ArrowUpRight size={13} /> 14.6%
            </span>
          </div>

          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2c8063" stopOpacity={0.19} />
                    <stop offset="95%" stopColor="#2c8063" stopOpacity={0.005} />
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
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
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

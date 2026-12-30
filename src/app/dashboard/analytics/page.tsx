"use client";

import React from "react";
import { Download, Printer } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";

export default function AnalyticsPage() {
  const {
    branchOrders: orders,
    branchIngredients: ingredients,
    branchMenuItems: menuItems,
  } = useDineos();

  const validOrders = orders.filter(
    (o) => o.status !== "cancelled" && o.status !== "refunded"
  );
  const grossSales = validOrders.reduce((s, o) => s + o.total_amount, 0);
  const totalGst = validOrders.reduce(
    (s, o) => s + o.cgst_amount + o.sgst_amount + o.igst_amount,
    0
  );
  const inventoryValue = ingredients.reduce(
    (s, i) => s + i.current_stock * i.cost_per_unit,
    0
  );

  const categorySales = menuItems.map((m) => {
    const rev = validOrders.reduce(
      (sum, o) =>
        sum +
        o.items
          .filter((it) => it.menu_item_id === m.id)
          .reduce((s2, it) => s2 + (Number(it.total_price) || it.quantity * m.price), 0),
      0
    );
    return { name: m.name.slice(0, 14), revenue: Number(rev.toFixed(2)) };
  });

  const csvCell = (val: unknown) => {
    const raw = String(val ?? "");
    const safe = /^\s*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const exportCsv = () => {
    const headers = [
      "Order Number",
      "Source",
      "Type",
      "Status",
      "Subtotal",
      "CGST",
      "SGST",
      "Total",
      "Payment Status",
      "Created At",
    ];
    const rows = orders.map((o) => [
      o.order_number,
      o.source,
      o.order_type,
      o.status,
      o.subtotal,
      o.cgst_amount,
      o.sgst_amount,
      o.total_amount,
      o.payment_status,
      o.created_at,
    ]);
    const csv = [
      headers.map(csvCell).join(","),
      ...rows.map((r) => r.map(csvCell).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `findine-sales-gst-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">Sales, GST & Inventory Analytics</h1>
          <p className="text-xs text-[#6f7b72]">
            Real-time financial, tax, and stock valuation reports.
          </p>
        </div>
        <div className="flex gap-2 no-print">
          <button onClick={exportCsv} className="dineos-btn dineos-btn-primary">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="dineos-btn dineos-btn-secondary"
          >
            <Printer className="w-3.5 h-3.5" /> Print PDF Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">GROSS SALES</div>
          <div className="metric-value text-[#1f694c]">{formatINR(grossSales)}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">GST COLLECTED</div>
          <div className="metric-value">{formatINR(totalGst)}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">INVENTORY VALUE</div>
          <div className="metric-value text-[#b77a42]">{formatINR(inventoryValue)}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">TOTAL ORDERS</div>
          <div className="metric-value">{validOrders.length}</div>
        </div>
      </div>

      <div className="dineos-panel">
        <h2 className="text-sm font-bold text-[#24342a] mb-4">Revenue by Product</h2>
        <div className="h-64">
          {categorySales.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#8a948c]">
              No menu items or product revenue recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={256} minWidth={0}>
              <BarChart data={categorySales}>
                <CartesianGrid stroke="#edf0eb" vertical={false} strokeDasharray="3 5" />
                <XAxis dataKey="name" stroke="#929b92" fontSize={11} />
                <YAxis stroke="#929b92" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    border: "1px solid #e8ece6",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="revenue"
                  fill="#246c4f"
                  radius={[6, 6, 0, 0]}
                  barSize={48}
                  maxBarSize={64}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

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
    branchTableBills: tableBills,
    branchIngredients: ingredients,
    branchMenuItems: menuItems,
    branchLedger: ledger,
    recipes,
  } = useDineos();

  const nonHeldOrders = orders.filter((o) => !o.is_held);
  const validOrders = nonHeldOrders.filter(
    (o) => o.status !== "cancelled" && o.status !== "refunded"
  );
  const cancelledOrders = nonHeldOrders.filter(
    (o) => o.status === "cancelled" || o.status === "refunded"
  );

  const grossSales = validOrders.reduce((s, o) => s + o.total_amount, 0);
  const totalDiscounts = validOrders.reduce((s, o) => s + Number(o.discount_amount || 0), 0);
  const cancelledValue = cancelledOrders.reduce((s, o) => s + o.total_amount, 0);
  const totalGst = validOrders.reduce(
    (s, o) => s + o.cgst_amount + o.sgst_amount + o.igst_amount,
    0
  );
  const inventoryValue = ingredients.reduce(
    (s, i) => s + i.current_stock * i.cost_per_unit,
    0
  );

  // Consolidate collections strictly from TableBills + unlinked paid orders
  const billPaymentRecords = tableBills.flatMap((b) => b.payments || []);
  const billedOrderIds = new Set(tableBills.flatMap((b) => b.order_ids || []));
  const unlinkedPaidOrders = validOrders.filter(
    (o) => !billedOrderIds.has(o.id) && !o.bill_id && o.payment_status === "paid"
  );
  const unlinkedUnpaidOrders = validOrders.filter(
    (o) => !billedOrderIds.has(o.id) && !o.bill_id && o.payment_status !== "paid"
  );

  let cashCollected = 0;
  let upiCollected = 0;
  let cardCollected = 0;
  let otherCollected = 0;
  for (const p of billPaymentRecords) {
    if (p.method === "cash") cashCollected += p.amount;
    else if (p.method === "upi") upiCollected += p.amount;
    else if (p.method === "card") cardCollected += p.amount;
    else otherCollected += p.amount;
  }
  for (const o of unlinkedPaidOrders) {
    if (o.payment_method === "cash") cashCollected += o.total_amount;
    else if (o.payment_method === "upi") upiCollected += o.total_amount;
    else if (o.payment_method === "card") cardCollected += o.total_amount;
    else otherCollected += o.total_amount;
  }

  const totalCollected = cashCollected + upiCollected + cardCollected + otherCollected;
  const outstandingBalance =
    tableBills
      .filter((b) => b.status !== "cancelled")
      .reduce((s, b) => s + Number(b.remaining_balance || 0), 0) +
    unlinkedUnpaidOrders.reduce((s, o) => s + o.total_amount, 0);

  const consolidatedBillsCount = tableBills.length + unlinkedPaidOrders.length + unlinkedUnpaidOrders.length;
  const avgBillValue = consolidatedBillsCount > 0 ? grossSales / consolidatedBillsCount : 0;

  // Compute Recipe COGS & Gross Profit
  const productPerf = menuItems.map((m) => {
    let units = 0;
    let rev = 0;
    for (const o of validOrders) {
      for (const it of o.items) {
        if (it.menu_item_id === m.id) {
          units += it.quantity;
          rev += Number(it.total_price) || it.quantity * m.price;
        }
      }
    }
    const unitCost = recipes
      .filter((r) => r.menu_item_id === m.id)
      .reduce((c, r) => {
        const ing = ingredients.find((i) => i.id === r.ingredient_id);
        return c + (ing ? ing.cost_per_unit * r.quantity_required : 0);
      }, 0);
    const cogs = unitCost * units;
    return {
      name: m.name.slice(0, 14),
      fullName: m.name,
      units,
      cogs,
      revenue: Number(rev.toFixed(2)),
      margin: Number((rev - cogs).toFixed(2)),
    };
  });
  const totalCogs = productPerf.reduce((s, p) => s + p.cogs, 0);

  const bestSellers = [...productPerf].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const worstSellers = [...productPerf].sort((a, b) => a.units - b.units).slice(0, 5);
  const completedWithTiming = validOrders.filter((o) => o.completed_at && o.created_at);
  const avgPrepMins =
    completedWithTiming.length > 0
      ? completedWithTiming.reduce((s, o) => {
          const diff =
            new Date(o.completed_at!).getTime() - new Date(o.created_at).getTime();
          return s + Math.max(0, diff / 60000);
        }, 0) / completedWithTiming.length
      : 0;
  const platformCharges = ledger.filter(
    (l) => l.status === "charged" || l.status === "settled"
  ).length;

  const categorySales = productPerf.map((p) => ({
    name: p.name,
    revenue: p.revenue,
  }));

  const csvCell = (val: unknown) => {
    const raw = String(val ?? "");
    const safe = /^\s*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const exportCsv = () => {
    const headers = [
      "Order Number",
      "Bill Number",
      "Round",
      "Source",
      "Type",
      "Status",
      "Subtotal",
      "Discount",
      "CGST",
      "SGST",
      "Total",
      "Payment Status",
      "Created At",
    ];
    const rows = orders.map((o) => [
      o.order_number,
      o.bill_number || "-",
      o.submission_number || 1,
      o.source,
      o.order_type,
      o.status,
      o.subtotal,
      o.discount_amount,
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
          <h1 className="text-lg font-bold text-[#24342a]">Sales, GST &amp; Inventory Analytics</h1>
          <p className="text-xs text-[#6f7b72]">
            Traceable consolidated bills, collections, recipe COGS, GST, and stock valuation.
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

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">GROSS SALES ({validOrders.length} SUBMISSIONS)</div>
          <div className="metric-value text-[#1f694c]">{formatINR(grossSales)}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">COLLECTED VS OUTSTANDING</div>
          <div className="metric-value text-[#246c4f]">{formatINR(totalCollected)}</div>
          <div className="text-[11px] text-[#b77a42] mt-0.5">
            Due: {formatINR(outstandingBalance)}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">CONSOLIDATED BILLS &amp; AVG BILL</div>
          <div className="metric-value">{consolidatedBillsCount}</div>
          <div className="text-[11px] text-[#6f7b72] mt-0.5">
            Avg bill: {formatINR(avgBillValue)}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">GST COLLECTED &amp; DISCOUNTS</div>
          <div className="metric-value">{formatINR(totalGst)}</div>
          <div className="text-[11px] text-[#6f7b72] mt-0.5">
            Discounts: {formatINR(totalDiscounts)}
          </div>
        </div>
      </div>

      {/* Operations & Profitability Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">EST. GROSS PROFIT (EX COGS)</div>
          <div className="metric-value text-[#1f694c]">
            {formatINR(Math.max(0, grossSales - totalGst - totalCogs))}
          </div>
          <div className="text-[11px] text-[#6f7b72] mt-0.5">
            Recipe Cost: {formatINR(totalCogs)}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">INVENTORY VALUATION</div>
          <div className="metric-value text-[#b77a42]">{formatINR(inventoryValue)}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">CANCELLATIONS &amp; AVG PREP</div>
          <div className="metric-value">{cancelledOrders.length} cancelled</div>
          <div className="text-[11px] text-[#6f7b72] mt-0.5">
            Value: {formatINR(cancelledValue)} · Avg prep:{" "}
            {avgPrepMins > 0 ? `${avgPrepMins.toFixed(1)}m` : "N/A"}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">FINDINE ₹1/ORDER CHARGES</div>
          <div className="metric-value">{formatINR(platformCharges)}</div>
          <div className="text-[11px] text-[#6f7b72] mt-0.5">
            UPI {formatINR(upiCollected)} · Cash {formatINR(cashCollected)} · Card {formatINR(cardCollected)}
          </div>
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

      {/* Best & Worst Performing Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="dineos-panel space-y-2.5">
          <div className="panel-kicker">TOP PERFORMING PRODUCTS</div>
          {bestSellers.map((p) => (
            <div key={p.fullName} className="flex items-center justify-between text-xs py-1.5 border-b border-[#f0f2ee]">
              <span className="font-semibold text-[#24342a]">
                {p.fullName} ({p.units} sold)
              </span>
              <span className="font-bold text-[#1f694c] tabular-nums">{formatINR(p.revenue)}</span>
            </div>
          ))}
        </div>
        <div className="dineos-panel space-y-2.5">
          <div className="panel-kicker">SLOW-MOVING ITEMS</div>
          {worstSellers.map((p) => (
            <div key={p.fullName} className="flex items-center justify-between text-xs py-1.5 border-b border-[#f0f2ee]">
              <span className="font-semibold text-[#24342a]">
                {p.fullName} ({p.units} sold)
              </span>
              <span className="font-bold text-[#6f7b72] tabular-nums">{formatINR(p.revenue)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

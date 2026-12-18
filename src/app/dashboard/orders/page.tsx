"use client";

import React, { useState } from "react";
import {
  Search,
  Printer,
  CheckCircle2,
  XCircle,
  QrCode,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { TimeAgo } from "@/components/TimeAgo";
import type { Order, OrderStatus } from "@/types/dineos";

const TABS: { key: string; label: string }[] = [
  { key: "active", label: "All Active" },
  { key: "new", label: "Pending Confirmation" },
  { key: "preparing", label: "In Kitchen" },
  { key: "ready", label: "Ready to Serve" },
  { key: "completed", label: "Completed & Paid" },
  { key: "cancelled", label: "Cancelled" },
];

export default function OrdersPage() {
  const { orders, activeOutlet, updateOrderStatus, markOrderPaid } = useDineos();
  const [tab, setTab] = useState("active");
  const [search, setSearch] = useState("");
  const [upiOrder, setUpiOrder] = useState<Order | null>(null);

  const filtered = orders.filter((o) => {
    if (
      search &&
      !o.order_number.toLowerCase().includes(search.toLowerCase()) &&
      !(o.customer_name || "").toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    if (tab === "active") return !["completed", "cancelled", "refunded"].includes(o.status);
    if (tab === "preparing") return ["accepted", "preparing"].includes(o.status);
    return o.status === tab;
  });

  const activeOrders = orders.filter((o) => !["completed", "cancelled", "refunded"].includes(o.status));
  const pendingConf = orders.filter((o) => o.status === "new");
  const totalValue = activeOrders.reduce((s, o) => s + o.total_amount, 0);

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">ACTIVE ORDERS</div>
          <div className="metric-value">{activeOrders.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">PENDING CONFIRMATION</div>
          <div className="metric-value text-[#b77a42]">{pendingConf.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">ACTIVE PIPELINE VALUE</div>
          <div className="metric-value text-[#1f694c]">{formatINR(totalValue)}</div>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === t.key
                  ? "bg-[#246c4f] text-white"
                  : "bg-white border border-[#e9ede7] text-[#59665c] hover:bg-[#f7f9f6]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-[#8a948c] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or guest..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-[#e9ede7] text-xs text-[#202a24]"
          />
        </div>
      </div>

      {/* Order Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="dineos-panel p-10 text-center text-xs text-[#8a948c]">
            No orders in this status.
          </div>
        ) : (
          filtered.map((order) => (
            <div key={order.id} className="dineos-panel space-y-3">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-bold text-[#24342a]">{order.order_number}</span>
                  <span className="text-xs text-[#6f7b72]">
                    • {order.table_number ? `Table ${order.table_number}` : order.order_type.toUpperCase()}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#f5f6f2] border border-[#e9ede7] text-[10px] font-bold uppercase text-[#59665c]">
                    {order.source}
                  </span>
                  <span className="text-xs text-[#8a948c]">
                    <TimeAgo iso={order.created_at} />
                  </span>
                </div>
                <span className={`status-pill status-${order.status}`}>
                  <i />
                  {order.status}
                </span>
              </div>

              {/* Action Banner for New Orders */}
              {order.status === "new" && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#fff4e9] border border-[#f3dfc9]">
                  <span className="text-xs font-semibold text-[#b77a42]">
                    New order awaiting confirmation
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateOrderStatus(order.id, "preparing")}
                      className="px-3 py-1.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
                    >
                      Confirm Order
                    </button>
                    <button
                      onClick={() => updateOrderStatus(order.id, "cancelled")}
                      className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Items */}
              <div className="divide-y divide-[#f0f2ee]">
                {order.items.map((it) => (
                  <div key={it.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-[#24342a]">
                        {it.quantity}× {it.name}
                      </span>
                      {it.variant_name && (
                        <span className="text-[#8a948c] ml-2">({it.variant_name})</span>
                      )}
                    </div>
                    <span className="font-bold text-[#435247] tabular-nums">
                      {formatINR(it.total_price)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#edf0eb]">
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-[#6f7b72]">
                    Subtotal: <strong className="text-[#202a24]">{formatINR(order.subtotal)}</strong>
                  </span>
                  <span className="text-[#6f7b72]">
                    Total Payable:{" "}
                    <strong className="text-[#1f694c] text-sm">{formatINR(order.total_amount)}</strong>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      order.payment_status === "paid"
                        ? "bg-[#edf6ef] text-[#2c7957]"
                        : "bg-[#fff4e9] text-[#b77a42]"
                    }`}
                  >
                    {order.payment_status === "paid" ? "✓ PAID" : "PAYMENT PENDING"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {order.payment_status !== "paid" && order.status !== "cancelled" && (
                    <button
                      onClick={() => setUpiOrder(order)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Collect Payment
                    </button>
                  )}
                  {order.status !== "completed" && order.status !== "cancelled" && (
                    <button
                      onClick={() => updateOrderStatus(order.id, "completed" as OrderStatus)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#eaf3ec] border border-[#dce9df] text-[#1f694c] text-xs font-bold hover:bg-[#dcecdf]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete Order
                    </button>
                  )}
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#e5eae3] text-xs text-[#59665c]"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                  {order.status !== "cancelled" && order.status !== "completed" && (
                    <button
                      onClick={() => updateOrderStatus(order.id, "cancelled")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-xs text-red-600 hover:bg-red-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Collect Payment UPI Modal */}
      {upiOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#e9ede7] p-6 text-center space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6f7b72]">
                Collect Payment • {upiOrder.order_number}
              </span>
              <button onClick={() => setUpiOrder(null)} className="text-[#8a948c]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#f8f9f5] border border-[#e9ede7] p-4 rounded-xl inline-block">
              <QRCodeSVG
                value={`upi://pay?pa=${activeOutlet.upi_id || "dineos@okicici"}&pn=${encodeURIComponent(
                  activeOutlet.name
                )}&am=${upiOrder.total_amount}&cu=INR&tn=${upiOrder.order_number}`}
                size={170}
              />
            </div>
            <div className="text-2xl font-bold text-[#1f694c]">
              {formatINR(upiOrder.total_amount)}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  markOrderPaid(upiOrder.id, "cash");
                  setUpiOrder(null);
                }}
                className="py-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] text-xs font-bold text-[#202a24]"
              >
                Mark Cash Paid
              </button>
              <button
                onClick={() => {
                  markOrderPaid(upiOrder.id, "upi");
                  setUpiOrder(null);
                }}
                className="py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold"
              >
                ✓ Mark UPI Paid
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

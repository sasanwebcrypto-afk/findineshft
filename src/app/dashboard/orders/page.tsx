"use client";

import React, { useState } from "react";
import {
  Search,
  Printer,
  Download,
  FileText,
  CheckCircle2,
  XCircle,
  QrCode,
  X,
  Receipt,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { TimeAgo } from "@/components/TimeAgo";
import {
  getInvoiceNumber,
  printOrderInvoice,
  downloadOrderInvoice,
} from "@/lib/invoice";
import type { Order, OrderStatus } from "@/types/dineos";

const TABS: { key: string; label: string }[] = [
  { key: "all", label: "All Orders" },
  { key: "active", label: "Active" },
  { key: "new", label: "Pending Confirmation" },
  { key: "preparing", label: "In Kitchen" },
  { key: "ready", label: "Ready to Serve" },
  { key: "completed", label: "Completed & Paid" },
  { key: "cancelled", label: "Cancelled" },
];

export default function OrdersPage() {
  const { org, orders, activeOutlet, updateOrderStatus, markOrderPaid } = useDineos();
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [upiOrder, setUpiOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const countForTab = (key: string) => {
    if (key === "all") return orders.length;
    if (key === "active")
      return orders.filter((o) => !["completed", "cancelled", "refunded"].includes(o.status)).length;
    if (key === "preparing")
      return orders.filter((o) => ["accepted", "preparing"].includes(o.status)).length;
    return orders.filter((o) => o.status === key).length;
  };

  const filtered = orders.filter((o) => {
    const invNo = getInvoiceNumber(o).toLowerCase();
    const q = search.trim().toLowerCase();
    if (
      q &&
      !o.order_number.toLowerCase().includes(q) &&
      !invNo.includes(q) &&
      !(o.customer_name || "").toLowerCase().includes(q) &&
      !(o.table_number || "").toLowerCase().includes(q)
    ) {
      return false;
    }
    if (tab === "all") return true;
    if (tab === "active") return !["completed", "cancelled", "refunded"].includes(o.status);
    if (tab === "preparing") return ["accepted", "preparing"].includes(o.status);
    return o.status === tab;
  });

  const activeOrders = orders.filter(
    (o) => !["completed", "cancelled", "refunded"].includes(o.status)
  );
  const pendingConf = orders.filter((o) => o.status === "new");
  const totalValue = orders
    .filter((o) => o.status !== "cancelled" && o.status !== "refunded")
    .reduce((s, o) => s + o.total_amount, 0);

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">ACTIVE ORDERS</div>
          <div className="metric-value text-[#1E293B]">{activeOrders.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">PENDING CONFIRMATION</div>
          <div className="metric-value text-[#C27D38]">{pendingConf.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">TOTAL BILLED &amp; INVOICES ({orders.length})</div>
          <div className="metric-value text-[#3B6E8C]">{formatINR(totalValue)}</div>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                tab === t.key
                  ? "bg-[#3B6E8C] text-white"
                  : "bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#F2F5F7]"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                  tab === t.key ? "bg-white/20 text-white" : "bg-[#F2F5F7] text-[#64748B]"
                }`}
              >
                {countForTab(t.key)}
              </span>
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, INV #, table, guest..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-[#E2E8F0] text-xs text-[#1E293B] focus:outline-none focus:border-[#3B6E8C]"
          />
        </div>
      </div>

      {/* Order Cards + Auto-Generated Invoices */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="dineos-panel p-10 text-center space-y-2">
            <Receipt className="w-7 h-7 text-[#94A3B8] mx-auto" />
            <div className="text-xs font-bold text-[#1E293B]">No orders found</div>
            <div className="text-[11px] text-[#64748B]">
              New orders from POS, Waiter Counter, and QR tables automatically appear here with ready-to-print &amp; downloadable PDF invoices.
            </div>
          </div>
        ) : (
          filtered.map((order) => {
            const invoiceNo = getInvoiceNumber(order);
            const gstSum =
              Number(order.cgst_amount || 0) +
              Number(order.sgst_amount || 0) +
              Number(order.igst_amount || 0);

            return (
              <div key={order.id} className="dineos-panel space-y-3">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#1E293B]">{order.order_number}</span>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EAF2F6] border border-[#D4E3ED] text-[10px] font-bold text-[#3B6E8C] hover:bg-[#DCE9F1] transition"
                      title="Open auto-generated invoice"
                    >
                      <Receipt className="w-3 h-3" /> {invoiceNo}
                    </button>
                    <span className="text-xs text-[#64748B]">
                      • {order.customer_name || "Walk-in Guest"}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      • {order.table_number ? `Table ${order.table_number}` : order.order_type.replace("_", " ").toUpperCase()}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#F2F5F7] border border-[#E2E8F0] text-[10px] font-bold uppercase text-[#475569]">
                      {order.source}
                    </span>
                    <span className="text-xs text-[#64748B]">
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
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FDF3E7] border border-[#F3DFC9]">
                    <span className="text-xs font-semibold text-[#C27D38]">
                      New order awaiting confirmation · Invoice {invoiceNo} auto-generated
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, "preparing")}
                        className="px-3 py-1.5 rounded-lg bg-[#3B6E8C] text-white text-xs font-bold hover:bg-[#2F5A73]"
                      >
                        Confirm Order
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, "cancelled")}
                        className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}

                {/* Items */}
                <div className="divide-y divide-[#F1F5F9]">
                  {order.items.map((it) => (
                    <div key={it.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-[#1E293B]">
                          {it.quantity}× {it.name}
                        </span>
                        {it.variant_name && (
                          <span className="text-[#64748B] ml-2">({it.variant_name})</span>
                        )}
                        {it.special_instructions && (
                          <div className="text-[11px] text-[#C27D38] mt-0.5">
                            Note: {it.special_instructions}
                          </div>
                        )}
                      </div>
                      <span className="font-bold text-[#1E293B] tabular-nums shrink-0">
                        {formatINR(it.total_price)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Footer + Separate Invoice Preview, Print & Download Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#E2E8F0]">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-[#64748B]">
                      Subtotal: <strong className="text-[#1E293B]">{formatINR(order.subtotal)}</strong>
                    </span>
                    {Number(order.discount_amount || 0) > 0 && (
                      <span className="text-[#3E8E7E]">
                        Discount: <strong>-{formatINR(order.discount_amount)}</strong>
                      </span>
                    )}
                    {gstSum > 0 && (
                      <span className="text-[#64748B]">
                        GST: <strong className="text-[#1E293B]">{formatINR(gstSum)}</strong>
                      </span>
                    )}
                    <span className="text-[#64748B]">
                      Total:{" "}
                      <strong className="text-[#3B6E8C] text-sm">{formatINR(order.total_amount)}</strong>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        order.payment_status === "paid"
                          ? "bg-[#E6F4F1] text-[#3E8E7E]"
                          : "bg-[#FDF3E7] text-[#C27D38]"
                      }`}
                    >
                      {order.payment_status === "paid" ? "✓ PAID" : "PAYMENT PENDING"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.payment_status !== "paid" && order.status !== "cancelled" && (
                      <button
                        type="button"
                        onClick={() => setUpiOrder(order)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#3B6E8C] text-white text-xs font-bold hover:bg-[#2F5A73] transition"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Collect Payment
                      </button>
                    )}
                    {order.status !== "completed" && order.status !== "cancelled" && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, "completed" as OrderStatus)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E6F4F1] border border-[#CBE7E0] text-[#3E8E7E] text-xs font-bold hover:bg-[#D7EEE8] transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                      </button>
                    )}

                    {/* Dedicated Invoice Actions */}
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EAF2F6] border border-[#D4E3ED] text-xs font-bold text-[#3B6E8C] hover:bg-[#DCE9F1] transition"
                    >
                      <FileText className="w-3.5 h-3.5" /> View Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => printOrderInvoice(order, org, activeOutlet)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#1E293B] hover:bg-[#F2F5F7] transition"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadOrderInvoice(order, org, activeOutlet)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E293B] text-white text-xs font-semibold hover:bg-[#0F172A] transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Invoice
                    </button>

                    {order.status !== "cancelled" && order.status !== "completed" && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, "cancelled")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-xs text-red-600 hover:bg-red-50 transition"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Beautiful Tax Invoice Modal */}
      {invoiceOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setInvoiceOrder(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 bg-gradient-to-r from-[#3B6E8C] to-[#3E8E7E]" />
            <div className="p-6 space-y-5">
              {/* Top Restaurant + Invoice Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1E293B]">{org.name}</h2>
                  <p className="text-xs text-[#64748B]">
                    {activeOutlet.name} · {activeOutlet.address || activeOutlet.city}
                  </p>
                  {activeOutlet.phone && (
                    <p className="text-[11px] text-[#64748B]">Phone: {activeOutlet.phone}</p>
                  )}
                  {(activeOutlet.gstin || org.gstin) && (
                    <p className="text-[11px] text-[#64748B] font-semibold">
                      GSTIN: {activeOutlet.gstin || org.gstin}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#EAF2F6] text-[#3B6E8C] text-[10px] font-extrabold tracking-wider">
                      TAX INVOICE
                    </span>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(null)}
                      className="text-[#64748B] hover:text-[#1E293B]"
                      aria-label="Close invoice"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm font-extrabold text-[#1E293B] mt-2">
                    {getInvoiceNumber(invoiceOrder)}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Order #{invoiceOrder.order_number}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {new Date(invoiceOrder.created_at).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              {/* Customer & Payment Strip */}
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F2F5F7] border border-[#E2E8F0] text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Billed To</div>
                  <div className="font-bold text-[#1E293B] mt-0.5">
                    {invoiceOrder.customer_name || "Walk-in Guest"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Channel</div>
                  <div className="font-bold text-[#1E293B] mt-0.5">
                    {invoiceOrder.table_number
                      ? `Table ${invoiceOrder.table_number}`
                      : invoiceOrder.order_type.replace("_", " ").toUpperCase()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Payment</div>
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      invoiceOrder.payment_status === "paid"
                        ? "bg-[#E6F4F1] text-[#3E8E7E]"
                        : "bg-[#FDF3E7] text-[#C27D38]"
                    }`}
                  >
                    {invoiceOrder.payment_status === "paid"
                      ? `PAID · ${(invoiceOrder.payment_method || "cash").toUpperCase()}`
                      : "PENDING"}
                  </span>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="max-h-60 overflow-y-auto border border-[#E2E8F0] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[10px] uppercase text-[#64748B]">
                    <tr>
                      <th className="text-left py-2.5 px-3">Item</th>
                      <th className="text-center py-2.5 px-2">Qty</th>
                      <th className="text-right py-2.5 px-2">Rate</th>
                      <th className="text-right py-2.5 px-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {invoiceOrder.items.map((it) => {
                      const rate =
                        it.unit_price || (it.quantity > 0 ? it.total_price / it.quantity : 0);
                      return (
                        <tr key={it.id}>
                          <td className="py-2.5 px-3 font-semibold text-[#1E293B]">
                            {it.name}
                            {it.variant_name && (
                              <span className="block text-[10px] font-normal text-[#64748B]">
                                {it.variant_name}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold">{it.quantity}</td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-[#475569]">
                            {formatINR(rate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#1E293B]">
                            {formatINR(it.total_price)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Tax & Grand Total */}
              <div className="flex justify-end">
                <div className="w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Subtotal</span>
                    <strong className="text-[#1E293B]">{formatINR(invoiceOrder.subtotal)}</strong>
                  </div>
                  {Number(invoiceOrder.discount_amount || 0) > 0 && (
                    <div className="flex justify-between text-[#3E8E7E]">
                      <span>Discount</span>
                      <strong>-{formatINR(invoiceOrder.discount_amount)}</strong>
                    </div>
                  )}
                  {Number(invoiceOrder.cgst_amount || 0) > 0 && (
                    <div className="flex justify-between text-[#64748B]">
                      <span>CGST</span>
                      <strong className="text-[#1E293B]">
                        {formatINR(invoiceOrder.cgst_amount)}
                      </strong>
                    </div>
                  )}
                  {Number(invoiceOrder.sgst_amount || 0) > 0 && (
                    <div className="flex justify-between text-[#64748B]">
                      <span>SGST</span>
                      <strong className="text-[#1E293B]">
                        {formatINR(invoiceOrder.sgst_amount)}
                      </strong>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#E2E8F0] text-sm font-extrabold text-[#3B6E8C]">
                    <span>Grand Total</span>
                    <span>{formatINR(invoiceOrder.total_amount)}</span>
                  </div>
                </div>
              </div>

              {/* Dedicated Print & Download Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => printOrderInvoice(invoiceOrder, org, activeOutlet)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#1E293B] hover:bg-[#F2F5F7] transition"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => downloadOrderInvoice(invoiceOrder, org, activeOutlet)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3B6E8C] text-white text-xs font-bold hover:bg-[#2F5A73] transition"
                >
                  <Download className="w-3.5 h-3.5" /> Download Invoice (PDF)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collect Payment UPI Modal */}
      {upiOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setUpiOrder(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#E2E8F0] p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Collect Payment • {upiOrder.order_number}
              </span>
              <button onClick={() => setUpiOrder(null)} className="text-[#64748B] hover:text-[#1E293B]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {activeOutlet.upi_id ? (
              <div className="bg-[#F2F5F7] border border-[#E2E8F0] p-4 rounded-xl inline-block">
                <QRCodeSVG
                  value={`upi://pay?pa=${activeOutlet.upi_id}&pn=${encodeURIComponent(
                    activeOutlet.name
                  )}&am=${upiOrder.total_amount}&cu=INR&tn=${upiOrder.order_number}`}
                  size={170}
                />
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#FDF3E7] border border-[#F3DFC9] text-xs text-[#C27D38]">
                Connect your UPI ID in <strong>Take Payments</strong> to show a live payment QR code, or mark Cash/UPI paid below.
              </div>
            )}
            <div className="text-2xl font-bold text-[#3B6E8C]">
              {formatINR(upiOrder.total_amount)}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  markOrderPaid(upiOrder.id, "cash");
                  setUpiOrder(null);
                }}
                className="py-2.5 rounded-xl bg-[#F2F5F7] border border-[#E2E8F0] text-xs font-bold text-[#1E293B] hover:bg-[#E2E8F0] transition"
              >
                Mark Cash Paid
              </button>
              <button
                type="button"
                onClick={() => {
                  markOrderPaid(upiOrder.id, "upi");
                  setUpiOrder(null);
                }}
                className="py-2.5 rounded-xl bg-[#3E8E7E] text-white text-xs font-bold hover:bg-[#327567] transition"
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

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
  Pencil,
  Plus,
  Trash2,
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
import type {
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from "@/types/dineos";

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
  const {
    org,
    branchOrders: orders,
    branchTables: tables,
    branchMenuItems: menuItems,
    activeOutlet,
    updateOrder,
    updateOrderStatus,
    markOrderPaid,
  } = useDineos();
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [upiOrder, setUpiOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editDraft, setEditDraft] = useState<{
    customer_name: string;
    order_type: OrderType;
    table_number: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    payment_method: PaymentMethod;
    discount_amount: string;
    special_instructions: string;
    items: OrderItem[];
  } | null>(null);
  const [addMenuItemId, setAddMenuItemId] = useState("");

  const openEditOrder = (order: Order) => {
    setEditingOrder(order);
    setEditDraft({
      customer_name: order.customer_name || "",
      order_type: order.order_type,
      table_number: order.table_number || "",
      status: order.status,
      payment_status: order.payment_status,
      payment_method: order.payment_method,
      discount_amount: String(order.discount_amount || 0),
      special_instructions: order.special_instructions || "",
      items: order.items.map((it) => ({ ...it })),
    });
    setAddMenuItemId(menuItems[0]?.id || "");
  };

  const handleSaveEditOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !editDraft) return;
    const subtotal = Number(
      editDraft.items
        .reduce((s, it) => s + Number(it.unit_price || 0) * Number(it.quantity || 1), 0)
        .toFixed(2)
    );
    const discount = Math.max(0, Math.min(subtotal, Number(editDraft.discount_amount || 0)));
    const taxable = Math.max(0, subtotal - discount);
    const cgst = activeOutlet.tax_inclusive
      ? 0
      : Number(((taxable * (activeOutlet.cgst_rate || 0)) / 100).toFixed(2));
    const sgst = activeOutlet.tax_inclusive
      ? 0
      : Number(((taxable * (activeOutlet.sgst_rate || 0)) / 100).toFixed(2));
    const total = Number((taxable + cgst + sgst).toFixed(2));

    updateOrder(editingOrder.id, {
      customer_name: editDraft.customer_name.trim() || null,
      order_type: editDraft.order_type,
      table_number:
        editDraft.order_type === "dine_in" ? editDraft.table_number.trim() || null : null,
      status: editDraft.status,
      payment_status: editDraft.payment_status,
      payment_method: editDraft.payment_method,
      discount_amount: discount,
      special_instructions: editDraft.special_instructions.trim() || undefined,
      items: editDraft.items.map((it) => ({
        ...it,
        quantity: Math.max(1, Number(it.quantity || 1)),
        unit_price: Math.max(0, Number(it.unit_price || 0)),
        total_price: Number(
          (Math.max(0, Number(it.unit_price || 0)) * Math.max(1, Number(it.quantity || 1))).toFixed(2)
        ),
      })),
      subtotal,
      cgst_amount: cgst,
      sgst_amount: sgst,
      total_amount: total,
    });
    setEditingOrder(null);
    setEditDraft(null);
  };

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
          <div className="metric-value text-[#24342a]">{activeOrders.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">PENDING CONFIRMATION</div>
          <div className="metric-value text-[#b77a42]">{pendingConf.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">TOTAL BILLED &amp; INVOICES ({orders.length})</div>
          <div className="metric-value text-[#246c4f]">{formatINR(totalValue)}</div>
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
                  ? "bg-[#246c4f] text-white"
                  : "bg-white border border-[#e9ede7] text-[#59665c] hover:bg-[#f8f9f5]"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                  tab === t.key ? "bg-white/20 text-white" : "bg-[#f8f9f5] text-[#6f7b72]"
                }`}
              >
                {countForTab(t.key)}
              </span>
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-3.5 h-3.5 text-[#6f7b72] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, INV #, table, guest..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-[#e9ede7] text-xs text-[#24342a] focus:outline-none focus:border-[#246c4f]"
          />
        </div>
      </div>

      {/* Order Cards + Auto-Generated Invoices */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="dineos-panel p-10 text-center space-y-2">
            <Receipt className="w-7 h-7 text-[#8a948c] mx-auto" />
            <div className="text-xs font-bold text-[#24342a]">No orders found</div>
            <div className="text-[11px] text-[#6f7b72]">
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
                    <span className="text-sm font-bold text-[#24342a]">{order.order_number}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        order.table_number
                          ? "bg-[#eaf3ec] text-[#246c4f] border border-[#dce9df]"
                          : "bg-[#f8f9f5] text-[#59665c] border border-[#e9ede7]"
                      }`}
                    >
                      {order.table_number
                        ? `Table ${order.table_number}`
                        : order.order_type.replace("_", " ")}
                    </span>
                    <span className="text-xs text-[#6f7b72]">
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
                      New order awaiting confirmation · Invoice {invoiceNo} auto-generated
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, "preparing")}
                        className="px-3 py-1.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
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
                <div className="divide-y divide-[#f0f2ee]">
                  {order.items.map((it) => (
                    <div key={it.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-[#24342a]">
                          {it.quantity}× {it.name}
                        </span>
                        {it.variant_name && (
                          <span className="text-[#6f7b72] ml-2">({it.variant_name})</span>
                        )}
                        {it.special_instructions && (
                          <div className="text-[11px] text-[#b77a42] mt-0.5">
                            Note: {it.special_instructions}
                          </div>
                        )}
                      </div>
                      <span className="font-bold text-[#24342a] tabular-nums shrink-0">
                        {formatINR(it.total_price)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Footer + Separate Invoice Preview, Print & Download Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#e9ede7]">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-[#6f7b72]">
                      Subtotal: <strong className="text-[#24342a]">{formatINR(order.subtotal)}</strong>
                    </span>
                    {Number(order.discount_amount || 0) > 0 && (
                      <span className="text-[#2c7957]">
                        Discount: <strong>-{formatINR(order.discount_amount)}</strong>
                      </span>
                    )}
                    {gstSum > 0 && (
                      <span className="text-[#6f7b72]">
                        GST: <strong className="text-[#24342a]">{formatINR(gstSum)}</strong>
                      </span>
                    )}
                    <span className="text-[#6f7b72]">
                      Total:{" "}
                      <strong className="text-[#246c4f] text-sm">{formatINR(order.total_amount)}</strong>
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
                        type="button"
                        onClick={() => setUpiOrder(order)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] transition"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Collect Payment
                      </button>
                    )}
                    {order.status !== "completed" && order.status !== "cancelled" && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, "completed" as OrderStatus)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#edf6ef] border border-[#dce9df] text-[#2c7957] text-xs font-bold hover:bg-[#dcecdf] transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                      </button>
                    )}

                    {/* Dedicated Edit + Invoice Actions */}
                    <button
                      type="button"
                      onClick={() => openEditOrder(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs font-bold text-[#24342a] hover:bg-[#e9ede7] transition"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#eaf3ec] border border-[#dce9df] text-xs font-bold text-[#246c4f] hover:bg-[#dcecdf] transition"
                    >
                      <FileText className="w-3.5 h-3.5" /> View Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => printOrderInvoice(order, org, activeOutlet)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#e9ede7] text-xs font-semibold text-[#24342a] hover:bg-[#f8f9f5] transition"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadOrderInvoice(order, org, activeOutlet)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#24342a] text-white text-xs font-semibold hover:bg-[#1d2d24] transition"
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
            className="w-full max-w-xl rounded-2xl bg-white border border-[#e9ede7] overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 bg-gradient-to-r from-[#246c4f] to-[#2c7957]" />
            <div className="p-6 space-y-5">
              {/* Top Restaurant + Invoice Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#e9ede7]">
                <div>
                  <h2 className="text-lg font-extrabold text-[#24342a]">{org.name}</h2>
                  <p className="text-xs text-[#6f7b72]">
                    {activeOutlet.name} · {activeOutlet.address || activeOutlet.city}
                  </p>
                  {activeOutlet.phone && (
                    <p className="text-[11px] text-[#6f7b72]">Phone: {activeOutlet.phone}</p>
                  )}
                  {(activeOutlet.gstin || org.gstin) && (
                    <p className="text-[11px] text-[#6f7b72] font-semibold">
                      GSTIN: {activeOutlet.gstin || org.gstin}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#eaf3ec] text-[#246c4f] text-[10px] font-extrabold tracking-wider">
                      TAX INVOICE
                    </span>
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(null)}
                      className="text-[#6f7b72] hover:text-[#24342a]"
                      aria-label="Close invoice"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-[11px] text-[#6f7b72] mt-2">
                    {new Date(invoiceOrder.created_at).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="max-h-60 overflow-y-auto border border-[#e9ede7] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#f8f9f5] border-b border-[#e9ede7] text-[10px] uppercase text-[#6f7b72]">
                    <tr>
                      <th className="text-left py-2.5 px-3">Item</th>
                      <th className="text-center py-2.5 px-2">Qty</th>
                      <th className="text-right py-2.5 px-2">Rate</th>
                      <th className="text-right py-2.5 px-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f2ee]">
                    {invoiceOrder.items.map((it) => {
                      const rate =
                        it.unit_price || (it.quantity > 0 ? it.total_price / it.quantity : 0);
                      return (
                        <tr key={it.id}>
                          <td className="py-2.5 px-3 font-semibold text-[#24342a]">
                            {it.name}
                            {it.variant_name && (
                              <span className="block text-[10px] font-normal text-[#6f7b72]">
                                {it.variant_name}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold">{it.quantity}</td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-[#59665c]">
                            {formatINR(rate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#24342a]">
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
                  <div className="flex justify-between text-[#6f7b72]">
                    <span>Subtotal</span>
                    <strong className="text-[#24342a]">{formatINR(invoiceOrder.subtotal)}</strong>
                  </div>
                  {Number(invoiceOrder.discount_amount || 0) > 0 && (
                    <div className="flex justify-between text-[#2c7957]">
                      <span>Discount</span>
                      <strong>-{formatINR(invoiceOrder.discount_amount)}</strong>
                    </div>
                  )}
                  {Number(invoiceOrder.cgst_amount || 0) > 0 && (
                    <div className="flex justify-between text-[#6f7b72]">
                      <span>CGST</span>
                      <strong className="text-[#24342a]">
                        {formatINR(invoiceOrder.cgst_amount)}
                      </strong>
                    </div>
                  )}
                  {Number(invoiceOrder.sgst_amount || 0) > 0 && (
                    <div className="flex justify-between text-[#6f7b72]">
                      <span>SGST</span>
                      <strong className="text-[#24342a]">
                        {formatINR(invoiceOrder.sgst_amount)}
                      </strong>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#e9ede7] text-sm font-extrabold text-[#246c4f]">
                    <span>Grand Total</span>
                    <span>{formatINR(invoiceOrder.total_amount)}</span>
                  </div>
                </div>
              </div>

              {/* Dedicated Print & Download Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#e9ede7]">
                <button
                  type="button"
                  onClick={() => printOrderInvoice(invoiceOrder, org, activeOutlet)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#e9ede7] text-xs font-bold text-[#24342a] hover:bg-[#f8f9f5] transition"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => downloadOrderInvoice(invoiceOrder, org, activeOutlet)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] transition"
                >
                  <Download className="w-3.5 h-3.5" /> Download Invoice (PDF)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Order Modal (Edit Everything) */}
      {editingOrder && editDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => {
            setEditingOrder(null);
            setEditDraft(null);
          }}
        >
          <form
            onSubmit={handleSaveEditOrder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-white border border-[#e9ede7] p-6 space-y-4 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#e9ede7]">
              <div>
                <h2 className="text-base font-bold text-[#24342a]">
                  Edit Order · {editingOrder.order_number}
                </h2>
                <p className="text-[11px] text-[#6f7b72]">
                  Modify table, guest, status, payment, discount, instructions, and items.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingOrder(null);
                  setEditDraft(null);
                }}
                className="text-[#6f7b72] hover:text-[#24342a]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Order Type
                </label>
                <select
                  value={editDraft.order_type}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, order_type: e.target.value as OrderType })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                >
                  <option value="dine_in">Dine-In</option>
                  <option value="takeaway">Takeaway</option>
                  <option value="delivery">Delivery</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Table Number
                </label>
                <input
                  list="orders-table-options"
                  value={editDraft.table_number}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, table_number: e.target.value })
                  }
                  placeholder="e.g. 1, web1"
                  disabled={editDraft.order_type !== "dine_in"}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 disabled:opacity-50"
                />
                <datalist id="orders-table-options">
                  {tables.map((t) => (
                    <option key={t.id} value={t.table_number} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Customer / Guest Name
                </label>
                <input
                  value={editDraft.customer_name}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, customer_name: e.target.value })
                  }
                  placeholder="Walk-in Guest"
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Order Status
                </label>
                <select
                  value={editDraft.status}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, status: e.target.value as OrderStatus })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                >
                  <option value="new">New</option>
                  <option value="accepted">Accepted</option>
                  <option value="preparing">Preparing</option>
                  <option value="ready">Ready</option>
                  <option value="served">Served</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Payment Status
                </label>
                <select
                  value={editDraft.payment_status}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      payment_status: e.target.value as PaymentStatus,
                    })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                >
                  <option value="unpaid">Unpaid / Pending</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Partial</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Payment Method
                </label>
                <select
                  value={editDraft.payment_method}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      payment_method: e.target.value as PaymentMethod,
                    })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Discount (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editDraft.discount_amount}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, discount_amount: e.target.value })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Special Instructions
                </label>
                <textarea
                  rows={2}
                  value={editDraft.special_instructions}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, special_instructions: e.target.value })
                  }
                  placeholder="Order instructions..."
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                />
              </div>
            </div>

            {/* Editable Items List */}
            <div className="space-y-2 pt-2 border-t border-[#e9ede7]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase text-[#6f7b72]">
                  Order Items ({editDraft.items.length})
                </span>
                {menuItems.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={addMenuItemId}
                      onChange={(e) => setAddMenuItemId(e.target.value)}
                      className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-1 text-xs"
                    >
                      {menuItems.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({formatINR(m.price)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const found = menuItems.find((m) => m.id === addMenuItemId);
                        if (!found) return;
                        setEditDraft({
                          ...editDraft,
                          items: [
                            ...editDraft.items,
                            {
                              id: `ei-${Date.now()}`,
                              order_id: editingOrder.id,
                              menu_item_id: found.id,
                              name: found.name,
                              quantity: 1,
                              unit_price: found.price,
                              kot_status: "pending",
                              total_price: found.price,
                            },
                          ],
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#eaf3ec] text-[#246c4f] text-xs font-bold"
                    >
                      <Plus className="w-3 h-3" /> Add Item
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {editDraft.items.map((it, idx) => (
                  <div
                    key={it.id}
                    className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] text-xs"
                  >
                    <input
                      value={it.name}
                      onChange={(e) => {
                        const next = [...editDraft.items];
                        next[idx] = { ...it, name: e.target.value };
                        setEditDraft({ ...editDraft, items: next });
                      }}
                      className="col-span-5 rounded-lg bg-white border border-[#e9ede7] px-2 py-1.5"
                    />
                    <input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) => {
                        const q = Math.max(1, Number(e.target.value || 1));
                        const next = [...editDraft.items];
                        next[idx] = { ...it, quantity: q, total_price: q * it.unit_price };
                        setEditDraft({ ...editDraft, items: next });
                      }}
                      className="col-span-2 rounded-lg bg-white border border-[#e9ede7] px-2 py-1.5 text-center"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={it.unit_price}
                      onChange={(e) => {
                        const p = Math.max(0, Number(e.target.value || 0));
                        const next = [...editDraft.items];
                        next[idx] = { ...it, unit_price: p, total_price: p * it.quantity };
                        setEditDraft({ ...editDraft, items: next });
                      }}
                      className="col-span-3 rounded-lg bg-white border border-[#e9ede7] px-2 py-1.5 text-right"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditDraft({
                          ...editDraft,
                          items: editDraft.items.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-2 flex items-center justify-center py-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#e9ede7]">
              <button
                type="button"
                onClick={() => {
                  setEditingOrder(null);
                  setEditDraft(null);
                }}
                className="dineos-btn dineos-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="dineos-btn dineos-btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Collect Payment UPI Modal */}
      {upiOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setUpiOrder(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#e9ede7] p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6f7b72]">
                Collect Payment • {upiOrder.order_number}
              </span>
              <button onClick={() => setUpiOrder(null)} className="text-[#6f7b72] hover:text-[#24342a]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {activeOutlet.upi_id ? (
              <div className="bg-[#f8f9f5] border border-[#e9ede7] p-4 rounded-xl inline-block">
                <QRCodeSVG
                  value={`upi://pay?pa=${activeOutlet.upi_id}&pn=${encodeURIComponent(
                    activeOutlet.name
                  )}&am=${upiOrder.total_amount}&cu=INR&tn=${upiOrder.order_number}`}
                  size={170}
                />
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#fff4e9] border border-[#f3dfc9] text-xs text-[#b77a42]">
                Connect your UPI ID in <strong>Take Payments</strong> to show a live payment QR code, or mark Cash/UPI paid below.
              </div>
            )}
            <div className="text-2xl font-bold text-[#246c4f]">
              {formatINR(upiOrder.total_amount)}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  markOrderPaid(upiOrder.id, "cash");
                  setUpiOrder(null);
                }}
                className="py-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] text-xs font-bold text-[#24342a] hover:bg-[#e9ede7] transition"
              >
                Mark Cash Paid
              </button>
              <button
                type="button"
                onClick={() => {
                  markOrderPaid(upiOrder.id, "upi");
                  setUpiOrder(null);
                }}
                className="py-2.5 rounded-xl bg-[#2c7957] text-white text-xs font-bold hover:bg-[#1b5b40] transition"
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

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
  Wallet,
  Split,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { TimeAgo } from "@/components/TimeAgo";
import {
  getInvoiceNumber,
  printOrderInvoice,
  downloadOrderInvoice,
  printConsolidatedBill,
  downloadConsolidatedBill,
} from "@/lib/invoice";
import type {
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  TableBill,
} from "@/types/dineos";

const TABS: { key: string; label: string }[] = [
  { key: "all", label: "All Orders" },
  { key: "bills", label: "Table Bills" },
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
    branchMenuItems: menuItems,
    branchTableBills: tableBills,
    branchTableSessions: tableSessions,
    activeOutlet,
    updateOrder,
    deleteOrder,
    updateOrderStatus,
    markOrderPaid,
    recordBillPayment,
    closeTableSession,
    applyBillAdjustment,
  } = useDineos();
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [upiOrder, setUpiOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [billPayTarget, setBillPayTarget] = useState<TableBill | null>(null);
  const [billPayAmount, setBillPayAmount] = useState("");
  const [billPayMethod, setBillPayMethod] = useState<PaymentMethod>("upi");
  const [billPayPayer, setBillPayPayer] = useState("");
  const [billPayError, setBillPayError] = useState("");
  const [billAdjTarget, setBillAdjTarget] = useState<TableBill | null>(null);
  const [billAdjType, setBillAdjType] = useState<"discount" | "service_charge" | "tip">("discount");
  const [billAdjAmount, setBillAdjAmount] = useState("");
  const [billAdjReason, setBillAdjReason] = useState("");
  const [editDraft, setEditDraft] = useState<{
    discount_amount: string;
    cgst_amount: string;
    sgst_amount: string;
    special_instructions: string;
    items: OrderItem[];
  } | null>(null);
  const [addMenuItemId, setAddMenuItemId] = useState("");

  const openEditOrder = (order: Order) => {
    setEditingOrder(order);
    setEditDraft({
      discount_amount: String(order.discount_amount || 0),
      cgst_amount: String(order.cgst_amount || 0),
      sgst_amount: String(order.sgst_amount || 0),
      special_instructions: order.special_instructions || "",
      items: order.items.map((it) => ({ ...it })),
    });
    setAddMenuItemId(menuItems[0]?.id || "");
  };

  const handleSaveEditOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !editDraft) return;
    if (editDraft.items.length === 0) {
      alert("An order must contain at least one item. Cancel the order instead if removing everything.");
      return;
    }
    const subtotal = Number(
      editDraft.items
        .reduce((s, it) => s + Number(it.unit_price || 0) * Number(it.quantity || 1), 0)
        .toFixed(2)
    );
    const discount = Math.max(0, Math.min(subtotal, Number(editDraft.discount_amount || 0)));
    const taxable = Math.max(0, subtotal - discount);
    const cgst = Math.max(0, Number(Number(editDraft.cgst_amount || 0).toFixed(2)));
    const sgst = Math.max(0, Number(Number(editDraft.sgst_amount || 0).toFixed(2)));
    const igst = Math.max(0, Number(Number(editingOrder.igst_amount || 0).toFixed(2)));
    const total = Number((taxable + cgst + sgst + igst).toFixed(2));

    updateOrder(editingOrder.id, {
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
    if (key === "bills") return tableBills.length;
    if (key === "active")
      return orders.filter((o) => !["completed", "cancelled", "refunded"].includes(o.status)).length;
    if (key === "preparing")
      return orders.filter((o) => ["accepted", "preparing"].includes(o.status)).length;
    return orders.filter((o) => o.status === key).length;
  };

  const filteredBills = tableBills.filter((b) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      b.bill_number.toLowerCase().includes(q) ||
      (b.table_number || "").toLowerCase().includes(q) ||
      (b.order_ids || []).some((oid) => oid.toLowerCase().includes(q))
    );
  });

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
            placeholder="Search orders"
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-[#e9ede7] text-xs text-[#24342a] focus:outline-none focus:border-[#246c4f]"
          />
        </div>
      </div>

      {/* Order Cards + Auto-Generated Invoices OR Consolidated Table Bills */}
      {tab === "bills" ? (
        <div className="space-y-3">
          {filteredBills.length === 0 ? (
            <div className="dineos-panel p-10 text-center space-y-2">
              <Receipt className="w-7 h-7 text-[#8a948c] mx-auto" />
              <div className="text-xs font-bold text-[#24342a]">No consolidated bills yet</div>
              <div className="text-[11px] text-[#6f7b72]">
                Multiple QR and POS rounds submitted on a table combine into one consolidated bill here.
              </div>
            </div>
          ) : (
            filteredBills.map((bill) => {
              const linkedOrders = orders
                .filter((o) => o.bill_id === bill.id || (bill.order_ids || []).includes(o.id))
                .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
              const linkedSession = tableSessions.find((s) => s.id === bill.session_id);
              return (
                <div key={bill.id} className="dineos-panel space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#24342a]">{bill.bill_number}</span>
                      {bill.table_number && (
                        <span className="px-2 py-0.5 rounded-md bg-[#eaf3ec] text-[#246c4f] border border-[#dce9df] text-[10px] font-bold uppercase">
                          Table {bill.table_number}
                        </span>
                      )}
                      {linkedSession && (
                        <span className="px-2 py-0.5 rounded-md bg-[#f8f9f5] border border-[#e9ede7] text-[10px] font-semibold text-[#59665c]">
                          {linkedSession.session_number}
                        </span>
                      )}
                      <span className="text-xs text-[#6f7b72]">
                        {bill.submission_count} round{bill.submission_count === 1 ? "" : "s"} •{" "}
                        <TimeAgo iso={bill.created_at} />
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        bill.status === "paid" || bill.status === "closed"
                          ? "bg-[#edf6ef] text-[#2c7957]"
                          : bill.status === "partially_paid"
                          ? "bg-[#edf3fb] text-[#436892]"
                          : "bg-[#fff4e9] text-[#b77a42]"
                      }`}
                    >
                      {bill.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  {/* Round Breakdown */}
                  <div className="space-y-1.5 bg-[#f8f9f5] rounded-xl p-3 border border-[#e9ede7]">
                    {linkedOrders.map((ro, idx) => (
                      <div key={ro.id} className="flex items-center justify-between text-xs">
                        <span className="text-[#24342a]">
                          <strong className="text-[#246c4f]">
                            Round #{ro.submission_number || idx + 1}
                          </strong>{" "}
                          ({ro.order_number}) — {ro.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                        </span>
                        <span className="font-bold text-[#24342a] tabular-nums shrink-0 ml-2">
                          {formatINR(ro.total_amount)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Recorded Payments */}
                  {bill.payments.length > 0 && (
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {bill.payments.map((p) => (
                        <span
                          key={p.id}
                          className="px-2.5 py-1 rounded-lg bg-[#edf6ef] border border-[#dce9df] text-[#2c7957] font-semibold"
                        >
                          {p.method.toUpperCase()} {formatINR(p.amount)}
                          {p.payer_label ? ` (${p.payer_label})` : ""}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#e9ede7]">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-[#6f7b72]">
                        Total: <strong className="text-[#246c4f] text-sm">{formatINR(bill.total_amount)}</strong>
                      </span>
                      <span className="text-[#6f7b72]">
                        Paid: <strong className="text-[#2c7957]">{formatINR(bill.paid_amount)}</strong>
                      </span>
                      <span className="text-[#6f7b72]">
                        Due:{" "}
                        <strong className={bill.remaining_balance > 0 ? "text-[#b77a42]" : "text-[#2c7957]"}>
                          {formatINR(bill.remaining_balance)}
                        </strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {bill.remaining_balance > 0 && bill.status !== "closed" && (
                        <button
                          type="button"
                          onClick={() => {
                            setBillPayTarget(bill);
                            setBillPayAmount(String(bill.remaining_balance));
                            setBillPayMethod("upi");
                            setBillPayPayer("");
                            setBillPayError("");
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
                        >
                          <Split className="w-3.5 h-3.5" /> Record / Split Payment
                        </button>
                      )}
                      {bill.status !== "closed" && (
                        <button
                          type="button"
                          onClick={() => {
                            setBillAdjTarget(bill);
                            setBillAdjType("discount");
                            setBillAdjAmount("");
                            setBillAdjReason("");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs font-bold text-[#24342a]"
                        >
                          <Wallet className="w-3.5 h-3.5" /> Discount / Charge
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => printConsolidatedBill(bill, linkedOrders, org, activeOutlet)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#e9ede7] text-xs font-semibold text-[#24342a]"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print Bill
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadConsolidatedBill(bill, linkedOrders, org, activeOutlet)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#24342a] text-white text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" /> Download PDF
                      </button>
                      {bill.status !== "closed" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const force =
                              bill.remaining_balance > 0 &&
                              window.confirm(
                                `Remaining balance ${formatINR(
                                  bill.remaining_balance
                                )} is still unpaid. Force close this table session anyway?`
                              );
                            if (bill.remaining_balance > 0 && !force) return;
                            const res = await closeTableSession({
                              billId: bill.id,
                              sessionId: bill.session_id || undefined,
                              tableId: bill.table_id || undefined,
                              forceClose: Boolean(force),
                            });
                            if (!res.ok) alert(res.error || "Could not close session");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#edf6ef] border border-[#dce9df] text-xs font-bold text-[#2c7957]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Close Session
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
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
                    <span className="text-sm font-bold font-mono text-[#176B50]">{order.order_number}</span>
                    {order.bill_number && (
                      <span className="px-2 py-0.5 rounded-md bg-[#f5f6f2] border border-[#e9ede7] text-[10px] font-bold text-[#246c4f]">
                        {order.bill_number}
                        {order.submission_number && order.submission_number > 1
                          ? ` • R${order.submission_number}`
                          : ""}
                      </span>
                    )}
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
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete order ${order.order_number} permanently?`)) {
                          deleteOrder(order.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-xs text-red-600 hover:bg-red-50 transition"
                      title="Delete order permanently"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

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
                  Edit discount, CGST, SGST, special instructions, and order items.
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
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

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  CGST (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editDraft.cgst_amount}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, cgst_amount: e.target.value })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  SGST (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editDraft.sgst_amount}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, sgst_amount: e.target.value })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Special Instructions
                </label>
                <textarea
                  rows={2}
                  value={editDraft.special_instructions}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, special_instructions: e.target.value })
                  }
                  placeholder="Order Instructions"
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

      {/* Split / Partial Bill Payment Modal */}
      {billPayTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setBillPayTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#e9ede7] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6f7b72]">
                Split / Partial Payment • {billPayTarget.bill_number}
              </span>
              <button onClick={() => setBillPayTarget(null)} className="text-[#6f7b72]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {billPayError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                {billPayError}
              </div>
            )}
            <div className="text-xs text-[#6f7b72]">
              Remaining Balance:{" "}
              <strong className="text-[#246c4f] text-sm">
                {formatINR(billPayTarget.remaining_balance)}
              </strong>
            </div>
            <div className="space-y-2">
              <input
                type="number"
                min={0.01}
                step="0.01"
                max={billPayTarget.remaining_balance}
                value={billPayAmount}
                onChange={(e) => setBillPayAmount(e.target.value)}
                placeholder="Payment Amount"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs font-bold"
              />
              <input
                value={billPayPayer}
                onChange={(e) => setBillPayPayer(e.target.value)}
                placeholder="Guest or Split Label"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {(["upi", "cash", "card", "other"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBillPayMethod(m)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold uppercase border ${
                      billPayMethod === m
                        ? "bg-[#eaf3ec] border-[#246c4f] text-[#1f694c]"
                        : "bg-[#f8f9f5] border-[#e9ede7] text-[#6f7b72]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const amt = Number(billPayAmount || 0);
                const res = await recordBillPayment(billPayTarget.id, {
                  amount: amt,
                  method: billPayMethod,
                  payerLabel: billPayPayer.trim() || undefined,
                });
                if (!res.ok) {
                  setBillPayError(res.error || "Payment failed");
                  return;
                }
                setBillPayTarget(null);
              }}
              className="w-full py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold"
            >
              Record Payment ({formatINR(Number(billPayAmount || 0))})
            </button>
          </div>
        </div>
      )}

      {/* Bill Adjustment Modal (Discount / Service Charge / Tip) */}
      {billAdjTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setBillAdjTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#e9ede7] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6f7b72]">
                Adjust Bill • {billAdjTarget.bill_number}
              </span>
              <button onClick={() => setBillAdjTarget(null)} className="text-[#6f7b72]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(["discount", "service_charge", "tip"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBillAdjType(t)}
                  className={`py-1.5 rounded-lg text-[10px] font-bold uppercase border ${
                    billAdjType === t
                      ? "bg-[#eaf3ec] border-[#246c4f] text-[#1f694c]"
                      : "bg-[#f8f9f5] border-[#e9ede7] text-[#6f7b72]"
                  }`}
                >
                  {t.replace("_", " ")}
                </button>
              ))}
            </div>
            <input
              type="number"
              min={0}
              step="0.01"
              value={billAdjAmount}
              onChange={(e) => setBillAdjAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs font-bold"
            />
            <input
              value={billAdjReason}
              onChange={(e) => setBillAdjReason(e.target.value)}
              placeholder="Reason"
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await applyBillAdjustment(billAdjTarget.id, {
                  type: billAdjType,
                  amount: Number(billAdjAmount || 0),
                  reason: billAdjReason.trim() || billAdjType,
                });
                if (!res.ok) alert(res.error || "Could not apply adjustment");
                else setBillAdjTarget(null);
              }}
              className="w-full py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold"
            >
              Apply Adjustment
            </button>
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
                Add your UPI ID in <strong>Settings</strong> to show a live payment QR code, or mark Cash/UPI paid below.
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

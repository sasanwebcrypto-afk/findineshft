"use client";

import React, { useState } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  PauseCircle,
  PlayCircle,
  Printer,
  CheckCircle2,
  Split,
  TicketPercent,
  X,
  QrCode,
  Wallet,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import {
  computeCouponDiscount,
  computeOrderTotals,
  findActiveBillForTable,
  findActiveSessionForTable,
} from "@/lib/billingEngine";
import { downloadConsolidatedBill } from "@/lib/invoice";
import type { MenuItem, Order, OrderType, PaymentMethod } from "@/types/dineos";

interface CartLine {
  key: string;
  menu_item_id: string;
  name: string;
  unit_price: number;
  quantity: number;
  variant_name?: string;
  addons?: { id: string; name: string; price: number }[];
  special_instructions?: string;
}

export default function PosTerminalPage() {
  const {
    org,
    activeOutlet,
    branchCategories: categories,
    branchMenuItems: menuItems,
    addons,
    branchTables: tables,
    customers,
    coupons,
    branchOrders: orders,
    branchTableSessions: tableSessions,
    branchTableBills: tableBills,
    createOrder,
    updateOrderStatus,
    resumeHeldOrder,
    markOrderPaid,
    recordBillPayment,
    closeTableSession,
  } = useDineos();

  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState<OrderType>("dine_in");
  const [tableId, setTableId] = useState<string>("");
  const effectiveTableId = tables.some((t) => t.id === tableId)
    ? tableId
    : tables[0]?.id || "";
  const [customerId, setCustomerId] = useState<string>("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [splitWays, setSplitWays] = useState<number>(1);
  const [showHeld, setShowHeld] = useState(false);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [selectedVariantName, setSelectedVariantName] = useState<string>("");
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [itemNote, setItemNote] = useState("");
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [showUpiModal, setShowUpiModal] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>("upi");
  const [settlePayer, setSettlePayer] = useState("");
  const [settleFeedback, setSettleFeedback] = useState("");

  const heldOrders = orders.filter((o) => o.is_held);
  const activeSession =
    orderType === "dine_in" && effectiveTableId
      ? findActiveSessionForTable(tableSessions, effectiveTableId)
      : undefined;
  const activeTableBill =
    orderType === "dine_in" && effectiveTableId
      ? findActiveBillForTable(tableBills, tableSessions, effectiveTableId)
      : undefined;

  const filteredItems = menuItems.filter((item) => {
    if (!item.is_available) return false;
    if (selectedCat !== "all" && item.category_id !== selectedCat) return false;
    if (search && !item.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const addToCart = (
    item: MenuItem,
    variantName?: string,
    variantDelta = 0,
    chosenAddonIds: string[] = [],
    note = ""
  ) => {
    const chosenAddons = addons.filter((a) => chosenAddonIds.includes(a.id));
    const addonsTotal = chosenAddons.reduce((s, a) => s + a.price, 0);
    const unitPrice = item.price + variantDelta + addonsTotal;
    const key = `${item.id}_${variantName || "std"}_${chosenAddonIds.sort().join(",")}_${note}`;

    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          key,
          menu_item_id: item.id,
          name: item.name,
          unit_price: unitPrice,
          quantity: 1,
          variant_name: variantName,
          addons: chosenAddons.map((a) => ({ id: a.id, name: a.name, price: a.price })),
          special_instructions: note || undefined,
        },
      ];
    });
  };

  const handleItemClick = (item: MenuItem) => {
    if ((item.variants && item.variants.length > 0) || (item.addon_ids && item.addon_ids.length > 0)) {
      setCustomizingItem(item);
      setSelectedVariantName(item.variants?.[0]?.name || "");
      setSelectedAddonIds([]);
      setItemNote("");
    } else {
      addToCart(item);
    }
  };

  const subtotal = cart.reduce((s, l) => s + l.unit_price * l.quantity, 0);

  const activeCouponObj = appliedCoupon
    ? coupons.find((c) => c.code === appliedCoupon && c.is_active)
    : undefined;
  const discountAmount = computeCouponDiscount(subtotal, activeCouponObj);
  const orderTotals = computeOrderTotals({
    items: cart.map((c) => ({ unit_price: c.unit_price, quantity: c.quantity })),
    discountAmount,
    taxInclusive: activeOutlet.tax_inclusive,
    cgstRate: activeOutlet.cgst_rate,
    sgstRate: activeOutlet.sgst_rate,
  });
  const cgst = orderTotals.cgst_amount;
  const sgst = orderTotals.sgst_amount;
  const grandTotal = orderTotals.total_amount;

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const found = coupons.find((c) => c.code === code && c.is_active);
    if (found) setAppliedCoupon(found.code);
  };

  const submitPosOrder = (opts: { hold?: boolean; completeNow?: boolean }) => {
    if (cart.length === 0) return;
    const tbl =
      orderType === "dine_in"
        ? tables.find((t) => t.id === effectiveTableId)
        : undefined;
    const cust = customers.find((c) => c.id === customerId);

    const isUpiDeferred = Boolean(opts.completeNow && paymentMethod === "upi");
    const created = createOrder({
      source: "pos",
      order_type: orderType,
      table_id: tbl?.id || null,
      table_number: tbl?.table_number || null,
      customer_id: cust?.id || null,
      customer_name: cust?.name || null,
      discount_amount: discountAmount,
      coupon_code: appliedCoupon,
      payment_method: paymentMethod,
      mark_paid: Boolean(opts.completeNow && !isUpiDeferred),
      is_held: Boolean(opts.hold),
      items: cart.map((c) => ({
        menu_item_id: c.menu_item_id,
        name: c.name,
        quantity: c.quantity,
        unit_price: c.unit_price,
        variant_name: c.variant_name,
        addons: c.addons,
        special_instructions: c.special_instructions,
        kot_status: opts.hold ? "pending" : "sent",
        total_price: c.unit_price * c.quantity,
      })),
    });

    if (opts.completeNow && !isUpiDeferred) {
      updateOrderStatus(created.id, "completed");
      markOrderPaid(created.id, paymentMethod);
    }

    setLastOrder(created);
    setCart([]);
    setAppliedCoupon(null);
    setCouponInput("");
    setSplitWays(1);
    if (isUpiDeferred) {
      setShowUpiModal(true);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-8.5rem)]">
      {/* LEFT: Categories */}
      <div className="lg:col-span-2 rounded-xl bg-white border border-[#e9ede7] p-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto shadow-[0_2px_4px_#1e392308]">
        <div className="hidden lg:block px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-[#8a948c]">
          Categories
        </div>
        <button
          onClick={() => setSelectedCat("all")}
          className={`px-3 py-2.5 rounded-lg text-xs font-semibold text-left shrink-0 transition ${
            selectedCat === "all"
              ? "bg-[#eaf3ec] text-[#1f694c] font-bold"
              : "bg-[#f8f9f5] text-[#59665c] hover:bg-[#f0f4ef]"
          }`}
        >
          All Items ({menuItems.filter((m) => m.is_available).length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCat(cat.id)}
            className={`px-3 py-2.5 rounded-lg text-xs font-semibold text-left shrink-0 transition ${
              selectedCat === cat.id
                ? "bg-[#eaf3ec] text-[#1f694c] font-bold"
                : "bg-[#f8f9f5] text-[#59665c] hover:bg-[#f0f4ef]"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* CENTER: Product Grid */}
      <div className="lg:col-span-6 rounded-xl bg-white border border-[#e9ede7] p-4 flex flex-col min-h-0 shadow-[0_2px_4px_#1e392308]">
        <div className="flex items-center gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8a948c] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search menu"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs text-[#202a24] focus:outline-none focus:border-[#246c4f]"
            />
          </div>
          <button
            onClick={() => setShowHeld((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#fff4e9] border border-[#f3dfc9] text-xs font-bold text-[#b77a42]"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Held ({heldOrders.length})
          </button>
        </div>

        {showHeld && heldOrders.length > 0 && (
          <div className="mb-3 p-3 rounded-xl bg-[#fff4e9] border border-[#f3dfc9] space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#b77a42]">
              Held Orders
            </div>
            {heldOrders.map((ho) => (
              <div key={ho.id} className="flex items-center justify-between text-xs text-[#202a24]">
                <span>
                  {ho.order_number} • {ho.items.length} items ({formatINR(ho.total_amount)})
                </span>
                <button
                  onClick={() => {
                    resumeHeldOrder(ho.id);
                    setShowHeld(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#246c4f] text-white font-bold"
                >
                  <PlayCircle className="w-3 h-3" /> Resume
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto pr-1">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleItemClick(item)}
              className="group text-left rounded-xl bg-[#fbfcf9] border border-[#e9ede7] hover:border-[#246c4f] overflow-hidden transition flex flex-col"
            >
              <div className="h-24 w-full bg-[#f2f5f0] overflow-hidden relative">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#8a948c]">
                    No Image
                  </div>
                )}
                <span
                  className={`absolute top-2 left-2 w-3 h-3 rounded-sm border ${
                    item.veg_type === "veg"
                      ? "border-[#246c4f] bg-[#eaf3ec]"
                      : "border-red-500 bg-red-100"
                  }`}
                />
              </div>
              <div className="p-2.5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-bold text-[#24342a] line-clamp-2">
                    {item.name}
                  </div>
                  {item.description && (
                    <div className="text-[10px] text-[#6f7b72] line-clamp-1 mt-0.5">
                      {item.description}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs font-bold text-[#1f694c] tabular-nums">
                    {formatINR(item.price)}
                  </span>
                  <span className="text-[10px] text-[#8a948c]">{item.kitchen_station}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT: Cart & Checkout */}
      <div className="lg:col-span-4 rounded-xl bg-white border border-[#e9ede7] p-4 flex flex-col min-h-0 shadow-[0_2px_4px_#1e392308]">
        {/* Order Type Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#f5f6f2] border border-[#e9ede7] mb-3">
          {(["dine_in", "takeaway", "delivery"] as OrderType[]).map((t) => (
            <button
              key={t}
              onClick={() => setOrderType(t)}
              className={`py-1.5 rounded-md text-[11px] font-bold uppercase transition ${
                orderType === t
                  ? "bg-[#246c4f] text-white"
                  : "text-[#6f7b72] hover:text-[#202a24]"
              }`}
            >
              {t.replace("_", " ")}
            </button>
          ))}
        </div>

        {/* Table & Customer */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          {orderType === "dine_in" && (
            <select
              value={effectiveTableId}
              onChange={(e) => setTableId(e.target.value)}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-1.5 text-xs text-[#202a24]"
            >
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  Table {t.table_number} ({t.status})
                </option>
              ))}
            </select>
          )}
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className={`rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-1.5 text-xs text-[#202a24] ${
              orderType !== "dine_in" ? "col-span-2" : ""
            }`}
          >
            <option value="">Walk-in Guest</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.loyalty_points} pts)
              </option>
            ))}
          </select>
        </div>

        {/* Running Table Session Banner */}
        {orderType === "dine_in" && activeTableBill && (
          <div className="mb-3 rounded-xl bg-[#eaf3ec] border border-[#dce9df] px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="font-bold text-[#1f694c] truncate">
                {activeTableBill.bill_number} • {activeTableBill.submission_count} round
                {activeTableBill.submission_count === 1 ? "" : "s"}
              </div>
              <div className="text-[11px] text-[#59665c]">
                Total {formatINR(activeTableBill.total_amount)} • Due{" "}
                <strong className="text-[#24342a]">
                  {formatINR(activeTableBill.remaining_balance)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSettleAmount(String(activeTableBill.remaining_balance || ""));
                setSettleMethod(paymentMethod);
                setSettlePayer("");
                setSettleFeedback("");
                setShowSettleModal(true);
              }}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#246c4f] text-white text-[11px] font-bold hover:bg-[#1b5b40]"
            >
              <Wallet className="w-3 h-3" /> Settle Bill
            </button>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {cart.length === 0 ? (
            <div className="h-32 flex items-center justify-center text-xs text-[#8a948c] border border-dashed border-[#dce5db] rounded-xl">
              Tap items on the left to build an order
            </div>
          ) : (
            cart.map((line) => (
              <div
                key={line.key}
                className="p-2.5 rounded-xl bg-[#fbfcf9] border border-[#e9ede7] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#24342a] truncate">
                    {line.name}
                  </div>
                  {(line.variant_name || (line.addons && line.addons.length > 0)) && (
                    <div className="text-[10px] text-[#6f7b72] truncate">
                      {line.variant_name}
                      {line.addons?.map((a) => ` + ${a.name}`).join("")}
                    </div>
                  )}
                  <div className="text-[11px] font-bold text-[#1f694c] mt-0.5">
                    {formatINR(line.unit_price * line.quantity)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() =>
                      setCart((prev) =>
                        prev
                          .map((l) =>
                            l.key === line.key ? { ...l, quantity: l.quantity - 1 } : l
                          )
                          .filter((l) => l.quantity > 0)
                      )
                    }
                    className="w-6 h-6 rounded-md bg-[#eaf3ec] text-[#1f694c] flex items-center justify-center"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-xs font-bold w-4 text-center text-[#202a24]">{line.quantity}</span>
                  <button
                    onClick={() =>
                      setCart((prev) =>
                        prev.map((l) =>
                          l.key === line.key ? { ...l, quantity: l.quantity + 1 } : l
                        )
                      )
                    }
                    className="w-6 h-6 rounded-md bg-[#eaf3ec] text-[#1f694c] flex items-center justify-center"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setCart((prev) => prev.filter((l) => l.key !== line.key))}
                    className="p-1 text-[#8a948c] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Coupon & Split */}
        <div className="pt-3 border-t border-[#edf0eb] mt-3 space-y-2.5">
          <div className="flex gap-1.5">
            <input
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="Coupon Code"
              className="flex-1 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-1.5 text-xs text-[#202a24] uppercase"
            />
            <button
              onClick={applyCoupon}
              className="px-3 py-1.5 rounded-lg bg-[#eaf3ec] text-xs font-bold text-[#1f694c] hover:bg-[#dcecdf] inline-flex items-center gap-1"
            >
              <TicketPercent className="w-3.5 h-3.5" /> Apply
            </button>
          </div>
          {coupons.some((c) => c.is_active) && (
            <div className="flex flex-wrap gap-1">
              {coupons
                .filter((c) => c.is_active)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const next = appliedCoupon === c.code ? null : c.code;
                      setAppliedCoupon(next);
                      setCouponInput(next || "");
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                      appliedCoupon === c.code
                        ? "bg-[#246c4f] border-[#246c4f] text-white"
                        : "bg-[#f8f9f5] border-[#e9ede7] text-[#1f694c] hover:border-[#246c4f]"
                    }`}
                  >
                    {c.code} (
                    {c.discount_type === "percent"
                      ? `${c.discount_value}%`
                      : `₹${c.discount_value}`}
                    )
                  </button>
                ))}
            </div>
          )}

          {/* Totals */}
          <div className="space-y-1 text-xs">
            <div className="flex justify-between text-[#6f7b72]">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#2c7957] font-semibold">
                <span>Discount ({appliedCoupon})</span>
                <span>-{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#6f7b72]">
              <span>
                GST ({activeOutlet.cgst_rate}% CGST + {activeOutlet.sgst_rate}% SGST)
              </span>
              <span>{formatINR(cgst + sgst)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-[#202a24] pt-1 border-t border-[#edf0eb]">
              <span>Grand Total</span>
              <span className="text-[#1f694c]">{formatINR(grandTotal)}</span>
            </div>
            {splitWays > 1 && (
              <div className="flex justify-between text-[11px] text-[#6f7b72]">
                <span>Split {splitWays} ways</span>
                <span>{formatINR(grandTotal / splitWays)} / person</span>
              </div>
            )}
          </div>

          {/* Payment Method & Split */}
          <div className="flex items-center gap-1.5">
            {(["upi", "cash", "card", "other"] as PaymentMethod[]).map((m) => (
              <button
                key={m}
                onClick={() => setPaymentMethod(m)}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold uppercase border transition ${
                  paymentMethod === m
                    ? "bg-[#eaf3ec] border-[#246c4f] text-[#1f694c]"
                    : "bg-[#f8f9f5] border-[#e9ede7] text-[#6f7b72]"
                }`}
              >
                {m}
              </button>
            ))}
            <button
              onClick={() => setSplitWays((s) => (s >= 4 ? 1 : s + 1))}
              title="Split Bill"
              className="px-2.5 py-1.5 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs text-[#59665c]"
            >
              <Split className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              disabled={cart.length === 0}
              onClick={() => submitPosOrder({ hold: true })}
              className="py-2.5 rounded-lg bg-white border border-[#e5eae3] text-xs font-bold text-[#59665c] disabled:opacity-40"
            >
              Hold
            </button>
            <button
              disabled={cart.length === 0}
              onClick={() => submitPosOrder({ hold: false, completeNow: false })}
              className="py-2.5 rounded-lg bg-[#fff4e9] border border-[#f3dfc9] text-[#b77a42] text-xs font-bold disabled:opacity-40"
            >
              Send KOT
            </button>
            <button
              disabled={cart.length === 0}
              onClick={() => submitPosOrder({ hold: false, completeNow: true })}
              className="py-2.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] disabled:opacity-40"
            >
              Pay & Complete
            </button>
          </div>

          {lastOrder && (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#edf6ef] border border-[#dce9df] text-[11px] text-[#2c7957]">
              <span className="flex items-center gap-1 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="font-bold font-mono text-[#176B50]">{lastOrder.order_number}</span> created
              </span>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 font-bold underline"
              >
                <Printer className="w-3 h-3" /> Print {activeOutlet.printer_width}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Variant & Add-on Modal */}
      {customizingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#e9ede7] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#202a24]">{customizingItem.name}</h3>
              <button onClick={() => setCustomizingItem(null)} className="text-[#8a948c]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {customizingItem.variants && customizingItem.variants.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-2">
                  Select Variant
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {customizingItem.variants.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVariantName(v.name)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-left ${
                        selectedVariantName === v.name
                          ? "bg-[#eaf3ec] border-[#246c4f] text-[#1f694c]"
                          : "bg-[#f8f9f5] border-[#e9ede7] text-[#59665c]"
                      }`}
                    >
                      <div>{v.name}</div>
                      <div className="text-[11px] text-[#8a948c]">
                        {v.price_delta > 0 ? `+${formatINR(v.price_delta)}` : "Base"}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customizingItem.addon_ids && customizingItem.addon_ids.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-2">
                  Add-ons
                </div>
                <div className="space-y-1.5">
                  {addons
                    .filter((a) => customizingItem.addon_ids?.includes(a.id))
                    .map((a) => {
                      const active = selectedAddonIds.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          onClick={() =>
                            setSelectedAddonIds((prev) =>
                              active ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                            )
                          }
                          className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs ${
                            active
                              ? "bg-[#eaf3ec] border-[#246c4f] text-[#1f694c] font-semibold"
                              : "bg-[#f8f9f5] border-[#e9ede7] text-[#59665c]"
                          }`}
                        >
                          <span>{a.name}</span>
                          <span>+{formatINR(a.price)}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <input
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
              placeholder="Kitchen Instructions"
              className="w-full rounded-xl bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />

            <button
              onClick={() => {
                const variantObj = customizingItem.variants?.find(
                  (v) => v.name === selectedVariantName
                );
                addToCart(
                  customizingItem,
                  selectedVariantName,
                  variantObj?.price_delta || 0,
                  selectedAddonIds,
                  itemNote
                );
                setCustomizingItem(null);
              }}
              className="w-full py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
            >
              Add to Cart
            </button>
          </div>
        </div>
      )}

      {/* Dynamic UPI QR Modal */}
      {showUpiModal && lastOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#e9ede7] p-6 text-center space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6f7b72] flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-[#246c4f]" /> Dynamic UPI QR
              </span>
              <button onClick={() => setShowUpiModal(false)} className="text-[#8a948c]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#f8f9f5] border border-[#e9ede7] p-4 rounded-xl inline-block">
              {activeOutlet.upi_id?.trim() ? (
                <QRCodeSVG
                  value={`upi://pay?pa=${encodeURIComponent(activeOutlet.upi_id.trim())}&pn=${encodeURIComponent(
                    activeOutlet.name
                  )}&am=${lastOrder.total_amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
                    lastOrder.order_number
                  )}`}
                  size={180}
                />
              ) : (
                <div className="w-[180px] h-[180px] flex flex-col items-center justify-center text-xs text-red-700 px-3 text-center gap-2">
                  <span>No UPI ID configured for {activeOutlet.name}.</span>
                  <span className="text-[11px] text-[#6f7b72]">
                    Add your Merchant UPI ID in Settings before collecting UPI payments.
                  </span>
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#8a948c]">
                AMOUNT TO PAY
              </div>
              <div className="text-2xl font-bold text-[#1f694c] mt-1">
                {formatINR(lastOrder.total_amount)}
              </div>
              <div className="text-xs text-[#6f7b72] mt-1">
                {lastOrder.order_number} • {activeOutlet.upi_id || "UPI not set"}
              </div>
            </div>
            <button
              type="button"
              disabled={!activeOutlet.upi_id?.trim()}
              onClick={() => {
                markOrderPaid(lastOrder.id, "upi");
                updateOrderStatus(lastOrder.id, "completed");
                setShowUpiModal(false);
              }}
              className="w-full h-10 rounded-xl bg-[#1f694c] text-white text-xs font-semibold hover:bg-[#18543c] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Confirm Payment Received
            </button>
            <button
              onClick={() => setShowUpiModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold"
            >
              ✓ Done
            </button>
          </div>
        </div>
      )}

      {/* Settle / Split Consolidated Table Bill Modal */}
      {showSettleModal && activeTableBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setShowSettleModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#e9ede7] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e9ede7] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#24342a]">
                  Settle Table {activeTableBill.table_number} • {activeTableBill.bill_number}
                </h3>
                <p className="text-[11px] text-[#6f7b72]">
                  {activeTableBill.submission_count} round(s) • Total{" "}
                  {formatINR(activeTableBill.total_amount)} • Paid{" "}
                  {formatINR(activeTableBill.paid_amount)} • Due{" "}
                  {formatINR(activeTableBill.remaining_balance)}
                </p>
              </div>
              <button onClick={() => setShowSettleModal(false)} className="text-[#8a948c]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {settleFeedback && (
              <div className="p-2.5 rounded-xl bg-[#eaf3ec] text-[#1f694c] text-xs font-semibold">
                {settleFeedback}
              </div>
            )}

            {activeTableBill.remaining_balance > 0 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                      Payment Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={0.01}
                      step="0.01"
                      max={activeTableBill.remaining_balance}
                      value={settleAmount}
                      onChange={(e) => setSettleAmount(e.target.value)}
                      className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                      Payer / Split Label
                    </label>
                    <input
                      value={settlePayer}
                      onChange={(e) => setSettlePayer(e.target.value)}
                      placeholder="Guest Label"
                      className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(["upi", "cash", "card", "other"] as PaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSettleMethod(m)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold uppercase border ${
                        settleMethod === m
                          ? "bg-[#eaf3ec] border-[#246c4f] text-[#1f694c]"
                          : "bg-[#f8f9f5] border-[#e9ede7] text-[#6f7b72]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const amt = Number(settleAmount || 0);
                    const res = await recordBillPayment(activeTableBill.id, {
                      amount: amt,
                      method: settleMethod,
                      payerLabel: settlePayer.trim() || undefined,
                    });
                    if (!res.ok) {
                      setSettleFeedback(res.error || "Could not record payment.");
                    } else {
                      setSettleFeedback(
                        `Recorded ${formatINR(amt)} via ${settleMethod.toUpperCase()}.`
                      );
                      setSettleAmount(String(res.bill?.remaining_balance ?? 0));
                      setSettlePayer("");
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
                >
                  Record Payment ({formatINR(Number(settleAmount || 0))})
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#e9ede7]">
              <button
                type="button"
                onClick={() =>
                  downloadConsolidatedBill(
                    activeTableBill,
                    orders.filter((o) => o.bill_id === activeTableBill.id),
                    org,
                    activeOutlet
                  )
                }
                className="flex-1 py-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] text-xs font-bold text-[#24342a]"
              >
                Download Table Bill
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await closeTableSession({
                    sessionId: activeSession?.id,
                    billId: activeTableBill.id,
                    tableId: effectiveTableId,
                    forceClose: activeTableBill.remaining_balance === 0 ? false : false,
                  });
                  if (!res.ok) {
                    setSettleFeedback(res.error || "Pay remaining balance before closing table.");
                  } else {
                    setShowSettleModal(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#24342a] text-white text-xs font-bold disabled:opacity-50"
              >
                Close &amp; Free Table
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

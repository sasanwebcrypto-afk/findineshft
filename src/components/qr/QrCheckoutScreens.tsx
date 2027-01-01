"use client";

import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Plus,
  Minus,
  Trash2,
  TicketPercent,
  CheckCircle2,
  ArrowRight,
  Lock,
  Download,
  Clock,
  ChefHat,
  BellRing,
  CreditCard,
  Smartphone,
  Banknote,
  ShieldCheck,
  Sparkles,
  X,
  RefreshCw,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import { downloadOrderInvoice } from "@/lib/invoice";
import { computeCouponDiscount, computeOrderTotals } from "@/lib/billingEngine";
import type { ReviewGreedConfig } from "@/lib/reviewGreed";
import type { SmartRecommendation } from "@/lib/qrGrowthEngine";
import type {
  Coupon,
  MenuItem,
  Order,
  OrderType,
  Organization,
  Outlet,
  PaymentMethod,
  QrBrandTheme,
  TableBill,
} from "@/types/dineos";
import type { QrCartItem, QrCustomerProfile, QrScreen } from "./QrTypes";

export function CartScreen({
  org,
  outlet,
  tableNumber,
  orderType,
  orderNotes,
  cart,
  coupons,
  appliedCoupon,
  menuItems,
  recommendations,
  onAcceptRecommendation,
  onDismissRecommendation,
  onSelectOrderType,
  onChangeOrderNotes,
  onUpdateQty,
  onRemove,
  onEditItem,
  onQuickAdd,
  onApplyCoupon,
  onPlaceOrder,
  onNavigate,
}: {
  org: Organization;
  outlet: Outlet;
  tableNumber: string;
  orderType: OrderType;
  orderNotes: string;
  cart: QrCartItem[];
  coupons: Coupon[];
  appliedCoupon: string | null;
  menuItems: MenuItem[];
  recommendations?: SmartRecommendation[];
  onAcceptRecommendation?: (rec: SmartRecommendation) => void;
  onDismissRecommendation?: (rec: SmartRecommendation) => void;
  onSelectOrderType: (t: OrderType) => void;
  onChangeOrderNotes: (notes: string) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onEditItem: (line: QrCartItem) => void;
  onQuickAdd: (item: MenuItem) => void;
  onApplyCoupon: (code: string | null) => void;
  onProceedCheckout?: () => void;
  onPlaceOrder: () => void;
  onNavigate: (s: QrScreen) => void;
}) {
  const [placing, setPlacing] = useState(false);
  const cpn = coupons.find((c) => c.code === appliedCoupon && c.is_active);
  const rawSub = cart.reduce((s, c) => s + c.unit_price * c.quantity, 0);
  const discount = computeCouponDiscount(rawSub, cpn);
  const totals = computeOrderTotals({
    items: cart.map((c) => ({ unit_price: c.unit_price, quantity: c.quantity })),
    discountAmount: discount,
    taxInclusive: outlet.tax_inclusive,
    cgstRate: outlet.cgst_rate,
    sgstRate: outlet.sgst_rate,
  });
  const subtotal = totals.subtotal;
  const gst = totals.cgst_amount + totals.sgst_amount + totals.igst_amount;
  const total = totals.total_amount;

  const fallbackUpsells = menuItems
    .filter((m) => m.is_available && !cart.some((c) => c.menu_item_id === m.id))
    .slice(0, 4);

  const handleDownloadBill = () => {
    const now = new Date().toISOString();
    const draftOrder: Order = {
      id: `bill-preview-${tableNumber}`,
      organization_id: org.id,
      outlet_id: outlet.id,
      order_number: `BILL-${tableNumber}`,
      source: "qr",
      order_type: orderType,
      table_number: orderType === "dine_in" ? tableNumber : null,
      customer_name: orderType === "dine_in" ? `Table ${tableNumber}` : "Takeaway Guest",
      status: "new",
      subtotal,
      discount_amount: discount,
      coupon_code: appliedCoupon,
      cgst_amount: totals.cgst_amount,
      sgst_amount: totals.sgst_amount,
      igst_amount: 0,
      total_amount: total,
      payment_status: "unpaid",
      payment_method: "cash",
      special_instructions: orderNotes || undefined,
      items: cart.map((c, idx) => ({
        id: `ci-${idx}`,
        order_id: "preview",
        menu_item_id: c.menu_item_id,
        name: c.name,
        quantity: c.quantity,
        unit_price: c.unit_price,
        variant_name: c.variant_name,
        addons: c.addons,
        special_instructions: c.special_instructions,
        kot_status: "pending",
        total_price: c.unit_price * c.quantity,
      })),
      created_at: now,
      updated_at: now,
    };
    downloadOrderInvoice(draftOrder, org, outlet);
  };

  if (cart.length === 0) {
    return (
      <div className="h-full min-h-0 overflow-hidden flex flex-col items-center justify-center p-6 text-center gap-3">
        <div className="text-lg font-bold text-[#17211D]">Your cart is empty</div>
        <p className="text-xs text-[#748078] max-w-xs">
          Explore {org.name}&apos;s menu to add dishes and beverages.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="min-h-[44px] px-6 rounded-xl bg-[#176B50] text-white text-xs font-bold"
        >
          Browse Menu
        </button>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col p-3 gap-2">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#17211D]">Your Order ({cart.length})</h2>
          <p className="text-[11px] text-[#748078]">
            {org.name} • Table {tableNumber}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="px-3 py-1.5 rounded-xl bg-[#E6F1EC] text-[#176B50] text-xs font-bold"
        >
          + Add more
        </button>
      </div>

      {/* Horizontal Swipeable Cart Items (No vertical scroll) */}
      <div className="flex-1 min-h-0 flex gap-2 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden py-0.5">
        {cart.map((c) => (
          <div
            key={c.key}
            className={`${
              cart.length > 1 ? "w-[82%]" : "w-full"
            } shrink-0 snap-start rounded-2xl bg-white border border-[#E4E8E5] p-3 flex flex-col justify-between gap-2 shadow-xs`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {c.image_url && (
                <img
                  src={c.image_url}
                  alt={c.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-1">
                  <div className="text-xs font-bold text-[#17211D] truncate">{c.name}</div>
                  <button
                    type="button"
                    onClick={() => onRemove(c.key)}
                    aria-label={`Remove ${c.name}`}
                    className="text-[#748078] hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {c.variant_name && (
                  <div className="text-[10px] text-[#748078] truncate">{c.variant_name}</div>
                )}
                {c.addons.length > 0 && (
                  <div className="text-[10px] text-[#176B50] truncate">
                    + {c.addons.map((a) => a.name).join(", ")}
                  </div>
                )}
                {c.special_instructions && (
                  <div className="text-[10px] italic text-[#C49A5A] truncate">
                    &ldquo;{c.special_instructions}&rdquo;
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1.5 border-t border-[#E4E8E5]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#176B50]">
                  {formatINR(c.unit_price * c.quantity)}
                </span>
                <button
                  type="button"
                  onClick={() => onEditItem(c)}
                  className="text-[10px] font-semibold underline text-[#748078]"
                >
                  Edit
                </button>
              </div>
              <div className="flex items-center gap-1.5 bg-[#F6F7F5] rounded-xl px-1.5 py-0.5 border border-[#E4E8E5]">
                <button
                  type="button"
                  onClick={() => onUpdateQty(c.key, -1)}
                  className="w-7 h-7 rounded-lg bg-white flex items-center justify-center"
                  aria-label="Decrease"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs font-bold w-4 text-center">{c.quantity}</span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(c.key, 1)}
                  className="w-7 h-7 rounded-lg bg-white flex items-center justify-center"
                  aria-label="Increase"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Compact Contextual Upsells */}
      {((recommendations && recommendations.length > 0) || fallbackUpsells.length > 0) && (
        <div className="shrink-0 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#748078] flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#C49A5A]" /> Complete Your Meal
          </div>
          <div className="flex gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden">
            {recommendations && recommendations.length > 0
              ? recommendations.map((rec) => (
                  <div
                    key={rec.item.id}
                    className="w-48 shrink-0 rounded-xl bg-white border border-[#E4E8E5] px-2.5 py-1.5 flex items-center justify-between gap-2 relative"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">{rec.item.name}</div>
                      <div className="text-[10px] font-bold text-[#176B50]">
                        {formatINR(rec.item.price)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onAcceptRecommendation
                            ? onAcceptRecommendation(rec)
                            : onQuickAdd(rec.item)
                        }
                        className="px-2 py-1 rounded-lg bg-[#176B50] text-white text-[10px] font-bold"
                      >
                        + Add
                      </button>
                      {onDismissRecommendation && (
                        <button
                          type="button"
                          onClick={() => onDismissRecommendation(rec)}
                          aria-label={`Dismiss ${rec.item.name}`}
                          className="w-5 h-5 rounded-full bg-[#F6F7F5] flex items-center justify-center text-[#748078]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              : fallbackUpsells.map((u) => (
                  <div
                    key={u.id}
                    className="w-40 shrink-0 rounded-xl bg-white border border-[#E4E8E5] px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">{u.name}</div>
                      <div className="text-[10px] font-bold text-[#176B50]">
                        {formatINR(u.price)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickAdd(u)}
                      className="px-2 py-1 rounded-lg bg-[#E6F1EC] text-[#176B50] text-[10px] font-bold shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                ))}
          </div>
        </div>
      )}

      {/* Dine-In / Takeaway + Instructions + Coupon */}
      <div className="shrink-0 rounded-2xl bg-white border border-[#E4E8E5] p-2.5 space-y-2">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectOrderType("dine_in")}
            className={`py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 transition ${
              orderType === "dine_in"
                ? "bg-[#176B50] border-[#176B50] text-white"
                : "bg-[#F6F7F5] border-[#E4E8E5] text-[#17211D]"
            }`}
          >
            <Lock className="w-3 h-3" /> Dine In • T{tableNumber}
          </button>
          <button
            type="button"
            onClick={() => onSelectOrderType("takeaway")}
            className={`py-1.5 px-2.5 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 transition ${
              orderType === "takeaway"
                ? "bg-[#176B50] border-[#176B50] text-white"
                : "bg-[#F6F7F5] border-[#E4E8E5] text-[#17211D]"
            }`}
          >
            Takeaway
          </button>
        </div>

        <div className="flex gap-2 items-center">
          <input
            value={orderNotes}
            onChange={(e) => onChangeOrderNotes(e.target.value)}
            placeholder="Order instructions (optional)"
            className="flex-1 rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] px-3 py-1.5 text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
          />
          {appliedCoupon ? (
            <button
              type="button"
              onClick={() => onApplyCoupon(null)}
              className="px-2.5 py-1.5 rounded-xl bg-red-50 text-red-600 text-[11px] font-bold shrink-0"
            >
              {appliedCoupon} ✕
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate("coupons")}
              className="px-2.5 py-1.5 rounded-xl bg-[#E6F1EC] text-[#176B50] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
            >
              <TicketPercent className="w-3.5 h-3.5" /> Offers
            </button>
          )}
        </div>
      </div>

      {/* Compact Bill Summary + Download Bill */}
      <div className="shrink-0 rounded-2xl bg-white border border-[#E4E8E5] px-3 py-2 text-xs space-y-1">
        <div className="flex items-center justify-between text-[11px] text-[#748078]">
          <span>
            Subtotal {formatINR(subtotal)}
            {discount > 0 ? ` - ${formatINR(discount)}` : ""} + GST {formatINR(gst)}
          </span>
          <button
            type="button"
            onClick={handleDownloadBill}
            className="inline-flex items-center gap-1 text-[#176B50] font-bold underline"
          >
            <Download className="w-3 h-3" /> Bill
          </button>
        </div>
        <div className="flex items-center justify-between text-sm font-bold text-[#17211D]">
          <span>Total Payable</span>
          <span className="text-[#176B50]">{formatINR(total)}</span>
        </div>
      </div>

      {/* Direct Place Order CTA */}
      <button
        type="button"
        disabled={placing}
        onClick={() => {
          setPlacing(true);
          onPlaceOrder();
          setTimeout(() => setPlacing(false), 600);
        }}
        className="shrink-0 w-full min-h-[46px] rounded-2xl bg-[#176B50] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg disabled:opacity-60 active:scale-[0.99] transition"
      >
        {placing ? "SENDING TO KITCHEN..." : `PLACE ORDER • ${formatINR(total)}`}
        <ArrowRight className="w-4 h-4 text-[#C49A5A]" />
      </button>
    </div>
  );
}

export function OrderTypeScreen({
  orderType,
  tableNumber,
  onSelectOrderType,
  onNext,
}: {
  orderType: OrderType;
  tableNumber: string;
  onSelectOrderType: (t: OrderType) => void;
  onNext: () => void;
}) {
  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-4 gap-3">
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-[#17211D]">Select Order Type</h2>
        <button
          type="button"
          onClick={() => onSelectOrderType("dine_in")}
          className={`w-full text-left p-4 rounded-2xl border transition ${
            orderType === "dine_in"
              ? "bg-[#E6F1EC] border-[#176B50]"
              : "bg-white border-[#E4E8E5]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#176B50]">Dine In</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#176B50] text-white text-[10px] font-bold">
              <Lock className="w-3 h-3" /> Table {tableNumber}
            </span>
          </div>
          <p className="text-xs text-[#748078] mt-1">
            Served directly to Table {tableNumber}.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectOrderType("takeaway")}
          className={`w-full text-left p-4 rounded-2xl border transition ${
            orderType === "takeaway"
              ? "bg-[#E6F1EC] border-[#176B50]"
              : "bg-white border-[#E4E8E5]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#176B50]">Takeaway</span>
            <span className="text-[11px] font-semibold text-[#C49A5A]">Pickup Counter</span>
          </div>
          <p className="text-xs text-[#748078] mt-1">
            Collect your packed order from the counter.
          </p>
        </button>
      </div>

      <button
        type="button"
        onClick={onNext}
        className="w-full min-h-[46px] rounded-2xl bg-[#176B50] text-white text-xs font-bold flex items-center justify-center gap-2"
      >
        Continue <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}

export function CustomerInfoScreen({
  customer,
  tableNumber,
  orderType,
  onSaveCustomer,
  onNext,
}: {
  customer: QrCustomerProfile;
  tableNumber: string;
  orderType: OrderType;
  onSaveCustomer: (c: QrCustomerProfile) => void;
  onNext: () => void;
}) {
  const [notes, setNotes] = useState(customer.order_notes || "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCustomer({ ...customer, order_notes: notes });
    onNext();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-4 gap-3"
    >
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-[#17211D]">Order Details</h2>
          <p className="text-xs text-[#748078]">
            Confirm your table number and add any kitchen instructions.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl bg-white border border-[#E4E8E5] p-4">
          <div className="px-3.5 py-2.5 rounded-xl bg-[#E6F1EC] text-xs font-bold text-[#176B50] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              {orderType === "dine_in" ? "Table Number" : "Order Mode"}
            </span>
            <span>{orderType === "dine_in" ? `Table ${tableNumber}` : "Takeaway"}</span>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#748078] mb-1">
              Order Instructions (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter any special cooking instructions"
              className="w-full rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] px-3 py-2 text-xs text-[#17211D]"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        className="w-full min-h-[46px] rounded-2xl bg-[#176B50] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg"
      >
        Place Order <ArrowRight className="w-4 h-4 text-[#C49A5A]" />
      </button>
    </form>
  );
}

export function CouponsScreen({
  coupons,
  subtotal,
  appliedCoupon,
  reviewOffer,
  onApply,
  onBack,
}: {
  coupons: Coupon[];
  subtotal: number;
  appliedCoupon: string | null;
  reviewOffer?: ReviewGreedConfig | null;
  onApply: (code: string) => void;
  onBack: () => void;
}) {
  const [manual, setManual] = useState("");
  const [msg, setMsg] = useState("");

  const tryApply = (code: string) => {
    const clean = code.trim().toUpperCase();
    const found = coupons.find((c) => c.code === clean && c.is_active);
    if (!found) {
      setMsg("Invalid or expired coupon code.");
      return;
    }
    if (subtotal < found.min_order_amount) {
      setMsg(`Minimum order of ${formatINR(found.min_order_amount)} required.`);
      return;
    }
    setMsg("");
    onApply(found.code);
    onBack();
  };

  const activeCoupons = coupons.filter((c) => c.is_active);

  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col p-3.5 gap-3">
      <div className="shrink-0">
        <h2 className="text-lg font-bold text-[#17211D]">Offers &amp; Coupons</h2>
      </div>

      <div className="shrink-0 flex gap-2">
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="Enter promo code"
          className="flex-1 rounded-xl bg-white border border-[#E4E8E5] px-3.5 py-2.5 text-xs uppercase"
        />
        <button
          type="button"
          onClick={() => tryApply(manual)}
          className="px-4 py-2.5 rounded-xl bg-[#176B50] text-white text-xs font-bold"
        >
          Apply
        </button>
      </div>

      {msg && <div className="shrink-0 text-xs text-red-600 font-semibold">{msg}</div>}

      {reviewOffer && (
        <div className="shrink-0 rounded-2xl bg-[#E6F1EC] border border-[#176B50]/25 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded-full bg-[#176B50] text-white text-[10px] font-bold uppercase">
              Google Review Reward
            </span>
            <span className="text-xs font-mono font-bold text-[#176B50]">
              {reviewOffer.coupon_code}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#17211D] truncate">
              {reviewOffer.headline}
            </span>
            <button
              type="button"
              onClick={() => tryApply(reviewOffer.coupon_code)}
              className="px-3 py-1.5 rounded-xl bg-[#176B50] text-white text-xs font-bold shrink-0"
            >
              {appliedCoupon === reviewOffer.coupon_code.toUpperCase() ? "Applied" : "Apply"}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
        {activeCoupons.length === 0 ? (
          <div className="w-full rounded-2xl bg-white border border-[#E4E8E5] p-6 flex items-center justify-center text-xs text-[#748078]">
            No active coupons right now.
          </div>
        ) : (
          activeCoupons.map((c) => (
            <div
              key={c.id}
              className="w-[76%] shrink-0 snap-start rounded-2xl bg-white border border-[#E4E8E5] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="text-sm font-bold text-[#176B50]">{c.code}</div>
                <div className="text-xs text-[#748078] mt-1">
                  {c.discount_type === "percent"
                    ? `${c.discount_value}% OFF`
                    : `${formatINR(c.discount_value)} OFF`}{" "}
                  • Min order {formatINR(c.min_order_amount)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => tryApply(c.code)}
                className="w-full min-h-[40px] rounded-xl bg-[#E6F1EC] text-[#176B50] text-xs font-bold"
              >
                {appliedCoupon === c.code ? "Applied ✓" : "Apply Coupon"}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function PaymentScreen({
  subtotal,
  discount,
  cgst,
  sgst,
  total,
  tableNumber,
  orderType,
  orgId,
  tenantCode,
  qrToken,
  customer,
  onSaveCustomer,
  theme,
  idempotencyKey,
  onLogEvent,
  onPlaceOrder,
}: {
  subtotal: number;
  discount: number;
  cgst: number;
  sgst: number;
  total: number;
  tableNumber: string;
  orderType: OrderType;
  orgId?: string;
  tenantCode?: string;
  qrToken?: string;
  customer: QrCustomerProfile;
  onSaveCustomer?: (c: QrCustomerProfile) => void;
  theme?: QrBrandTheme;
  idempotencyKey?: string;
  onLogEvent?: (type: "payment_attempt" | "payment_failed") => void;
  onPlaceOrder: (method: PaymentMethod, paymentTxId?: string) => void;
}) {
  const enableCounter = theme?.enable_pay_at_counter !== false;
  const enableUpi = theme?.enable_upi_now !== false;
  const [method, setMethod] = useState<PaymentMethod>(enableCounter ? "cash" : "upi");
  const [status, setStatus] = useState<"idle" | "processing" | "awaiting_upi" | "failed">("idle");
  const [guestName, setGuestName] = useState(customer.name || "");
  const [guestPhone, setGuestPhone] = useState(customer.phone || "");
  const [upiConfig, setUpiConfig] = useState<{
    enabled: boolean;
    upi_vpa: string;
    merchant_name: string;
  } | null>(null);
  const [youpiTx, setYoupiTx] = useState<{
    id: string;
    upi_uri: string;
    upi_vpa: string;
    merchant_name: string;
    youpi_checkout_url?: string;
  } | null>(null);
  const [utr, setUtr] = useState("");
  const [upiError, setUpiError] = useState("");

  useEffect(() => {
    fetch(
      `/api/payments/config?public=1&qr_token=${encodeURIComponent(
        qrToken || ""
      )}&org_id=${encodeURIComponent(orgId || "")}&tenant_code=${encodeURIComponent(
        tenantCode || ""
      )}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.found && d.config?.enabled && d.config?.upi_vpa) {
          setUpiConfig(d.config);
        }
      })
      .catch(() => {});
  }, [qrToken, orgId, tenantCode]);

  const syncOptionalGuest = () => {
    if (
      onSaveCustomer &&
      (guestName.trim() !== customer.name || guestPhone.trim() !== customer.phone)
    ) {
      onSaveCustomer({ ...customer, name: guestName.trim(), phone: guestPhone.trim() });
    }
  };

  const handlePay = async () => {
    syncOptionalGuest();
    setUpiError("");
    onLogEvent?.("payment_attempt");

    if (method === "upi") {
      if (!upiConfig) {
        setUpiError("Restaurant UPI ID is not configured yet. Please use Pay at Counter.");
        setStatus("failed");
        onLogEvent?.("payment_failed");
        return;
      }
      setStatus("processing");
      try {
        const res = await fetch("/api/payments/youpi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: total,
            org_id: orgId,
            tenant_code: tenantCode,
            qr_token: qrToken,
            customer_name: guestName.trim() || customer.name || "QR Guest",
            customer_phone: guestPhone.trim() || customer.phone || "",
            idempotency_key: idempotencyKey ? `upi_${idempotencyKey}` : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.ok || !data.transaction) {
          setUpiError(data?.error || "Could not start UPI session.");
          setStatus("failed");
          onLogEvent?.("payment_failed");
          return;
        }
        setYoupiTx(data.transaction);
        setStatus("awaiting_upi");
      } catch {
        setUpiError("Network error starting UPI payment. Retry or pay at counter.");
        setStatus("failed");
        onLogEvent?.("payment_failed");
      }
      return;
    }

    setStatus("processing");
    onPlaceOrder(method);
    setStatus("idle");
  };

  const handleConfirmUpiPaid = async () => {
    if (!youpiTx) return;
    setUpiError("");
    if (utr.trim().length < 6) {
      setUpiError("Please enter your UPI Transaction ID / UTR (at least 6 characters).");
      return;
    }
    setStatus("processing");
    await fetch("/api/payments/youpi", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: youpiTx.id, utr: utr.trim() }),
    }).catch(() => {});
    onPlaceOrder("upi", youpiTx.id);
    setStatus("idle");
  };

  const handleMarkUpiFailed = async () => {
    onLogEvent?.("payment_failed");
    if (youpiTx) {
      await fetch("/api/payments/youpi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: youpiTx.id, status: "FAILED" }),
      }).catch(() => {});
    }
    setYoupiTx(null);
    setStatus("failed");
    setUpiError("UPI payment did not complete. Retry or switch to Pay at Counter.");
  };

  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-3.5 gap-2">
      <div className="shrink-0 flex items-center justify-between">
        <h2 className="text-base font-bold text-[#17211D]">Checkout</h2>
        <span className="text-[11px] font-bold text-[#176B50]">
          {orderType === "dine_in" ? `Table ${tableNumber}` : "Takeaway"}
        </span>
      </div>

      <div className="shrink-0 rounded-2xl bg-white border border-[#E4E8E5] p-3 space-y-1 text-xs">
        <div className="flex justify-between text-[#748078]">
          <span>Subtotal</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-emerald-700 font-semibold">
            <span>Discount</span>
            <span>-{formatINR(discount)}</span>
          </div>
        )}
        <div className="flex justify-between text-[#748078]">
          <span>GST</span>
          <span>{formatINR(cgst + sgst)}</span>
        </div>
        <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-[#E4E8E5]">
          <span>Payable</span>
          <span className="text-[#176B50]">{formatINR(total)}</span>
        </div>
      </div>

      <div className="shrink-0 grid grid-cols-2 gap-2">
        <input
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          placeholder="Name (optional)"
          className="rounded-xl bg-white border border-[#E4E8E5] px-3 py-2 text-xs"
        />
        <input
          type="tel"
          value={guestPhone}
          onChange={(e) => setGuestPhone(e.target.value)}
          placeholder="Phone (optional)"
          className="rounded-xl bg-white border border-[#E4E8E5] px-3 py-2 text-xs"
        />
      </div>

      {upiError && (
        <div className="shrink-0 p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-700 font-semibold flex items-center justify-between gap-2">
          <span className="truncate">{upiError}</span>
          {status === "failed" && enableCounter && (
            <button
              type="button"
              onClick={() => {
                setStatus("idle");
                setUpiError("");
                onPlaceOrder("cash");
              }}
              className="px-2.5 py-1 rounded-lg bg-[#176B50] text-white shrink-0"
            >
              Pay at Counter
            </button>
          )}
        </div>
      )}

      {status === "awaiting_upi" && youpiTx ? (
        <div className="flex-1 min-h-0 rounded-2xl bg-white border border-[#E4E8E5] p-3 flex flex-col items-center justify-between text-center">
          <div className="inline-block p-2 rounded-xl border border-[#E4E8E5]">
            <QRCodeSVG value={youpiTx.upi_uri} size={116} />
          </div>
          <div className="w-full space-y-1.5">
            <input
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="Enter 12-digit UTR reference"
              className="w-full rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] px-3 py-2 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleConfirmUpiPaid}
              className="w-full min-h-[42px] rounded-xl bg-[#176B50] text-white text-xs font-bold"
            >
              Confirm Paid &amp; Send to Kitchen
            </button>
            <button
              type="button"
              onClick={handleMarkUpiFailed}
              className="w-full text-[11px] font-semibold text-red-600 underline"
            >
              Switch to Pay at Counter
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <div className="space-y-1.5">
            {[
              ...(enableCounter
                ? [
                    {
                      key: "cash" as const,
                      label: "Pay at Counter / Add to Table Bill",
                      icon: Banknote,
                    },
                  ]
                : []),
              ...(enableUpi
                ? [
                    {
                      key: "upi" as const,
                      label: upiConfig
                        ? `Pay Now with UPI (${upiConfig.upi_vpa})`
                        : "Pay Now with UPI",
                      icon: Smartphone,
                    },
                  ]
                : []),
              ...(enableCounter
                ? [
                    {
                      key: "card" as const,
                      label: "Card at Counter",
                      icon: CreditCard,
                    },
                  ]
                : []),
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMethod(opt.key)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                    method === opt.key
                      ? "bg-[#E6F1EC] border-[#176B50] text-[#176B50]"
                      : "bg-white border-[#E4E8E5] text-[#17211D]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    {opt.label}
                  </span>
                  {method === opt.key && <CheckCircle2 className="w-4 h-4" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[#748078] justify-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#176B50]" /> Secured Checkout · Table {tableNumber}
          </div>

          <button
            type="button"
            disabled={status === "processing"}
            onClick={handlePay}
            className="w-full min-h-[46px] rounded-2xl bg-[#176B50] text-white text-xs font-bold shadow-lg disabled:opacity-60"
          >
            {status === "processing"
              ? "Sending Order..."
              : method === "upi"
              ? `Pay ${formatINR(total)} via UPI`
              : `Confirm Order (${formatINR(total)})`}
          </button>
        </div>
      )}
    </div>
  );
}

export function ConfirmationScreen({
  order,
  bill,
  restaurantName,
  onDownloadBill,
  onViewBill,
  onTrack,
  onBackHome,
}: {
  order: Order;
  bill?: TableBill | null;
  restaurantName: string;
  onDownloadBill?: () => void;
  onViewBill?: () => void;
  onTrack: () => void;
  onBackHome: () => void;
}) {
  const steps = [
    { key: "placed", label: "Sent to Kitchen (KOT)", icon: Clock },
    { key: "preparing", label: "Chef Preparing", icon: ChefHat },
    { key: "ready", label: "Ready — Waiter Notified", icon: BellRing },
    { key: "completed", label: "Served & Completed", icon: CheckCircle2 },
  ];

  const activeIdx =
    order.status === "completed" || order.status === "served"
      ? 3
      : order.status === "ready"
      ? 2
      : order.status === "preparing" || order.status === "accepted"
      ? 1
      : 0;

  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-3.5 gap-2.5">
      {/* Top Done Header */}
      <div className="shrink-0 text-center space-y-1">
        <div className="w-11 h-11 rounded-full bg-[#E6F1EC] text-[#176B50] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-[#17211D]">Order is Done!</h2>
        <p className="text-[11px] text-[#748078]">
          Sent to {restaurantName}&apos;s kitchen (KOT). Live status updates below.
        </p>
      </div>

      {/* Live Order Status Tracker */}
      <div className="rounded-2xl bg-white border border-[#E4E8E5] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
            Live Order Tracking
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#E6F1EC] text-[#176B50] text-[10px] font-bold uppercase">
            {order.status === "new" ? "Sent to KOT" : order.status}
          </span>
        </div>

        <div className="space-y-2">
          {steps.map((st, idx) => {
            const Icon = st.icon;
            const done = idx <= activeIdx;
            const current = idx === activeIdx;
            return (
              <div key={st.key} className="flex items-center gap-2.5">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    done
                      ? "bg-[#176B50] text-white"
                      : "bg-[#F6F7F5] border border-[#E4E8E5] text-[#748078]"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                </div>
                <div
                  className={`text-xs ${
                    current
                      ? "font-bold text-[#176B50]"
                      : done
                      ? "font-semibold text-[#17211D]"
                      : "text-[#748078]"
                  }`}
                >
                  {st.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Order & Bill Summary */}
      <div className="rounded-2xl bg-white border border-[#E4E8E5] p-3 space-y-1 text-xs">
        <div className="flex justify-between">
          <span className="text-[#748078]">Order Number</span>
          <strong className="text-[#176B50]">{order.order_number}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-[#748078]">Type</span>
          <strong>
            {order.order_type === "dine_in"
              ? `Dine-In • Table ${order.table_number}`
              : "Takeaway"}
          </strong>
        </div>
        <div className="flex justify-between pt-1.5 border-t border-[#E4E8E5]">
          <span className="text-[#748078]">
            {bill ? `Running Table Total (${bill.bill_number})` : "Total Bill"}
          </span>
          <strong className="text-[#176B50]">
            {formatINR(bill ? bill.total_amount : order.total_amount)}
          </strong>
        </div>
      </div>

      {/* Actions */}
      <div className="shrink-0 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onTrack}
          className="min-h-[42px] rounded-xl bg-[#176B50] text-white text-xs font-bold"
        >
          Live Tracker
        </button>
        {onDownloadBill ? (
          <button
            type="button"
            onClick={onDownloadBill}
            className="min-h-[42px] rounded-xl bg-[#E6F1EC] text-[#176B50] text-xs font-bold inline-flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Download Bill
          </button>
        ) : (
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[42px] rounded-xl bg-[#E6F1EC] text-[#176B50] text-xs font-bold"
          >
            Order More
          </button>
        )}
        {onViewBill && bill && (
          <button
            type="button"
            onClick={onViewBill}
            className="min-h-[40px] rounded-xl bg-white border border-[#E4E8E5] text-[#176B50] text-xs font-bold"
          >
            Table Bill ({formatINR(bill.total_amount)})
          </button>
        )}
        <button
          type="button"
          onClick={onBackHome}
          className={`min-h-[40px] rounded-xl bg-white border border-[#E4E8E5] text-[#17211D] text-xs font-bold ${
            onViewBill && bill ? "" : "col-span-2"
          }`}
        >
          Order More Items
        </button>
      </div>
    </div>
  );
}

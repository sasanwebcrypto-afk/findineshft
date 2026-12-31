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
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import { downloadOrderInvoice } from "@/lib/invoice";
import type { ReviewGreedConfig } from "@/lib/reviewGreed";
import type {
  Coupon,
  MenuItem,
  Order,
  OrderType,
  Organization,
  Outlet,
  PaymentMethod,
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
  onSelectOrderType: (t: OrderType) => void;
  onChangeOrderNotes: (notes: string) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onEditItem: (line: QrCartItem) => void;
  onQuickAdd: (item: MenuItem) => void;
  onApplyCoupon: (code: string | null) => void;
  onPlaceOrder: () => void;
  onNavigate: (s: QrScreen) => void;
}) {
  const [placing, setPlacing] = useState(false);
  const subtotal = cart.reduce((s, c) => s + c.unit_price * c.quantity, 0);
  const cpn = coupons.find((c) => c.code === appliedCoupon && c.is_active);
  const discount =
    cpn && subtotal >= cpn.min_order_amount
      ? cpn.discount_type === "percent"
        ? Math.min((subtotal * cpn.discount_value) / 100, cpn.max_discount || 9999)
        : cpn.discount_value
      : 0;
  const taxable = Math.max(0, subtotal - discount);
  const gst = outlet.tax_inclusive
    ? 0
    : Number(((taxable * (outlet.cgst_rate + outlet.sgst_rate)) / 100).toFixed(2));
  const total = Number((taxable + gst).toFixed(2));

  const upsells = menuItems
    .filter((m) => m.is_available && !cart.some((c) => c.menu_item_id === m.id))
    .slice(0, 3);

  const handleDownloadBill = () => {
    const now = new Date().toISOString();
    const cgst = outlet.tax_inclusive
      ? 0
      : Number(((taxable * outlet.cgst_rate) / 100).toFixed(2));
    const sgst = outlet.tax_inclusive
      ? 0
      : Number(((taxable * outlet.sgst_rate) / 100).toFixed(2));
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
      cgst_amount: cgst,
      sgst_amount: sgst,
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
      <div className="p-6 text-center space-y-4 mt-10">
        <div
          className="text-xl font-bold text-[#27332B]"
          style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
        >
          Your cart is empty
        </div>
        <p className="text-xs text-[#27332B]/65">
          Explore {org.name}&apos;s menu to add dishes and handcrafted beverages.
        </p>
        <button
          onClick={() => onNavigate("home")}
          className="px-6 py-3 rounded-xl bg-[#214A35] text-white text-xs font-bold"
        >
          Browse Menu
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2
            className="text-xl font-bold"
            style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
          >
            Your Order
          </h2>
          <p className="text-xs text-[#27332B]/60">
            {org.name} • Table {tableNumber}
          </p>
        </div>
        <button
          onClick={() => onNavigate("home")}
          className="text-xs font-bold text-[#214A35] underline"
        >
          + Add more
        </button>
      </div>

      <div className="space-y-2.5">
        {cart.map((c) => (
          <div
            key={c.key}
            className="p-3 rounded-2xl bg-white border border-[#EAE7DE] flex items-start justify-between gap-3"
          >
            <div className="flex gap-3 min-w-0">
              {c.image_url && (
                <img
                  src={c.image_url}
                  alt={c.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold">{c.name}</div>
                {c.variant_name && (
                  <div className="text-[11px] text-[#27332B]/65">{c.variant_name}</div>
                )}
                {c.addons.length > 0 && (
                  <div className="text-[11px] text-[#214A35]">
                    + {c.addons.map((a) => a.name).join(", ")}
                  </div>
                )}
                {c.special_instructions && (
                  <div className="text-[10px] italic text-[#C49A5A] mt-0.5">
                    &ldquo;{c.special_instructions}&rdquo;
                  </div>
                )}
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-xs font-bold text-[#214A35]">
                    {formatINR(c.unit_price * c.quantity)}
                  </span>
                  <button
                    onClick={() => onEditItem(c)}
                    className="text-[10px] font-semibold underline text-[#27332B]/70"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="flex items-center gap-1.5 bg-[#F8F6F0] rounded-lg px-1.5 py-1 border border-[#EAE7DE]">
                <button onClick={() => onUpdateQty(c.key, -1)} className="p-1">
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs font-bold w-4 text-center">{c.quantity}</span>
                <button onClick={() => onUpdateQty(c.key, 1)} className="p-1">
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <button
                onClick={() => onRemove(c.key)}
                className="text-[#27332B]/40 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Complementary Pairings */}
      {upsells.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60">
            Suggested Pairings
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {upsells.map((u) => (
              <div
                key={u.id}
                className="w-40 shrink-0 rounded-xl bg-white border border-[#EAE7DE] p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">{u.name}</div>
                  <div className="text-[10px] text-[#214A35] font-bold">
                    {formatINR(u.price)}
                  </div>
                </div>
                <button
                  onClick={() => onQuickAdd(u)}
                  className="px-2 py-1 rounded-lg bg-[#E8EFE5] text-[#214A35] text-[10px] font-bold"
                >
                  + Add
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coupon Row */}
      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs">
          <TicketPercent className="w-4 h-4 text-[#C49A5A]" />
          {appliedCoupon ? (
            <span className="font-bold text-[#214A35]">
              {appliedCoupon} applied (-{formatINR(discount)})
            </span>
          ) : (
            <span className="font-semibold">Apply a promo coupon</span>
          )}
        </div>
        {appliedCoupon ? (
          <button
            onClick={() => onApplyCoupon(null)}
            className="text-xs font-bold text-red-600"
          >
            Remove
          </button>
        ) : (
          <button
            onClick={() => onNavigate("coupons")}
            className="text-xs font-bold text-[#214A35] underline"
          >
            View Offers
          </button>
        )}
      </div>

      {/* Dine-In / Takeaway Selector Directly on Cart */}
      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-3.5 space-y-3">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60">
          Order Type
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSelectOrderType("dine_in")}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
              orderType === "dine_in"
                ? "bg-[#214A35] border-[#214A35] text-white"
                : "bg-[#F8F6F0] border-[#EAE7DE] text-[#27332B]"
            }`}
          >
            <Lock className="w-3 h-3" /> Dine In • T{tableNumber}
          </button>
          <button
            type="button"
            onClick={() => onSelectOrderType("takeaway")}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
              orderType === "takeaway"
                ? "bg-[#214A35] border-[#214A35] text-white"
                : "bg-[#F8F6F0] border-[#EAE7DE] text-[#27332B]"
            }`}
          >
            Takeaway
          </button>
        </div>

        {orderType === "dine_in" && (
          <div className="px-3 py-2 rounded-xl bg-[#E8EFE5] text-xs font-bold text-[#214A35] flex items-center justify-between">
            <span>Table Number</span>
            <span>Table {tableNumber}</span>
          </div>
        )}

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60 mb-1">
            Order Instructions (Optional)
          </label>
          <textarea
            rows={2}
            value={orderNotes}
            onChange={(e) => onChangeOrderNotes(e.target.value)}
            placeholder="Order Instructions"
            className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-2 text-xs text-[#27332B]"
          />
        </div>
      </div>

      {/* Bill Summary + Download Bill */}
      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-2 text-xs">
        <div className="flex items-center justify-between pb-1.5 border-b border-[#EAE7DE]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#27332B]/70">
            Bill Summary
          </span>
          <button
            type="button"
            onClick={handleDownloadBill}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8EFE5] text-[#214A35] text-[11px] font-bold hover:bg-[#dce8d7] transition"
          >
            <Download className="w-3 h-3" /> Download Bill
          </button>
        </div>
        <div className="flex justify-between text-[#27332B]/70">
          <span>Item Subtotal</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-[#214A35] font-semibold">
            <span>Coupon Discount</span>
            <span>-{formatINR(discount)}</span>
          </div>
        )}
        <div className="flex justify-between text-[#27332B]/70">
          <span>GST ({outlet.cgst_rate + outlet.sgst_rate}%)</span>
          <span>{formatINR(gst)}</span>
        </div>
        <div className="flex justify-between text-sm font-bold pt-2 border-t border-[#EAE7DE]">
          <span>Total Bill</span>
          <span className="text-[#214A35]">{formatINR(total)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          disabled={placing}
          onClick={() => {
            setPlacing(true);
            onPlaceOrder();
            setTimeout(() => setPlacing(false), 400);
          }}
          className="w-full py-3.5 rounded-2xl bg-[#214A35] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
        >
          {placing ? "SENDING TO KITCHEN..." : `PLACE ORDER • ${formatINR(total)}`}{" "}
          <ArrowRight className="w-4 h-4 text-[#C49A5A]" />
        </button>
      </div>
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
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Select Order Type
      </h2>

      <button
        onClick={() => onSelectOrderType("dine_in")}
        className={`w-full text-left p-4 rounded-2xl border transition ${
          orderType === "dine_in"
            ? "bg-[#E8EFE5] border-[#214A35]"
            : "bg-white border-[#EAE7DE]"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-[#214A35]">Dine In</span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#214A35] text-white text-[10px] font-bold">
            <Lock className="w-3 h-3" /> Table {tableNumber}
          </span>
        </div>
        <p className="text-xs text-[#27332B]/70 mt-1">
          Served directly to your scanned table ({tableNumber}). Table is locked to this QR code.
        </p>
      </button>

      <button
        onClick={() => onSelectOrderType("takeaway")}
        className={`w-full text-left p-4 rounded-2xl border transition ${
          orderType === "takeaway"
            ? "bg-[#E8EFE5] border-[#214A35]"
            : "bg-white border-[#EAE7DE]"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-[#214A35]">Takeaway</span>
          <span className="text-[11px] font-semibold text-[#C49A5A]">Est. 12 mins</span>
        </div>
        <p className="text-xs text-[#27332B]/70 mt-1">
          Collect your freshly packed order from the pickup counter.
        </p>
      </button>

      <button
        onClick={onNext}
        className="w-full py-3.5 rounded-2xl bg-[#214A35] text-white text-xs font-bold flex items-center justify-center gap-2"
      >
        Continue to Details <ArrowRight className="w-4 h-4" />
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
    <form onSubmit={handleSubmit} className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Order Details
      </h2>
      <p className="text-xs text-[#27332B]/65">
        Confirm your table number and add any special kitchen instructions.
      </p>

      <div className="space-y-3 rounded-2xl bg-white border border-[#EAE7DE] p-4">
        <div className="px-3.5 py-3 rounded-xl bg-[#E8EFE5] text-xs font-bold text-[#214A35] flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            {orderType === "dine_in" ? "Table Number" : "Order Mode"}
          </span>
          <span>{orderType === "dine_in" ? `Table ${tableNumber}` : "Takeaway"}</span>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60 mb-1.5">
            Order Instructions (Optional)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Order Instructions"
            className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3.5 py-2.5 text-xs text-[#27332B]"
          />
        </div>
      </div>

      <button
        type="submit"
        className="w-full py-3.5 rounded-2xl bg-[#214A35] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg"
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

  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Offers &amp; Coupons
      </h2>

      <div className="flex gap-2">
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="Promo Code"
          className="flex-1 rounded-xl bg-white border border-[#EAE7DE] px-3.5 py-2.5 text-xs uppercase"
        />
        <button
          onClick={() => tryApply(manual)}
          className="px-4 py-2.5 rounded-xl bg-[#214A35] text-white text-xs font-bold"
        >
          Apply
        </button>
      </div>

      {msg && (
        <div className="text-xs text-red-600 font-semibold">{msg}</div>
      )}

      {reviewOffer && (
        <div className="rounded-2xl bg-[#E8EFE5] border border-[#214A35]/30 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#214A35] text-white text-[10px] font-bold uppercase tracking-wider">
              Google Review Reward Unlocked
            </span>
            <span className="text-xs font-mono font-bold text-[#214A35]">
              {reviewOffer.coupon_code}
            </span>
          </div>
          <div className="text-sm font-bold text-[#27332B]">{reviewOffer.headline}</div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#27332B]/75">
              {reviewOffer.discount_type === "percent"
                ? `${reviewOffer.discount_value}% OFF`
                : `${formatINR(reviewOffer.discount_value)} OFF`}{" "}
              • Min order {formatINR(reviewOffer.min_order_amount)}
            </span>
            <button
              onClick={() => tryApply(reviewOffer.coupon_code)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                appliedCoupon === reviewOffer.coupon_code.toUpperCase()
                  ? "bg-[#193A29] text-white"
                  : "bg-[#214A35] text-white"
              }`}
            >
              {appliedCoupon === reviewOffer.coupon_code.toUpperCase() ? "Applied" : "Apply Offer"}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {coupons
          .filter((c) => c.is_active)
          .map((c) => (
            <div
              key={c.id}
              className="rounded-2xl bg-white border border-[#EAE7DE] p-4 flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold text-[#214A35]">{c.code}</div>
                <div className="text-xs text-[#27332B]/70 mt-0.5">
                  {c.discount_type === "percent"
                    ? `${c.discount_value}% OFF`
                    : `${formatINR(c.discount_value)} OFF`}{" "}
                  • Min order {formatINR(c.min_order_amount)}
                </div>
              </div>
              <button
                onClick={() => tryApply(c.code)}
                className="px-3.5 py-1.5 rounded-xl bg-[#E8EFE5] text-[#214A35] text-xs font-bold"
              >
                {appliedCoupon === c.code ? "Applied ✓" : "Apply"}
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}

export function PaymentScreen({
  total,
  orgId,
  tenantCode,
  qrToken,
  customerName,
  customerPhone,
  onPlaceOrder,
}: {
  total: number;
  orgId?: string;
  tenantCode?: string;
  qrToken?: string;
  customerName?: string;
  customerPhone?: string;
  onPlaceOrder: (method: PaymentMethod) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [status, setStatus] = useState<"idle" | "processing" | "awaiting_upi">("idle");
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

  const handlePay = async () => {
    setUpiError("");
    if (method === "upi") {
      if (!upiConfig) {
        setUpiError("Restaurant has not connected YouPI-PG UPI yet. Please select Pay at Counter.");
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
            customer_name: customerName,
            customer_phone: customerPhone,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.ok || !data.transaction) {
          setUpiError(data?.error || "Could not start YouPI-PG UPI session.");
          setStatus("idle");
          return;
        }
        setYoupiTx(data.transaction);
        setStatus("awaiting_upi");
      } catch {
        setUpiError("Network error starting UPI payment.");
        setStatus("idle");
      }
      return;
    }

    setStatus("processing");
    setTimeout(() => {
      onPlaceOrder(method);
      setStatus("idle");
    }, 350);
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
    onPlaceOrder("upi");
    setStatus("idle");
  };

  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Checkout &amp; Payment
      </h2>

      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 flex items-center justify-between">
        <span className="text-xs font-semibold text-[#27332B]/70">Final Payable</span>
        <span className="text-xl font-bold text-[#214A35]">{formatINR(total)}</span>
      </div>

      <div className="rounded-2xl bg-[#E8EFE5]/70 border border-[#214A35]/15 px-3.5 py-2.5 text-[11px] text-[#214A35] font-semibold">
        Payment in this mobile app is optional — you can pay now via UPI or choose Pay Later at Counter.
      </div>

      {upiError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {upiError}
        </div>
      )}

      {status === "awaiting_upi" && youpiTx ? (
        <div className="rounded-2xl bg-white border border-[#214A35]/30 p-5 space-y-4 text-center shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-[#214A35]">
            YouPI-PG Direct UPI Checkout
          </div>
          <div className="inline-block p-3 rounded-2xl bg-white border border-[#EAE7DE]">
            <QRCodeSVG value={youpiTx.upi_uri} size={172} />
          </div>
          <div className="text-xs text-[#27332B]/80">
            Paying <strong>{formatINR(total)}</strong> to{" "}
            <strong>{youpiTx.merchant_name}</strong> ({youpiTx.upi_vpa})
          </div>

          <a
            href={youpiTx.upi_uri}
            className="block w-full py-3 rounded-xl bg-[#214A35] text-white text-xs font-bold text-center"
          >
            Open UPI App (GPay / PhonePe / Paytm)
          </a>

          {youpiTx.youpi_checkout_url && (
            <a
              href={youpiTx.youpi_checkout_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full py-2.5 rounded-xl bg-[#E8EFE5] text-[#214A35] text-xs font-bold text-center"
            >
              Open YouPI-PG Checkout Portal
            </a>
          )}

          <div className="text-left space-y-1.5 pt-2 border-t border-[#EAE7DE]">
            <label className="block text-[10px] font-bold uppercase text-[#27332B]/65">
              Enter 12-Digit UPI Reference / UTR *
            </label>
            <input
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="UTR Reference"
              className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3.5 py-2.5 text-base text-[#27332B] font-mono"
            />
          </div>

          <button
            onClick={handleConfirmUpiPaid}
            className="w-full py-3.5 rounded-2xl bg-[#176B50] text-white text-sm font-bold shadow-lg"
          >
            Confirm Paid &amp; Send Order to Kitchen
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {[
              {
                key: "cash" as const,
                label: "Pay Later / Cash at Counter (Optional)",
                icon: Banknote,
              },
              {
                key: "upi" as const,
                label: upiConfig
                  ? `UPI Now via YouPI-PG (${upiConfig.upi_vpa})`
                  : "UPI Now (YouPI-PG — Optional)",
                icon: Smartphone,
              },
              { key: "card" as const, label: "Card at Counter (Pay Later)", icon: CreditCard },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.key}
                  onClick={() => setMethod(opt.key)}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between text-xs font-bold ${
                    method === opt.key
                      ? "bg-[#E8EFE5] border-[#214A35] text-[#214A35]"
                      : "bg-white border-[#EAE7DE] text-[#27332B]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {opt.label}
                  </span>
                  {method === opt.key && <CheckCircle2 className="w-4 h-4" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#27332B]/60 justify-center">
            <ShieldCheck className="w-4 h-4 text-[#214A35]" /> Powered by YouPI-PG Direct UPI
          </div>

          <button
            disabled={status === "processing"}
            onClick={handlePay}
            className="w-full py-4 rounded-2xl bg-[#214A35] text-white text-sm font-bold shadow-lg disabled:opacity-60"
          >
            {status === "processing"
              ? "Preparing Checkout..."
              : method === "upi"
              ? `Pay ${formatINR(total)} via YouPI-PG UPI`
              : `Place Order (${formatINR(total)})`}
          </button>
        </>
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
    { key: "placed", label: "Order Sent to Kitchen (KOT)", icon: Clock },
    { key: "preparing", label: "Chef Preparing Your Order", icon: ChefHat },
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
    <div className="p-5 text-center space-y-5 mt-4">
      <div className="w-16 h-16 rounded-full bg-[#E8EFE5] text-[#214A35] flex items-center justify-center mx-auto">
        <CheckCircle2 className="w-9 h-9" />
      </div>
      <div>
        <h2
          className="text-2xl font-bold text-[#27332B]"
          style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
        >
          Order is Done!
        </h2>
        <p className="text-xs text-[#27332B]/70 mt-1">
          Sent directly to {restaurantName}&apos;s kitchen display (KOT). Our waiter will be notified as soon as it&apos;s ready.
        </p>
      </div>

      {/* Live Order Status Tracker */}
      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-3 text-left">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#214A35]">
            Live Order Status
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E8EFE5] text-[#214A35] text-[10px] font-bold uppercase">
            {order.status === "new" ? "Sent to KOT" : order.status}
          </span>
        </div>

        <div className="space-y-2.5">
          {steps.map((st, idx) => {
            const Icon = st.icon;
            const done = idx <= activeIdx;
            const current = idx === activeIdx;
            return (
              <div key={st.key} className="flex items-center gap-3">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    done
                      ? "bg-[#214A35] text-white"
                      : "bg-[#F8F6F0] border border-[#EAE7DE] text-[#27332B]/35"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div
                  className={`text-xs ${
                    current
                      ? "font-bold text-[#214A35]"
                      : done
                      ? "font-semibold text-[#27332B]"
                      : "text-[#27332B]/45"
                  }`}
                >
                  {st.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-2 text-xs text-left">
        <div className="flex justify-between">
          <span className="text-[#27332B]/60">Order Number</span>
          <strong className="text-[#214A35]">
            {order.order_number}
            {order.submission_number && order.submission_number > 1 ? ` (Round #${order.submission_number})` : ""}
          </strong>
        </div>
        {bill && (
          <div className="flex justify-between">
            <span className="text-[#27332B]/60">Active Table Bill</span>
            <strong className="text-[#214A35]">
              {bill.bill_number} ({bill.submission_count} round{bill.submission_count === 1 ? "" : "s"})
            </strong>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-[#27332B]/60">Type</span>
          <strong>
            {order.order_type === "dine_in"
              ? `Dine-In • Table ${order.table_number}`
              : "Takeaway"}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-[#27332B]/60">This Order</span>
          <strong>{formatINR(order.total_amount)}</strong>
        </div>
        {bill && (
          <div className="flex justify-between pt-2 border-t border-[#EAE7DE]">
            <span className="text-[#27332B]/60">Running Table Total</span>
            <strong className="text-[#214A35]">{formatINR(bill.total_amount)}</strong>
          </div>
        )}
        {!bill && (
          <div className="flex justify-between pt-2 border-t border-[#EAE7DE]">
            <span className="text-[#27332B]/60">Total Bill</span>
            <strong className="text-[#214A35]">{formatINR(order.total_amount)}</strong>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        <button
          onClick={onTrack}
          className="w-full py-3.5 rounded-2xl bg-[#214A35] text-white text-xs font-bold"
        >
          Track Live Order Status
        </button>
        {onViewBill && bill && (
          <button
            onClick={onViewBill}
            className="w-full py-3 rounded-2xl bg-white border border-[#214A35]/30 text-[#214A35] text-xs font-bold"
          >
            View Consolidated Table Bill ({formatINR(bill.total_amount)})
          </button>
        )}
        {onDownloadBill && (
          <button
            onClick={onDownloadBill}
            className="w-full py-3 rounded-2xl bg-[#E8EFE5] text-[#214A35] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Download Bill
          </button>
        )}
        <button
          onClick={onBackHome}
          className="w-full py-3 rounded-2xl bg-white border border-[#EAE7DE] text-xs font-bold"
        >
          Order More Items
        </button>
      </div>
    </div>
  );
}

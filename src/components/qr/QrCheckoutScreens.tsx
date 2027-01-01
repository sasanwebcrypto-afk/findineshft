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
  X,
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
  onPlaceOrder: () => void | Promise<void>;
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
        <div className="text-base font-semibold text-[#27332B]">Your cart is empty</div>
        <p className="text-xs text-[#27332B]/65 max-w-xs">
          Explore {org.name}&apos;s menu to add dishes and beverages.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="min-h-[44px] px-6 rounded-lg bg-[#214A35] hover:bg-[#193A29] text-white text-xs font-semibold transition-colors duration-150"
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
        <h2 className="text-base font-bold text-[#27332B]">Your Order ({cart.length})</h2>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="px-3 py-1.5 rounded-lg bg-white border border-[#EAE7DE] text-[#27332B] text-xs font-semibold hover:bg-[#E8EFE5] transition-colors duration-150"
        >
          Add more
        </button>
      </div>

      {/* Horizontal Compact Cart Items */}
      <div className="shrink-0 flex gap-2 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden py-0.5">
        {cart.map((c) => (
          <div
            key={c.key}
            className="w-[68%] shrink-0 snap-start rounded-xl bg-white border border-[#EAE7DE] p-2.5 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-start gap-2 min-w-0">
              {c.image_url && (
                <img
                  src={c.image_url}
                  alt={c.name}
                  className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[#E8EFE5]"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-1">
                  <div className="text-[11px] font-semibold text-[#27332B] truncate">{c.name}</div>
                  <button
                    type="button"
                    onClick={() => onRemove(c.key)}
                    aria-label={`Remove ${c.name}`}
                    className="text-[#27332B]/65 hover:text-[#27332B] shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {c.variant_name && (
                  <div className="text-[10px] text-[#27332B]/65 truncate">{c.variant_name}</div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[#EAE7DE]">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold font-mono tabular-nums text-[#27332B]">
                  {formatINR(c.unit_price * c.quantity)}
                </span>
                <button
                  type="button"
                  onClick={() => onEditItem(c)}
                  className="text-[10px] font-medium underline text-[#27332B]/65"
                >
                  Edit
                </button>
              </div>
              <div className="flex items-center gap-1 bg-[#E8EFE5] rounded-lg px-1 py-0.5 border border-[#EAE7DE]">
                <button
                  type="button"
                  onClick={() => onUpdateQty(c.key, -1)}
                  className="w-6 h-6 rounded bg-white flex items-center justify-center"
                  aria-label="Decrease"
                >
                  <Minus className="w-2.5 h-2.5" />
                </button>
                <span className="text-[11px] font-bold font-mono w-3.5 text-center">
                  {c.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(c.key, 1)}
                  className="w-6 h-6 rounded bg-white flex items-center justify-center"
                  aria-label="Increase"
                >
                  <Plus className="w-2.5 h-2.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Spacer so bottom controls stay anchored cleanly */}
      <div className="flex-1 min-h-0" />

      {/* Dine-In / Takeaway + Instructions + Coupon */}
      <div className="shrink-0 rounded-xl bg-white border border-[#EAE7DE] p-2.5 space-y-2">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectOrderType("dine_in")}
            className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border flex items-center justify-center gap-1 transition-colors duration-150 ${
              orderType === "dine_in"
                ? "bg-[#214A35] border-[#214A35] text-white"
                : "bg-[#F8F6F0] border-[#EAE7DE] text-[#27332B]"
            }`}
          >
            <Lock className="w-3 h-3" /> Dine In (T{tableNumber})
          </button>
          <button
            type="button"
            onClick={() => onSelectOrderType("takeaway")}
            className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border flex items-center justify-center gap-1 transition-colors duration-150 ${
              orderType === "takeaway"
                ? "bg-[#214A35] border-[#214A35] text-white"
                : "bg-[#F8F6F0] border-[#EAE7DE] text-[#27332B]"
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
            className="flex-1 rounded-lg bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-1.5 text-xs text-[#27332B] focus:outline-2 focus:outline-[#214A35]"
          />
          {appliedCoupon ? (
            <button
              type="button"
              onClick={() => onApplyCoupon(null)}
              className="px-2.5 py-1.5 rounded-lg bg-[#E8EFE5] border border-[#EAE7DE] text-[#27332B] text-[11px] font-semibold shrink-0"
            >
              {appliedCoupon} ✕
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate("coupons")}
              className="px-2.5 py-1.5 rounded-lg bg-[#E8EFE5] border border-[#EAE7DE] text-[#27332B] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <TicketPercent className="w-3.5 h-3.5" /> Offers
            </button>
          )}
        </div>
      </div>

      {/* Compact Bill Summary + Download Bill */}
      <div className="shrink-0 rounded-xl bg-white border border-[#EAE7DE] px-3 py-2 text-xs space-y-1">
        <div className="flex items-center justify-between text-[11px] text-[#27332B]/65">
          <span className="font-mono tabular-nums">
            Subtotal {formatINR(subtotal)}
            {discount > 0 ? ` - ${formatINR(discount)}` : ""} + GST {formatINR(gst)}
          </span>
          <button
            type="button"
            onClick={handleDownloadBill}
            className="inline-flex items-center gap-1 text-[#27332B] font-semibold underline"
          >
            <Download className="w-3 h-3" /> Bill
          </button>
        </div>
        <div className="flex items-center justify-between text-sm font-bold text-[#27332B]">
          <span>Total Payable</span>
          <span className="font-mono tabular-nums">{formatINR(total)}</span>
        </div>
      </div>

      {/* Direct Place Order CTA */}
      <button
        type="button"
        disabled={placing}
        onClick={async () => {
          if (placing) return;
          setPlacing(true);
          try {
            await onPlaceOrder();
          } finally {
            setPlacing(false);
          }
        }}
        className="shrink-0 w-full min-h-[46px] rounded-lg bg-[#214A35] hover:bg-[#193A29] text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors duration-150"
      >
        {placing ? "Sending to Kitchen..." : `Place Order (${formatINR(total)})`}
        <ArrowRight className="w-4 h-4" />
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
        <h2 className="text-lg font-bold text-[#27332B]">Select Order Type</h2>
        <button
          type="button"
          onClick={() => onSelectOrderType("dine_in")}
          className={`w-full text-left p-4 rounded-xl border transition-colors duration-150 ${
            orderType === "dine_in"
              ? "bg-[#E8EFE5] border-[#214A35]"
              : "bg-white border-[#EAE7DE]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#27332B]">Dine In</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#214A35] text-white text-[10px] font-semibold font-mono">
              <Lock className="w-3 h-3" /> Table {tableNumber}
            </span>
          </div>
          <p className="text-xs text-[#27332B]/65 mt-1">
            Served directly to Table {tableNumber}.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectOrderType("takeaway")}
          className={`w-full text-left p-4 rounded-xl border transition-colors duration-150 ${
            orderType === "takeaway"
              ? "bg-[#E8EFE5] border-[#214A35]"
              : "bg-white border-[#EAE7DE]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#27332B]">Takeaway</span>
            <span className="text-[11px] font-medium text-[#27332B]/65">Pickup Counter</span>
          </div>
          <p className="text-xs text-[#27332B]/65 mt-1">
            Collect your packed order from the counter.
          </p>
        </button>
      </div>

      <button
        type="button"
        onClick={onNext}
        className="w-full min-h-[46px] rounded-lg bg-[#214A35] hover:bg-[#193A29] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors duration-150"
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
          <h2 className="text-lg font-bold text-[#27332B]">Order Details</h2>
          <p className="text-xs text-[#27332B]/65">
            Confirm your table number and add any kitchen instructions.
          </p>
        </div>

        <div className="space-y-3 rounded-xl bg-white border border-[#EAE7DE] p-4">
          <div className="px-3.5 py-2.5 rounded-lg bg-[#E8EFE5] text-xs font-semibold text-[#27332B] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#27332B]/65" />
              {orderType === "dine_in" ? "Table Number" : "Order Mode"}
            </span>
            <span className="font-mono">
              {orderType === "dine_in" ? `Table ${tableNumber}` : "Takeaway"}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#27332B]/80 mb-1">
              Order Instructions (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter any special cooking instructions"
              className="w-full rounded-lg bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-2 text-xs text-[#27332B]"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        className="w-full min-h-[46px] rounded-lg bg-[#214A35] hover:bg-[#193A29] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors duration-150"
      >
        Place Order <ArrowRight className="w-4 h-4" />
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
      <h2 className="text-base font-bold text-[#27332B] shrink-0">Offers &amp; Coupons</h2>

      <div className="shrink-0 flex gap-2">
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="Enter promo code"
          className="flex-1 rounded-lg bg-white border border-[#EAE7DE] px-3.5 py-2.5 text-xs uppercase"
        />
        <button
          type="button"
          onClick={() => tryApply(manual)}
          className="px-4 py-2.5 rounded-lg bg-[#214A35] text-white text-xs font-semibold"
        >
          Apply
        </button>
      </div>

      {msg && <div className="shrink-0 text-xs text-[#27332B] font-medium">{msg}</div>}

      {reviewOffer && (
        <div className="shrink-0 rounded-xl bg-white border border-[#214A35] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#27332B]">
              Google Review Reward
            </span>
            <span className="text-xs font-mono font-bold text-[#27332B]">
              {reviewOffer.coupon_code}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#27332B]/65 truncate">{reviewOffer.headline}</span>
            <button
              type="button"
              onClick={() => tryApply(reviewOffer.coupon_code)}
              className="px-3 py-1.5 rounded-lg bg-[#214A35] text-white text-xs font-semibold shrink-0"
            >
              {appliedCoupon === reviewOffer.coupon_code.toUpperCase() ? "Applied" : "Apply"}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
        {activeCoupons.length === 0 ? (
          <div className="w-full rounded-xl bg-white border border-[#EAE7DE] p-6 flex items-center justify-center text-xs text-[#27332B]/65">
            No active coupons right now.
          </div>
        ) : (
          activeCoupons.map((c) => (
            <div
              key={c.id}
              className="w-[76%] shrink-0 snap-start rounded-xl bg-white border border-[#EAE7DE] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="text-sm font-bold font-mono text-[#27332B]">{c.code}</div>
                <div className="text-xs text-[#27332B]/65 mt-1">
                  {c.discount_type === "percent"
                    ? `${c.discount_value}% OFF`
                    : `${formatINR(c.discount_value)} OFF`}{" "}
                  (Min {formatINR(c.min_order_amount)})
                </div>
              </div>
              <button
                type="button"
                onClick={() => tryApply(c.code)}
                className="w-full min-h-[40px] rounded-lg bg-[#214A35] text-white text-xs font-semibold"
              >
                {appliedCoupon === c.code ? "Applied" : "Apply Coupon"}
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
        <h2 className="text-base font-bold text-[#27332B]">Checkout</h2>
        <span className="text-[11px] font-mono text-[#27332B]/65">
          {orderType === "dine_in" ? `Table ${tableNumber}` : "Takeaway"}
        </span>
      </div>

      <div className="shrink-0 rounded-xl bg-white border border-[#EAE7DE] p-3 space-y-1 text-xs">
        <div className="flex justify-between text-[#27332B]/65">
          <span>Subtotal</span>
          <span className="font-mono">{formatINR(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-[#27332B] font-semibold">
            <span>Discount</span>
            <span className="font-mono">-{formatINR(discount)}</span>
          </div>
        )}
        <div className="flex justify-between text-[#27332B]/65">
          <span>GST</span>
          <span className="font-mono">{formatINR(cgst + sgst)}</span>
        </div>
        <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-[#EAE7DE]">
          <span>Payable</span>
          <span className="font-mono text-[#27332B]">{formatINR(total)}</span>
        </div>
      </div>

      <div className="shrink-0 grid grid-cols-2 gap-2">
        <input
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          placeholder="Name (optional)"
          className="rounded-lg bg-white border border-[#EAE7DE] px-3 py-2 text-xs"
        />
        <input
          type="tel"
          value={guestPhone}
          onChange={(e) => setGuestPhone(e.target.value)}
          placeholder="Phone (optional)"
          className="rounded-lg bg-white border border-[#EAE7DE] px-3 py-2 text-xs"
        />
      </div>

      {upiError && (
        <div className="shrink-0 p-2.5 rounded-lg bg-[#E8EFE5] border border-[#EAE7DE] text-[11px] text-[#27332B] font-medium flex items-center justify-between gap-2">
          <span className="truncate">{upiError}</span>
          {status === "failed" && enableCounter && (
            <button
              type="button"
              onClick={() => {
                setStatus("idle");
                setUpiError("");
                onPlaceOrder("cash");
              }}
              className="px-2.5 py-1 rounded bg-[#214A35] text-white shrink-0"
            >
              Pay at Counter
            </button>
          )}
        </div>
      )}

      {status === "awaiting_upi" && youpiTx ? (
        <div className="flex-1 min-h-0 rounded-xl bg-white border border-[#EAE7DE] p-3 flex flex-col items-center justify-between text-center">
          <div className="inline-block p-2 rounded-lg border border-[#EAE7DE]">
            <QRCodeSVG value={youpiTx.upi_uri} size={116} />
          </div>
          <div className="w-full space-y-1.5">
            <input
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="Enter 12-digit UTR reference"
              className="w-full rounded-lg bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-2 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleConfirmUpiPaid}
              className="w-full min-h-[42px] rounded-lg bg-[#214A35] text-white text-xs font-semibold"
            >
              Confirm Paid &amp; Send to Kitchen
            </button>
            <button
              type="button"
              onClick={handleMarkUpiFailed}
              className="w-full text-[11px] font-medium text-[#27332B]/65 underline"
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
                  className={`w-full px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs font-semibold ${
                    method === opt.key
                      ? "bg-[#214A35] border-[#214A35] text-white"
                      : "bg-white border-[#EAE7DE] text-[#27332B]"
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

          <div className="flex items-center gap-1.5 text-[11px] text-[#27332B]/65 justify-center">
            <ShieldCheck className="w-3.5 h-3.5" /> Secured Checkout (Table {tableNumber})
          </div>

          <button
            type="button"
            disabled={status === "processing"}
            onClick={handlePay}
            className="w-full min-h-[46px] rounded-lg bg-[#214A35] hover:bg-[#193A29] text-white text-xs font-semibold disabled:opacity-60 transition-colors duration-150"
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
  onDownloadBill,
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
  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-4 gap-3">
      {/* Top Done Header */}
      <div className="shrink-0 text-center space-y-2 pt-4">
        <div className="w-12 h-12 rounded-lg bg-[#214A35] text-white flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-[#27332B]">Order is Done</h2>
      </div>

      {/* Order & Bill Summary */}
      <div className="rounded-xl bg-white border border-[#EAE7DE] p-4 space-y-2 text-xs my-auto">
        <div className="flex justify-between">
          <span className="text-[#27332B]/65">Order Number</span>
          <strong className="font-mono text-[#176B50]">{order.order_number}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-[#27332B]/65">Type</span>
          <strong>
            {order.order_type === "dine_in"
              ? `Dine-In (Table ${order.table_number})`
              : "Takeaway"}
          </strong>
        </div>
        <div className="flex justify-between pt-1.5 border-t border-[#EAE7DE]">
          <span className="text-[#27332B]/65">
            {bill ? `Table Total (${bill.bill_number})` : "Total Bill"}
          </span>
          <strong className="font-mono text-[#27332B]">
            {formatINR(bill ? bill.total_amount : order.total_amount)}
          </strong>
        </div>
      </div>

      {/* Monochrome Actions */}
      <div className="shrink-0 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onTrack}
          className="min-h-[42px] rounded-lg bg-[#214A35] text-white text-xs font-semibold"
        >
          Live Tracker
        </button>
        {onDownloadBill ? (
          <button
            type="button"
            onClick={onDownloadBill}
            className="min-h-[42px] rounded-lg bg-white border border-[#EAE7DE] text-[#27332B] text-xs font-semibold inline-flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Download Bill
          </button>
        ) : (
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[42px] rounded-lg bg-white border border-[#EAE7DE] text-[#27332B] text-xs font-semibold"
          >
            Order More
          </button>
        )}
        <button
          type="button"
          onClick={onBackHome}
          className="col-span-2 min-h-[40px] rounded-lg bg-white border border-[#EAE7DE] text-[#27332B] text-xs font-semibold"
        >
          Order More Items
        </button>
      </div>
    </div>
  );
}

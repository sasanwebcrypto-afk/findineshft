/**
 * Findine 2.0 Unified Money, Tax, State Machine & Table-Session Billing Engine
 *
 * All monetary math uses integer paise internally (`Math.round(rupees * 100)`)
 * to guarantee zero IEEE-754 floating-point drift across submissions, splits, and GST.
 */

import type {
  BillPaymentRecord,
  BillStatus,
  Coupon,
  Order,
  OrderItem,
  OrderStatus,
  Outlet,
  PaymentMethod,
  TableBill,
  TableSession,
  TableSessionStatus,
} from "@/types/dineos";

// ─── Integer-Paise Money Arithmetic ─────────────────────────────────────────

export function toPaise(amount: number | string | null | undefined): number {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return Number((Math.round(paise) / 100).toFixed(2));
}

export function addMoney(...amounts: (number | string | null | undefined)[]): number {
  let sum = 0;
  for (const a of amounts) sum += toPaise(a);
  return fromPaise(sum);
}

export function subMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export function mulMoney(unitAmount: number, quantity: number): number {
  const qty = Math.max(0, Number(quantity) || 0);
  return fromPaise(Math.round(toPaise(unitAmount) * qty));
}

export function pctMoney(baseAmount: number, ratePercent: number): number {
  const baseP = Math.max(0, toPaise(baseAmount));
  const rate = Math.max(0, Number(ratePercent) || 0);
  return fromPaise(Math.round((baseP * rate) / 100));
}

// ─── Controlled KDS / Order State Machine ───────────────────────────────────

const VALID_ORDER_TRANSITIONS: Record<OrderStatus, Set<OrderStatus>> = {
  new: new Set<OrderStatus>(["accepted", "preparing", "ready", "completed", "cancelled"]),
  accepted: new Set<OrderStatus>(["preparing", "ready", "served", "completed", "cancelled"]),
  preparing: new Set<OrderStatus>(["ready", "served", "completed", "cancelled"]),
  ready: new Set<OrderStatus>(["served", "completed", "cancelled"]),
  served: new Set<OrderStatus>(["completed", "refunded"]),
  completed: new Set<OrderStatus>(["refunded"]),
  cancelled: new Set<OrderStatus>([]),
  refunded: new Set<OrderStatus>([]),
};

export function canTransitionOrderStatus(
  fromStatus: OrderStatus | string,
  toStatus: OrderStatus | string
): boolean {
  if (fromStatus === toStatus) return true;
  const allowed = VALID_ORDER_TRANSITIONS[fromStatus as OrderStatus];
  if (!allowed) return false;
  return allowed.has(toStatus as OrderStatus);
}

export function nextKotToOrderStatus(
  currentOrderStatus: OrderStatus,
  kotStatus: "new" | "preparing" | "ready"
): OrderStatus {
  if (
    currentOrderStatus === "completed" ||
    currentOrderStatus === "served" ||
    currentOrderStatus === "cancelled" ||
    currentOrderStatus === "refunded"
  ) {
    return currentOrderStatus;
  }
  if (kotStatus === "ready" && canTransitionOrderStatus(currentOrderStatus, "ready")) {
    return "ready";
  }
  if (
    kotStatus === "preparing" &&
    (currentOrderStatus === "new" || currentOrderStatus === "accepted") &&
    canTransitionOrderStatus(currentOrderStatus, "preparing")
  ) {
    return "preparing";
  }
  return currentOrderStatus;
}

// ─── Tax, Discount & Order Submission Pricing (Integer Paise) ───────────────

export function computeCouponDiscount(
  subtotal: number,
  coupon?: Partial<Coupon> | null
): number {
  if (!coupon || coupon.is_active === false) return 0;
  const subP = Math.max(0, toPaise(subtotal));
  const minP = Math.max(0, toPaise(coupon.min_order_amount));
  if (subP < minP) return 0;
  const val = Math.max(0, Number(coupon.discount_value || 0));
  let discP = 0;
  if (coupon.discount_type === "percent") {
    discP = Math.round((subP * Math.min(100, val)) / 100);
  } else {
    discP = toPaise(val);
  }
  const maxCapP = toPaise(coupon.max_discount);
  if (maxCapP > 0 && discP > maxCapP) discP = maxCapP;
  return fromPaise(Math.min(subP, Math.max(0, discP)));
}

export function computeOrderTotals(params: {
  items: Pick<OrderItem, "unit_price" | "quantity">[];
  discountAmount?: number;
  cgstRate?: number;
  sgstRate?: number;
  igstRate?: number;
  taxInclusive?: boolean;
}): {
  subtotal: number;
  discount_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_amount: number;
} {
  let subtotalP = 0;
  for (const it of params.items) {
    const qty = Math.max(1, Math.round(Number(it.quantity) || 1));
    subtotalP += Math.max(0, toPaise(it.unit_price)) * qty;
  }
  const discP = Math.min(subtotalP, Math.max(0, toPaise(params.discountAmount)));
  const taxableP = Math.max(0, subtotalP - discP);
  const inclusive = Boolean(params.taxInclusive);
  const cgstP = inclusive
    ? 0
    : Math.round((taxableP * Math.max(0, Number(params.cgstRate ?? 0))) / 100);
  const sgstP = inclusive
    ? 0
    : Math.round((taxableP * Math.max(0, Number(params.sgstRate ?? 0))) / 100);
  const igstP = inclusive
    ? 0
    : Math.round((taxableP * Math.max(0, Number(params.igstRate ?? 0))) / 100);

  return {
    subtotal: fromPaise(subtotalP),
    discount_amount: fromPaise(discP),
    cgst_amount: fromPaise(cgstP),
    sgst_amount: fromPaise(sgstP),
    igst_amount: fromPaise(igstP),
    total_amount: fromPaise(taxableP + cgstP + sgstP + igstP),
  };
}

// ─── Consolidated Table Bill Aggregation & Payment Reconciliation ────────────

const OPEN_SESSION_STATUSES = new Set<TableSessionStatus>([
  "open",
  "payment_pending",
  "partially_paid",
  "paid",
]);

export function isSessionActive(status?: string | null): boolean {
  return Boolean(status && OPEN_SESSION_STATUSES.has(status as TableSessionStatus));
}

export function deriveBillStatus(params: {
  totalAmount: number;
  paidAmount: number;
  currentStatus?: BillStatus;
  closedAt?: string | null;
}): BillStatus {
  if (params.currentStatus === "cancelled") return "cancelled";
  if (params.closedAt || params.currentStatus === "closed") return "closed";
  const totP = Math.max(0, toPaise(params.totalAmount));
  const paidP = Math.max(0, toPaise(params.paidAmount));
  if (totP > 0 && paidP >= totP) return "paid";
  if (paidP > 0 && paidP < totP) return "partially_paid";
  return params.currentStatus === "payment_pending" ? "payment_pending" : "open";
}

/**
 * Recomputes a TableBill cleanly in integer paise from all linked non-cancelled Orders,
 * bill-level discounts/service charge/tips, and recorded BillPaymentRecords.
 */
export function recalculateConsolidatedBill(params: {
  bill: TableBill;
  linkedOrders: Order[];
  outlet?: Partial<Outlet> | null;
}): TableBill {
  const activeOrders = params.linkedOrders.filter(
    (o) => !o.is_held && o.status !== "cancelled" && o.status !== "refunded"
  );

  let subtotalP = 0;
  let orderDiscP = 0;
  let orderCgstP = 0;
  let orderSgstP = 0;
  let orderIgstP = 0;

  for (const o of activeOrders) {
    subtotalP += Math.max(0, toPaise(o.subtotal));
    orderDiscP += Math.max(0, toPaise(o.discount_amount));
    orderCgstP += Math.max(0, toPaise(o.cgst_amount));
    orderSgstP += Math.max(0, toPaise(o.sgst_amount));
    orderIgstP += Math.max(0, toPaise(o.igst_amount));
  }

  // Add bill-level adjustments (e.g. extra manager discount or voids)
  let billExtraDiscP = 0;
  let serviceChargeP = Math.max(0, toPaise(params.bill.service_charge));
  let tipP = Math.max(0, toPaise(params.bill.tip_amount));
  let refundP = 0;
  for (const adj of params.bill.adjustments || []) {
    if (adj.type === "discount" || adj.type === "void_item") {
      billExtraDiscP += Math.max(0, toPaise(adj.amount));
    } else if (adj.type === "service_charge") {
      serviceChargeP = Math.max(0, toPaise(adj.amount));
    } else if (adj.type === "tip") {
      tipP = Math.max(0, toPaise(adj.amount));
    } else if (adj.type === "refund") {
      refundP += Math.max(0, toPaise(adj.amount));
    }
  }

  const totalDiscountP = Math.min(subtotalP, orderDiscP + billExtraDiscP);
  const taxableP = Math.max(0, subtotalP - totalDiscountP);

  // Use authoritative tax rates if outlet given & bill-level extra discount changed taxable amount,
  // otherwise sum integer-paise taxes of all active submissions cleanly.
  let cgstP = orderCgstP;
  let sgstP = orderSgstP;
  const igstP = orderIgstP;
  if (billExtraDiscP > 0 && params.outlet && !params.outlet.tax_inclusive) {
    const cgRate = Math.max(0, Number(params.outlet.cgst_rate ?? 0));
    const sgRate = Math.max(0, Number(params.outlet.sgst_rate ?? 0));
    cgstP = Math.round((taxableP * cgRate) / 100);
    sgstP = Math.round((taxableP * sgRate) / 100);
  }

  const totalP = Math.max(0, taxableP + cgstP + sgstP + igstP + serviceChargeP + tipP);

  const rawPaidP = (params.bill.payments || []).reduce(
    (s, p) => s + Math.max(0, toPaise(p.amount)),
    0
  );
  const netPaidP = Math.max(0, rawPaidP - refundP);
  const remainingP = Math.max(0, totalP - netPaidP);

  const nextStatus =
    activeOrders.length === 0 && params.linkedOrders.length > 0 && params.linkedOrders.every((o) => o.status === "cancelled")
      ? "cancelled"
      : deriveBillStatus({
          totalAmount: fromPaise(totalP),
          paidAmount: fromPaise(netPaidP),
          currentStatus: params.bill.status,
          closedAt: params.bill.closed_at,
        });

  return {
    ...params.bill,
    order_ids: params.linkedOrders.map((o) => o.id),
    submission_count: activeOrders.length,
    status: nextStatus,
    subtotal: fromPaise(subtotalP),
    discount_amount: fromPaise(totalDiscountP),
    service_charge: fromPaise(serviceChargeP),
    tip_amount: fromPaise(tipP),
    cgst_amount: fromPaise(cgstP),
    sgst_amount: fromPaise(sgstP),
    igst_amount: fromPaise(igstP),
    total_amount: fromPaise(totalP),
    paid_amount: fromPaise(netPaidP),
    remaining_balance: fromPaise(remainingP),
    updated_at: new Date().toISOString(),
  };
}

export function applyPaymentToBill(params: {
  bill: TableBill;
  amount: number;
  method: PaymentMethod;
  referenceNo?: string | null;
  payerLabel?: string | null;
  recordedBy?: string | null;
  idempotencyKey: string;
}): { ok: true; bill: TableBill; payment: BillPaymentRecord; duplicate: boolean } | { ok: false; error: string } {
  if (params.bill.status === "closed" || params.bill.status === "cancelled") {
    return { ok: false, error: `Cannot record payment on a ${params.bill.status} bill.` };
  }
  const existing = (params.bill.payments || []).find(
    (p) => p.idempotency_key === params.idempotencyKey
  );
  if (existing) {
    return { ok: true, bill: params.bill, payment: existing, duplicate: true };
  }

  const amtP = toPaise(params.amount);
  const remP = toPaise(params.bill.remaining_balance);
  if (!Number.isFinite(amtP) || amtP <= 0) {
    return { ok: false, error: "Payment amount must be greater than ₹0." };
  }
  if (remP <= 0) {
    return { ok: false, error: "This bill is already fully paid." };
  }
  if (amtP > remP + 1) {
    // Allow 1 paisa rounding tolerance, clamp to remaining
    return {
      ok: false,
      error: `Payment (₹${fromPaise(amtP)}) exceeds remaining bill balance (₹${fromPaise(remP)}).`,
    };
  }

  const clampedP = Math.min(amtP, remP);
  const now = new Date().toISOString();
  const payment: BillPaymentRecord = {
    id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bill_id: params.bill.id,
    amount: fromPaise(clampedP),
    method: params.method,
    reference_no: params.referenceNo?.trim() || null,
    payer_label: params.payerLabel?.trim() || null,
    recorded_by: params.recordedBy || null,
    recorded_at: now,
    idempotency_key: params.idempotencyKey,
  };

  const nextPaidP = toPaise(params.bill.paid_amount) + clampedP;
  const totalP = toPaise(params.bill.total_amount);
  const nextRemP = Math.max(0, totalP - nextPaidP);
  const nextStatus = deriveBillStatus({
    totalAmount: params.bill.total_amount,
    paidAmount: fromPaise(nextPaidP),
    currentStatus: params.bill.status,
    closedAt: params.bill.closed_at,
  });

  return {
    ok: true,
    duplicate: false,
    payment,
    bill: {
      ...params.bill,
      payments: [...(params.bill.payments || []), payment],
      paid_amount: fromPaise(nextPaidP),
      remaining_balance: fromPaise(nextRemP),
      status: nextStatus,
      updated_at: now,
    },
  };
}

export function findActiveSessionForTable(
  sessions: TableSession[] | undefined,
  tableId?: string | null
): TableSession | undefined {
  if (!tableId || !Array.isArray(sessions)) return undefined;
  return sessions.find((s) => s.table_id === tableId && isSessionActive(s.status));
}

export function findActiveBillForTable(
  bills: TableBill[] | undefined,
  sessions: TableSession[] | undefined,
  tableId?: string | null
): TableBill | undefined {
  if (!tableId) return undefined;
  const activeSes = findActiveSessionForTable(sessions, tableId);
  if (activeSes && Array.isArray(bills)) {
    const bySes = bills.find((b) => b.id === activeSes.bill_id);
    if (bySes && bySes.status !== "closed" && bySes.status !== "cancelled") return bySes;
  }
  if (!Array.isArray(bills)) return undefined;
  return bills.find(
    (b) => b.table_id === tableId && b.status !== "closed" && b.status !== "cancelled"
  );
}

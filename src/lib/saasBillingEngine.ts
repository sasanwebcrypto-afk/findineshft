import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getCached, invalidateCache, setCached, singleFlight, withKeyLock } from "@/lib/fastCache";
import { getPlatformSettingsDb, createAdminNotificationDb, maskPhone, recordSmsLog } from "@/lib/adminStore";
import { escapeHtml, sendResendEmail } from "@/lib/authStore";
import { findAdminTenantDb, listAdminTenantsDb, upsertAdminTenantDb } from "@/lib/tenantAdminStore";
import {
  getTenantStateCached,
  normalizeTenantCode,
  readLocalTenantStates,
  saveDashboardTenantStateAtomic,
} from "@/lib/tenantStateStore";
import { fromPaise, toPaise } from "@/lib/billingEngine";
import { publishRealtimeEvent } from "@/lib/realtimeBus";
import type { AdminTenantRecord } from "@/lib/tenantAdminStore";
import type { LooseOrder, TenantStateBlob } from "@/lib/tenantStateMerge";

export type AccessStatus =
  | "ACTIVE"
  | "PAYMENT_DUE"
  | "ADMIN_BLOCKED"
  | "TEMPORARY_ACCESS"
  | "SUSPENDED";

export type SubscriptionStatus =
  | "ACTIVE"
  | "PAYMENT_DUE"
  | "SUSPENDED"
  | "CANCELLED";

export type BillingInvoiceStatus =
  | "unpaid"
  | "payment_pending"
  | "partially_paid"
  | "paid"
  | "failed"
  | "waived";

export type BillingTxStatus =
  | "INITIATED"
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "REFUNDED";

export interface RestaurantSubscription {
  id: string;
  restaurant_id: string;
  tenant_code: string;
  pricing_model: string;
  price_per_order: number;
  billing_cycle_days: number;
  cycle_number: number;
  cycle_start_at: string;
  cycle_end_at: string;
  subscription_status: SubscriptionStatus;
  created_at: string;
  updated_at: string;
}

export interface BillingInvoice {
  id: string;
  restaurant_id: string;
  tenant_code: string;
  billing_cycle_id: string;
  cycle_start_at: string;
  cycle_end_at: string;
  invoice_number: string;
  total_billable_orders: number;
  price_per_order: number;
  subtotal: number;
  taxes: number;
  total_amount: number;
  paid_amount: number;
  payment_status: BillingInvoiceStatus;
  issued_at: string;
  due_at: string;
  paid_at: string | null;
}

export interface RestaurantAccessControl {
  id: string;
  restaurant_id: string;
  tenant_code: string;
  access_status: AccessStatus;
  manual_block_active: boolean;
  suspended_active: boolean;
  scheduled_block_at: string | null;
  access_start_at: string | null;
  access_expires_at: string | null;
  access_reason: string | null;
  admin_note: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface BillingOrderCharge {
  id: string;
  restaurant_id: string;
  tenant_code: string;
  billing_cycle_id: string;
  order_id: string;
  order_number: string;
  amount: number;
  idempotency_key: string;
  charged_at: string;
}

export interface BillingTransaction {
  id: string;
  restaurant_id: string;
  tenant_code: string;
  invoice_id: string;
  gateway_provider: string;
  gateway_order_id: string | null;
  gateway_transaction_id: string | null;
  idempotency_key: string;
  amount: number;
  payment_status: BillingTxStatus;
  payment_method: string;
  upi_uri: string | null;
  utr: string | null;
  webhook_event_id: string | null;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminAccessAuditEntry {
  id: string;
  restaurant_id: string;
  tenant_code: string;
  admin_id: string;
  admin_email: string | null;
  action: string;
  previous_status: string | null;
  new_status: string | null;
  reason: string | null;
  notes: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface AccessDecision {
  allowed: boolean;
  effective_status: AccessStatus;
  http_status: 200 | 402 | 403;
  reason: string;
  title: string;
  message: string;
  secondary_message: string;
  manual_block_active: boolean;
  suspended_active: boolean;
  scheduled_block_at: string | null;
  temp_access_active: boolean;
  temp_access_expired: boolean;
  temp_access_expires_at: string | null;
  temp_access_expires_ist: string | null;
  temp_access_reason: string | null;
  has_unpaid_invoice: boolean;
  due_invoice_id: string | null;
  amount_due: number;
}

export interface TenantBillingSummary {
  tenant_code: string;
  restaurant_id: string;
  restaurant_name: string;
  owner_name: string;
  email: string;
  phone: string;
  city: string;
  subscription: RestaurantSubscription;
  access_control: RestaurantAccessControl;
  decision: AccessDecision;
  current_cycle_orders: number;
  current_cycle_amount: number;
  due_invoice: BillingInvoice | null;
  invoices: BillingInvoice[];
  transactions: BillingTransaction[];
  last_payment_at: string | null;
  last_payment_ist: string | null;
  cycle_start_ist: string;
  cycle_end_ist: string;
  days_elapsed: number;
  days_remaining: number;
  is_cycle_ending_soon: boolean;
  recent_audit: AdminAccessAuditEntry[];
}

export interface SaasBillingStoreData {
  subscriptions: Record<string, RestaurantSubscription>;
  invoices: BillingInvoice[];
  accessControls: Record<string, RestaurantAccessControl>;
  orderCharges: BillingOrderCharge[];
  transactions: BillingTransaction[];
  auditLogs: AdminAccessAuditEntry[];
  sentNotificationKeys: string[];
}

const DEFAULT_STORE_FILE = path.join(os.tmpdir(), "findine_saas_billing_v1.json");
const DAY_MS = 86_400_000;
const IST_OFFSET_MIN = 330; // +05:30

function getStoreFile(): string {
  return process.env.FINDINE_BILLING_STORE_FILE?.trim() || DEFAULT_STORE_FILE;
}

export function getBillingWebhookSecret(): string {
  return (
    process.env.FINDINE_BILLING_WEBHOOK_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.YOUPI_WEBHOOK_SECRET ||
    process.env.FINDINE_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    (process.env.NODE_ENV !== "production" ? "findine-dev-billing-webhook-secret" : "findine-billing-hmac")
  );
}

export function computeWebhookSignature(payload: string, secret = getBillingWebhookSecret()): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyWebhookSignature(
  payload: string,
  providedSignature: string,
  secret = getBillingWebhookSecret()
): boolean {
  if (!providedSignature) return false;
  const expected = computeWebhookSignature(payload, secret);
  if (expected.length !== providedSignature.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(providedSignature));
  } catch {
    return false;
  }
}

export function formatIstDateTime(iso?: string | Date | null): string {
  if (!iso) return "—";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })} IST`;
}

export function formatIstDate(iso?: string | Date | null): string {
  if (!iso) return "—";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Converts an IST wall-clock date (`YYYY-MM-DD`) and time (`HH:mm`) into a canonical UTC ISO string. */
export function istDateTimeToUtcIso(dateStr: string, timeStr = "23:59"): string {
  const dm = String(dateStr || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dm) {
    const parsed = new Date(dateStr);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    throw new Error("Invalid IST date format (expected YYYY-MM-DD).");
  }
  const tm = String(timeStr || "23:59").trim().match(/^(\d{1,2}):(\d{2})$/);
  const hh = tm ? Math.min(23, Math.max(0, Number(tm[1]))) : 23;
  const mm = tm ? Math.min(59, Math.max(0, Number(tm[2]))) : 59;
  const utcMs =
    Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), hh, mm, 59, 999) -
    IST_OFFSET_MIN * 60_000;
  return new Date(utcMs).toISOString();
}

export function utcIsoToIstDateTimeInputs(iso?: string | null): { date: string; time: string } {
  const d = iso ? new Date(iso) : new Date(Date.now() + 2 * DAY_MS);
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const ist = new Date(safe.getTime() + IST_OFFSET_MIN * 60_000);
  return {
    date: ist.toISOString().slice(0, 10),
    time: ist.toISOString().slice(11, 16),
  };
}

function readBillingStoreLocal(): SaasBillingStoreData {
  const file = getStoreFile();
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ file)) {
      const parsed = JSON.parse(
        fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")
      ) as Partial<SaasBillingStoreData>;
      return {
        subscriptions: parsed.subscriptions || {},
        invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
        accessControls: parsed.accessControls || {},
        orderCharges: Array.isArray(parsed.orderCharges) ? parsed.orderCharges : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        sentNotificationKeys: Array.isArray(parsed.sentNotificationKeys)
          ? parsed.sentNotificationKeys
          : [],
      };
    }
  } catch {
    // ignore
  }
  return {
    subscriptions: {},
    invoices: [],
    accessControls: {},
    orderCharges: [],
    transactions: [],
    auditLogs: [],
    sentNotificationKeys: [],
  };
}

function writeBillingStoreLocal(data: SaasBillingStoreData): void {
  try {
    fs.writeFileSync(getStoreFile(), JSON.stringify(data, null, 2), "utf8");
  } catch {
    // ignore read-only fs errors
  }
}

async function loadBillingStore(): Promise<SaasBillingStoreData> {
  const cacheKey = `saas-billing:store:${getStoreFile()}`;
  const hit = getCached<SaasBillingStoreData>(cacheKey);
  if (hit) return hit.value;

  return singleFlight(`sf:${cacheKey}`, async () => {
    const local = readBillingStoreLocal();
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const [subsRes, invRes, acRes, txRes, auditRes, chgRes] = await Promise.all([
          sb.from("restaurant_subscriptions").select("*"),
          sb.from("billing_invoices").select("*").order("issued_at", { ascending: false }).limit(2000),
          sb.from("restaurant_access_control").select("*"),
          sb.from("billing_transactions").select("*").order("created_at", { ascending: false }).limit(2000),
          sb.from("admin_access_audit_log").select("*").order("created_at", { ascending: false }).limit(1000),
          sb.from("billing_order_charges").select("*").order("charged_at", { ascending: false }).limit(5000),
        ]);

        if (Array.isArray(subsRes.data) && subsRes.data.length > 0) {
          for (const row of subsRes.data as RestaurantSubscription[]) {
            const code = normalizeTenantCode(row.tenant_code);
            local.subscriptions[code] = {
              ...row,
              tenant_code: code,
              price_per_order: Number(row.price_per_order ?? 1),
              billing_cycle_days: Number(row.billing_cycle_days ?? 30),
              cycle_number: Number(row.cycle_number ?? 1),
            };
          }
        }
        if (Array.isArray(invRes.data) && invRes.data.length > 0) {
          const byId = new Map(local.invoices.map((i) => [i.id, i]));
          for (const inv of invRes.data as BillingInvoice[]) {
            byId.set(inv.id, {
              ...inv,
              tenant_code: normalizeTenantCode(inv.tenant_code),
              total_billable_orders: Number(inv.total_billable_orders ?? 0),
              price_per_order: Number(inv.price_per_order ?? 1),
              subtotal: Number(inv.subtotal ?? 0),
              taxes: Number(inv.taxes ?? 0),
              total_amount: Number(inv.total_amount ?? 0),
              paid_amount: Number(inv.paid_amount ?? 0),
            });
          }
          local.invoices = Array.from(byId.values());
        }
        if (Array.isArray(acRes.data) && acRes.data.length > 0) {
          for (const ac of acRes.data as RestaurantAccessControl[]) {
            const code = normalizeTenantCode(ac.tenant_code);
            local.accessControls[code] = { ...ac, tenant_code: code };
          }
        }
        if (Array.isArray(txRes.data) && txRes.data.length > 0) {
          const byId = new Map(local.transactions.map((t) => [t.id, t]));
          for (const t of txRes.data as BillingTransaction[]) {
            byId.set(t.id, { ...t, amount: Number(t.amount ?? 0) });
          }
          local.transactions = Array.from(byId.values());
        }
        if (Array.isArray(auditRes.data) && auditRes.data.length > 0) {
          const byId = new Map(local.auditLogs.map((a) => [a.id, a]));
          for (const a of auditRes.data as AdminAccessAuditEntry[]) {
            byId.set(a.id, a);
          }
          local.auditLogs = Array.from(byId.values()).sort(
            (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
          );
        }
        if (Array.isArray(chgRes.data) && chgRes.data.length > 0) {
          const byKey = new Map(local.orderCharges.map((c) => [c.idempotency_key, c]));
          for (const c of chgRes.data as BillingOrderCharge[]) {
            byKey.set(c.idempotency_key, { ...c, amount: Number(c.amount ?? 1) });
          }
          local.orderCharges = Array.from(byKey.values());
        }
        writeBillingStoreLocal(local);
      } catch {
        // Supabase tables may not be migrated yet; local file store stays authoritative
      }
    }

    setCached(cacheKey, local, 3000);
    return local;
  });
}

function invalidateBillingStoreCache(): void {
  invalidateCache(`saas-billing:store:${getStoreFile()}`);
  invalidateCache("admin:platform-snapshot", true);
}

async function syncBillingEntitiesToSupabase(patch: {
  subscription?: RestaurantSubscription;
  invoice?: BillingInvoice;
  accessControl?: RestaurantAccessControl;
  charges?: BillingOrderCharge[];
  transaction?: BillingTransaction;
  audit?: AdminAccessAuditEntry;
}) {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const ops: PromiseLike<unknown>[] = [];
  if (patch.subscription) {
    ops.push(
      sb
        .from("restaurant_subscriptions")
        .upsert(patch.subscription, { onConflict: "tenant_code" })
    );
  }
  if (patch.invoice) {
    ops.push(
      sb.from("billing_invoices").upsert(patch.invoice, { onConflict: "id" })
    );
  }
  if (patch.accessControl) {
    ops.push(
      sb
        .from("restaurant_access_control")
        .upsert(patch.accessControl, { onConflict: "tenant_code" })
    );
  }
  if (patch.charges && patch.charges.length > 0) {
    ops.push(
      sb
        .from("billing_order_charges")
        .upsert(patch.charges, { onConflict: "idempotency_key" })
    );
  }
  if (patch.transaction) {
    ops.push(
      sb
        .from("billing_transactions")
        .upsert(patch.transaction, { onConflict: "id" })
    );
  }
  if (patch.audit) {
    ops.push(sb.from("admin_access_audit_log").insert(patch.audit));
  }
  await Promise.allSettled(ops);
}

/**
 * Unified billable order rule used across POS, QR ordering, Super Admin, and 30-day billing:
 * - Never charges cancelled, failed, refunded, held, empty, or TEST-* orders.
 * - Counts unique completed/served orders (or admin-configured eligible_order_statuses).
 */
export function isSaasOrderBillable(
  order: LooseOrder,
  eligibleStatuses: string[] = ["completed", "served"],
  opts?: { excludeCancelled?: boolean; excludeRefunded?: boolean; excludeTest?: boolean }
): boolean {
  if (!order || !order.id || order.is_held) return false;
  const items = Array.isArray(order.items) ? order.items : [];
  if (items.length === 0) return false;
  const st = String(order.status || "").toLowerCase();
  if (st === "failed") return false;
  if ((opts?.excludeCancelled ?? true) && st === "cancelled") return false;
  if ((opts?.excludeRefunded ?? true) && st === "refunded") return false;
  const isTest =
    Boolean((order as Record<string, unknown>).is_test) ||
    /^test[-_]/i.test(String(order.order_number || ""));
  if ((opts?.excludeTest ?? true) && isTest) return false;
  const allowed = new Set(eligibleStatuses.map((s) => s.toLowerCase()));
  return allowed.has(st);
}

/**
 * Pure priority access decision engine:
 * 1. ADMIN_BLOCKED -> deny (always overrides temporary access!)
 * 2. SUSPENDED -> deny
 * 3. TEMPORARY_ACCESS expired -> signal revocation, evaluate billing below
 * 4. Valid TEMPORARY_ACCESS -> allow until expiry (preserving underlying billing/due status)
 * 5. PAYMENT_DUE (unpaid due invoice OR cycle ended with billable balance > 0) -> deny
 * 6. ACTIVE -> allow
 */
export function evaluateAccessDecision(params: {
  subscription: RestaurantSubscription;
  accessControl: RestaurantAccessControl;
  invoices: BillingInvoice[];
  currentCycleUnbilledAmount: number;
  nowMs?: number;
}): { decision: AccessDecision; tempAccessJustExpired: boolean; scheduledBlockActivated: boolean } {
  const nowMs = params.nowMs ?? Date.now();
  const { subscription, accessControl, invoices, currentCycleUnbilledAmount } = params;

  const dueInvoice =
    invoices
      .filter(
        (inv) =>
          inv.payment_status !== "paid" &&
          inv.payment_status !== "waived" &&
          fromPaise(toPaise(inv.total_amount) - toPaise(inv.paid_amount)) > 0
      )
      .sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at))[0] || null;

  const invoiceDueAmt = dueInvoice
    ? fromPaise(Math.max(0, toPaise(dueInvoice.total_amount) - toPaise(dueInvoice.paid_amount)))
    : 0;
  const cycleEndMs = Date.parse(subscription.cycle_end_at);
  const cycleEnded = Number.isFinite(cycleEndMs) && nowMs >= cycleEndMs;
  const hasUnpaidObligation = invoiceDueAmt > 0 || (cycleEnded && currentCycleUnbilledAmount > 0);
  const amountDue = invoiceDueAmt > 0 ? invoiceDueAmt : cycleEnded ? currentCycleUnbilledAmount : 0;

  const schedMs = accessControl.scheduled_block_at
    ? Date.parse(accessControl.scheduled_block_at)
    : NaN;
  const scheduledBlockDue = Number.isFinite(schedMs) && nowMs >= schedMs;
  const isManualBlock = Boolean(accessControl.manual_block_active) || scheduledBlockDue;

  // Priority 1: ADMIN_BLOCKED (cannot be bypassed by temporary access)
  if (isManualBlock || accessControl.access_status === "ADMIN_BLOCKED") {
    return {
      scheduledBlockActivated: !accessControl.manual_block_active && scheduledBlockDue,
      tempAccessJustExpired: false,
      decision: {
        allowed: false,
        effective_status: "ADMIN_BLOCKED",
        http_status: 403,
        reason: accessControl.access_reason || "Blocked by Findine administrator",
        title: "Your Findine account has been restricted.",
        message:
          accessControl.access_reason ||
          "Access to this restaurant workspace has been temporarily blocked by Findine Admin.",
        secondary_message: "Please contact Findine support at 7359399121 or findine.cafe@gmail.com.",
        manual_block_active: true,
        suspended_active: Boolean(accessControl.suspended_active),
        scheduled_block_at: accessControl.scheduled_block_at,
        temp_access_active: false,
        temp_access_expired: false,
        temp_access_expires_at: accessControl.access_expires_at,
        temp_access_expires_ist: formatIstDateTime(accessControl.access_expires_at),
        temp_access_reason: accessControl.access_reason,
        has_unpaid_invoice: hasUnpaidObligation,
        due_invoice_id: dueInvoice?.id || null,
        amount_due: amountDue,
      },
    };
  }

  // Priority 2: SUSPENDED
  if (accessControl.suspended_active || accessControl.access_status === "SUSPENDED") {
    return {
      scheduledBlockActivated: false,
      tempAccessJustExpired: false,
      decision: {
        allowed: false,
        effective_status: "SUSPENDED",
        http_status: 403,
        reason: accessControl.access_reason || "Account suspended",
        title: "Your Findine account is suspended.",
        message:
          accessControl.access_reason ||
          "This restaurant account has been suspended by the platform administrator.",
        secondary_message: "Contact support at 7359399121 or findine.cafe@gmail.com to resolve.",
        manual_block_active: false,
        suspended_active: true,
        scheduled_block_at: null,
        temp_access_active: false,
        temp_access_expired: false,
        temp_access_expires_at: null,
        temp_access_expires_ist: null,
        temp_access_reason: accessControl.access_reason,
        has_unpaid_invoice: hasUnpaidObligation,
        due_invoice_id: dueInvoice?.id || null,
        amount_due: amountDue,
      },
    };
  }

  // Priority 3: Check TEMPORARY_ACCESS window (auto-revoke when expired!)
  let tempAccessJustExpired = false;
  let tempAccessValid = false;
  const expMs = accessControl.access_expires_at ? Date.parse(accessControl.access_expires_at) : NaN;
  const startMs = accessControl.access_start_at ? Date.parse(accessControl.access_start_at) : 0;

  if (accessControl.access_status === "TEMPORARY_ACCESS" || Number.isFinite(expMs)) {
    if (Number.isFinite(expMs) && nowMs < expMs && nowMs >= startMs) {
      tempAccessValid = true;
    } else if (Number.isFinite(expMs) && nowMs >= expMs) {
      tempAccessJustExpired = true;
    }
  }

  if (tempAccessValid) {
    return {
      scheduledBlockActivated: false,
      tempAccessJustExpired: false,
      decision: {
        allowed: true,
        effective_status: "TEMPORARY_ACCESS",
        http_status: 200,
        reason: accessControl.access_reason || "Temporary admin access granted",
        title: "Temporary Access Active",
        message: `Temporary access active until ${formatIstDateTime(accessControl.access_expires_at)}.`,
        secondary_message: hasUnpaidObligation
          ? `Pending billing balance of ₹${amountDue.toFixed(2)} remains due.`
          : "Access is time-limited by platform administrator.",
        manual_block_active: false,
        suspended_active: false,
        scheduled_block_at: accessControl.scheduled_block_at,
        temp_access_active: true,
        temp_access_expired: false,
        temp_access_expires_at: accessControl.access_expires_at,
        temp_access_expires_ist: formatIstDateTime(accessControl.access_expires_at),
        temp_access_reason: accessControl.access_reason,
        has_unpaid_invoice: hasUnpaidObligation,
        due_invoice_id: dueInvoice?.id || null,
        amount_due: amountDue,
      },
    };
  }

  // Priority 4: PAYMENT_DUE
  if (hasUnpaidObligation) {
    return {
      scheduledBlockActivated: false,
      tempAccessJustExpired,
      decision: {
        allowed: false,
        effective_status: "PAYMENT_DUE",
        http_status: 402,
        reason: "30-day usage billing cycle payment due",
        title: "Your Findine billing cycle has ended.",
        message:
          "Your 30-day usage period has ended. Please complete your pending payment to continue using Findine.",
        secondary_message:
          "Your restaurant account is temporarily restricted until payment is completed.",
        manual_block_active: false,
        suspended_active: false,
        scheduled_block_at: accessControl.scheduled_block_at,
        temp_access_active: false,
        temp_access_expired: tempAccessJustExpired,
        temp_access_expires_at: null,
        temp_access_expires_ist: null,
        temp_access_reason: null,
        has_unpaid_invoice: true,
        due_invoice_id: dueInvoice?.id || null,
        amount_due: amountDue,
      },
    };
  }

  // Priority 5: ACTIVE
  return {
    scheduledBlockActivated: false,
    tempAccessJustExpired,
    decision: {
      allowed: true,
      effective_status: "ACTIVE",
      http_status: 200,
      reason: "Active 30-day billing cycle",
      title: "Account Active",
      message: "Your Findine subscription is active.",
      secondary_message: "",
      manual_block_active: false,
      suspended_active: false,
      scheduled_block_at: accessControl.scheduled_block_at,
      temp_access_active: false,
      temp_access_expired: tempAccessJustExpired,
      temp_access_expires_at: null,
      temp_access_expires_ist: null,
      temp_access_reason: null,
      has_unpaid_invoice: false,
      due_invoice_id: null,
      amount_due: 0,
    },
  };
}

async function emitBillingNotificationOnce(params: {
  store: SaasBillingStoreData;
  dedupKey: string;
  tenantCode: string;
  restaurantName: string;
  ownerEmail?: string;
  ownerPhone?: string;
  eventType:
    | "billing_ending_soon"
    | "billing_ended"
    | "invoice_generated"
    | "payment_success"
    | "payment_failed"
    | "temp_access_granted"
    | "temp_access_expiring_soon"
    | "access_blocked"
    | "access_restored";
  title: string;
  message: string;
  severity: "info" | "warning" | "critical";
  link?: string;
}) {
  if (params.store.sentNotificationKeys.includes(params.dedupKey)) return;
  params.store.sentNotificationKeys = [
    params.dedupKey,
    ...params.store.sentNotificationKeys,
  ].slice(0, 2000);

  await createAdminNotificationDb({
    category:
      params.eventType === "payment_failed" || params.eventType === "access_blocked"
        ? "risk"
        : "billing",
    severity: params.severity,
    title: `${params.restaurantName} · ${params.title}`,
    message: params.message,
    target_tenant_code: params.tenantCode,
    action_url: params.link || "/admin/billing-access",
  }).catch(() => {});

  // Best-effort owner email when RESEND_API_KEY is configured
  if (params.ownerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.ownerEmail)) {
    sendResendEmail({
      to: params.ownerEmail,
      subject: `[Findine] ${params.title} — ${params.restaurantName}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:540px;margin:0 auto;padding:28px;border:1px solid #E7ECE8;border-radius:16px;background:#FFFFFF;color:#17211D;">
          <div style="font-size:11px;font-weight:700;color:#176B50;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px;">
            Findine Billing &amp; Account Notice
          </div>
          <h2 style="margin:0 0 10px;font-size:20px;color:#17211D;">${escapeHtml(params.title)}</h2>
          <p style="font-size:14px;line-height:1.6;color:#47544D;margin:0 0 18px;">
            ${escapeHtml(params.message)}
          </p>
          <a href="${escapeHtml(
            `${process.env.NEXT_PUBLIC_SITE_URL || "https://findine-two.vercel.app"}/dashboard/billing`
          )}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#176B50;color:#FFFFFF;font-weight:600;font-size:13px;text-decoration:none;">
            Open Findine Billing &amp; Wallet
          </a>
        </div>
      `,
    }).catch(() => {});
  }

  // Best-effort owner SMS when FAST2SMS_API_KEY is configured
  const fast2Key = process.env.FAST2SMS_API_KEY;
  const digits = String(params.ownerPhone || "").replace(/\D/g, "").slice(-10);
  if (fast2Key && digits.length === 10) {
    const start = Date.now();
    fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: {
        authorization: fast2Key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        route: "q",
        message: `Findine (${params.restaurantName}): ${params.message}`.slice(0, 158),
        language: "english",
        flash: 0,
        numbers: digits,
      }),
    })
      .then((res) =>
        recordSmsLog({
          tenant_code: params.tenantCode,
          restaurant_name: params.restaurantName,
          phone_masked: maskPhone(digits),
          recipient_role: "owner",
          provider: "fast2sms",
          status: res.ok ? "delivered" : "failed",
          latency_ms: Date.now() - start,
          error_message: res.ok ? undefined : `HTTP ${res.status}`,
        })
      )
      .catch(() => {});
  }
}

function buildDefaultSubscription(params: {
  tenantCode: string;
  restaurantId: string;
  cycleStartIso: string;
  cycleDays: number;
  feePerOrder: number;
  cycleNumber?: number;
}): RestaurantSubscription {
  const startMs = Date.parse(params.cycleStartIso);
  const safeStart = Number.isFinite(startMs) ? startMs : Date.now();
  const endMs = safeStart + params.cycleDays * DAY_MS;
  const nowIso = new Date().toISOString();
  const cycNum = params.cycleNumber ?? 1;
  return {
    id: `sub_${params.tenantCode}_c${cycNum}`,
    restaurant_id: params.restaurantId,
    tenant_code: params.tenantCode,
    pricing_model: "per_order_30d",
    price_per_order: params.feePerOrder,
    billing_cycle_days: params.cycleDays,
    cycle_number: cycNum,
    cycle_start_at: new Date(safeStart).toISOString(),
    cycle_end_at: new Date(endMs).toISOString(),
    subscription_status: "ACTIVE",
    created_at: nowIso,
    updated_at: nowIso,
  };
}

function buildDefaultAccessControl(params: {
  tenantCode: string;
  restaurantId: string;
  tenantBlocked: boolean;
  tenantStatus?: string;
  reason?: string;
}): RestaurantAccessControl {
  const suspended =
    params.tenantStatus === "suspended" && !params.tenantBlocked;
  return {
    id: `ac_${params.tenantCode}`,
    restaurant_id: params.restaurantId,
    tenant_code: params.tenantCode,
    access_status: params.tenantBlocked
      ? "ADMIN_BLOCKED"
      : suspended
      ? "SUSPENDED"
      : "ACTIVE",
    manual_block_active: Boolean(params.tenantBlocked),
    suspended_active: Boolean(suspended),
    scheduled_block_at: null,
    access_start_at: null,
    access_expires_at: null,
    access_reason: params.tenantBlocked ? params.reason || "Blocked by Findine Admin" : null,
    admin_note: null,
    updated_by: null,
    updated_at: new Date().toISOString(),
  };
}

function createAuditEntry(
  input: Omit<AdminAccessAuditEntry, "id" | "created_at">
): AdminAccessAuditEntry {
  return {
    ...input,
    id: `aaud_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    created_at: new Date().toISOString(),
  };
}

/**
 * Core reconciler: keeps 30-day cycle, ₹1 billable order charges, cycle-end invoice generation,
 * temporary access auto-expiry, and server-side access decision 100% consistent and race-free.
 */
export async function reconcileTenantBilling(
  rawTenantCode: string,
  opts?: { nowMs?: number; preloadedTenant?: AdminTenantRecord | null; preloadedState?: TenantStateBlob | null }
): Promise<TenantBillingSummary | null> {
  const code = normalizeTenantCode(rawTenantCode);
  if (!code || code === "FN-000000") return null;

  return withKeyLock(`saas-billing:${code}`, async () => {
    const nowMs = opts?.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const [settings, tenantMeta, stateRes, store] = await Promise.all([
      getPlatformSettingsDb(),
      opts?.preloadedTenant !== undefined
        ? Promise.resolve(opts.preloadedTenant)
        : findAdminTenantDb({ tenant_code: code }),
      opts?.preloadedState !== undefined
        ? Promise.resolve({ found: Boolean(opts.preloadedState), state: opts.preloadedState })
        : getTenantStateCached(code),
      loadBillingStore(),
    ]);

    const st = (stateRes.state || {}) as TenantStateBlob;
    const org = (st.org || {}) as Record<string, unknown>;

    // If neither tenant metadata nor tenant workspace state exists, nothing to reconcile
    if (!tenantMeta && !stateRes.found) return null;

    const restaurantId = tenantMeta?.id || String(org.id || `org-${code.toLowerCase()}`);
    const restaurantName =
      tenantMeta?.restaurant_name || String(org.name || "Restaurant");
    const ownerName = tenantMeta?.owner_name || String(org.owner_name || "Owner");
    const email = tenantMeta?.email || String(org.email || "");
    const phone = tenantMeta?.phone || String(org.phone || "");
    const city =
      tenantMeta?.city ||
      String(
        (Array.isArray(st.outlets) && (st.outlets[0] as Record<string, unknown>)?.city) ||
          ""
      );

    const cycleDays = Math.max(1, Number(settings.billing_cycle_days || 30));
    const feeRate = Math.max(0, Number(settings.fee_per_order_inr ?? 1));
    const eligibleStatuses = Array.isArray(settings.eligible_order_statuses)
      ? settings.eligible_order_statuses
      : ["completed", "served"];

    let mutated = false;
    let sub = store.subscriptions[code];
    if (!sub) {
      const legacyStart =
        (typeof st.billingCycleStart === "string" && st.billingCycleStart) ||
        tenantMeta?.created_at ||
        nowIso;
      sub = buildDefaultSubscription({
        tenantCode: code,
        restaurantId,
        cycleStartIso: legacyStart,
        cycleDays,
        feePerOrder: feeRate,
      });
      store.subscriptions[code] = sub;
      mutated = true;
    } else if (sub.price_per_order !== feeRate || sub.billing_cycle_days !== cycleDays) {
      // Respect live platform fee rate while NEVER resetting existing cycle dates
      sub = {
        ...sub,
        price_per_order: feeRate,
        billing_cycle_days: cycleDays,
      };
    }

    let accessCtrl = store.accessControls[code];
    if (!accessCtrl) {
      accessCtrl = buildDefaultAccessControl({
        tenantCode: code,
        restaurantId,
        tenantBlocked: Boolean(tenantMeta?.blocked),
        tenantStatus: tenantMeta?.account_status,
        reason: tenantMeta?.suspended_reason,
      });
      store.accessControls[code] = accessCtrl;
      mutated = true;
    } else {
      // Respect legacy tenantMeta block flag if set externally without going through billing-access API
      if (tenantMeta?.blocked && !accessCtrl.manual_block_active) {
        accessCtrl = {
          ...accessCtrl,
          manual_block_active: true,
          access_status: "ADMIN_BLOCKED",
          access_reason: tenantMeta.suspended_reason || accessCtrl.access_reason || "Blocked by Findine Admin",
          updated_at: nowIso,
        };
        store.accessControls[code] = accessCtrl;
        mutated = true;
      }
    }

    // Reconcile idempotent ₹1 order charges for all eligible orders inside current cycle (or before cycle end)
    const rawOrders = Array.isArray(st.orders) ? (st.orders as LooseOrder[]) : [];
    const settledOrderIds = new Set(
      (Array.isArray(st.ledger) ? st.ledger : [])
        .filter((l) => l?.status === "settled" && l?.order_id)
        .map((l) => String(l.order_id))
    );
    const existingChargeByOrderId = new Set(
      store.orderCharges
        .filter((c) => c.tenant_code === code)
        .map((c) => String(c.order_id))
    );

    const newCharges: BillingOrderCharge[] = [];
    const subCycleId = `cyc_${code}_${sub.cycle_number}`;
    const cycleStartMs = Date.parse(sub.cycle_start_at);
    const cycleEndMs = Date.parse(sub.cycle_end_at);

    for (const ord of rawOrders) {
      if (!ord?.id) continue;
      if (
        !isSaasOrderBillable(ord, eligibleStatuses, {
          excludeCancelled: settings.exclude_cancelled,
          excludeRefunded: settings.exclude_refunded,
          excludeTest: settings.exclude_test_orders,
        })
      ) {
        continue;
      }
      if (settledOrderIds.has(ord.id)) continue;
      if (existingChargeByOrderId.has(ord.id)) continue;

      const ordTs = Date.parse(String(ord.completed_at || ord.created_at || nowIso));
      const safeOrdTs = Number.isFinite(ordTs) ? ordTs : nowMs;
      // Only attribute order to this cycle if it did not happen cleanly before cycle_start_at
      if (Number.isFinite(cycleStartMs) && safeOrdTs < cycleStartMs - 60_000 && sub.cycle_number > 1) {
        continue;
      }

      const idempKey = `bill_charge_${code}_${ord.id}`;
      const chg: BillingOrderCharge = {
        id: `chg_${ord.id}_${sub.cycle_number}`,
        restaurant_id: restaurantId,
        tenant_code: code,
        billing_cycle_id: subCycleId,
        order_id: ord.id,
        order_number: String(ord.order_number || "ORD"),
        amount: feeRate,
        idempotency_key: idempKey,
        charged_at: new Date(safeOrdTs).toISOString(),
      };
      newCharges.push(chg);
      existingChargeByOrderId.add(ord.id);
    }

    if (newCharges.length > 0) {
      store.orderCharges = [...newCharges, ...store.orderCharges];
      mutated = true;
    }

    // Count billable charges attributed to the active cycle
    const currentCycleCharges = store.orderCharges.filter(
      (c) => c.tenant_code === code && c.billing_cycle_id === subCycleId
    );
    const currentCycleOrders = currentCycleCharges.length;
    const currentCycleAmount = fromPaise(
      currentCycleCharges.reduce((sum, c) => sum + toPaise(c.amount), 0)
    );

    // Cycle End Handling: Generate invoice OR roll over ₹0 cycle
    let createdInvoice: BillingInvoice | undefined;
    if (Number.isFinite(cycleEndMs) && nowMs >= cycleEndMs) {
      const existingCycleInv = store.invoices.find(
        (inv) => inv.tenant_code === code && inv.billing_cycle_id === subCycleId
      );

      if (!existingCycleInv && currentCycleAmount > 0) {
        const ymd = new Date(cycleEndMs).toISOString().slice(0, 10).replace(/-/g, "");
        const seqTag = `C${String(sub.cycle_number).padStart(2, "0")}`;
        const randTag = crypto.createHash("sha1").update(`${code}:${subCycleId}`).digest("hex").slice(0, 4).toUpperCase();
        createdInvoice = {
          id: `inv_${code}_${seqTag}_${ymd}`,
          restaurant_id: restaurantId,
          tenant_code: code,
          billing_cycle_id: subCycleId,
          cycle_start_at: sub.cycle_start_at,
          cycle_end_at: sub.cycle_end_at,
          invoice_number: `INV-FDN-${ymd}-${seqTag}-${randTag}`,
          total_billable_orders: currentCycleOrders,
          price_per_order: feeRate,
          subtotal: currentCycleAmount,
          taxes: 0,
          total_amount: currentCycleAmount,
          paid_amount: 0,
          payment_status: "unpaid",
          issued_at: new Date(cycleEndMs).toISOString(),
          due_at: new Date(cycleEndMs).toISOString(),
          paid_at: null,
        };
        store.invoices = [createdInvoice, ...store.invoices];
        sub = {
          ...sub,
          subscription_status: "PAYMENT_DUE",
          updated_at: nowIso,
        };
        store.subscriptions[code] = sub;
        mutated = true;

        await emitBillingNotificationOnce({
          store,
          dedupKey: `cycle_ended_inv:${code}:${subCycleId}`,
          tenantCode: code,
          restaurantName,
          ownerEmail: email,
          ownerPhone: phone,
          eventType: "invoice_generated",
          title: `30-Day Billing Invoice Generated (${createdInvoice.invoice_number})`,
          message: `Your 30-day Findine billing cycle has ended with ${currentCycleOrders} billable orders (₹${currentCycleAmount.toFixed(2)} payable). Please complete payment to continue using Findine.`,
          severity: "warning",
        });
      } else if (!existingCycleInv && currentCycleAmount === 0) {
        // ₹0 payable at end of 30-day cycle -> automatically roll into next 30-day cycle cleanly
        let nextStartMs = cycleEndMs;
        let nextCycleNum = sub.cycle_number + 1;
        while (nextStartMs + cycleDays * DAY_MS <= nowMs) {
          nextStartMs += cycleDays * DAY_MS;
          nextCycleNum += 1;
        }
        sub = {
          ...sub,
          id: `sub_${code}_c${nextCycleNum}`,
          cycle_number: nextCycleNum,
          cycle_start_at: new Date(nextStartMs).toISOString(),
          cycle_end_at: new Date(nextStartMs + cycleDays * DAY_MS).toISOString(),
          subscription_status: "ACTIVE",
          updated_at: nowIso,
        };
        store.subscriptions[code] = sub;
        mutated = true;
      }
    }

    const tenantInvoices = store.invoices
      .filter((inv) => inv.tenant_code === code)
      .sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at));

    const evalRes = evaluateAccessDecision({
      subscription: sub,
      accessControl: accessCtrl,
      invoices: tenantInvoices,
      currentCycleUnbilledAmount: currentCycleAmount,
      nowMs,
    });

    let auditEntry: AdminAccessAuditEntry | undefined;
    if (evalRes.scheduledBlockActivated) {
      const prevStatus = accessCtrl.access_status;
      accessCtrl = {
        ...accessCtrl,
        manual_block_active: true,
        access_status: "ADMIN_BLOCKED",
        updated_at: nowIso,
      };
      store.accessControls[code] = accessCtrl;
      auditEntry = createAuditEntry({
        restaurant_id: restaurantId,
        tenant_code: code,
        admin_id: "system",
        admin_email: accessCtrl.updated_by || "system",
        action: "scheduled_block_activated",
        previous_status: prevStatus,
        new_status: "ADMIN_BLOCKED",
        reason: accessCtrl.access_reason || "Scheduled block time reached",
        notes: accessCtrl.admin_note,
      });
      store.auditLogs = [auditEntry, ...store.auditLogs].slice(0, 2000);
      mutated = true;

      await emitBillingNotificationOnce({
        store,
        dedupKey: `sched_block:${code}:${accessCtrl.scheduled_block_at}`,
        tenantCode: code,
        restaurantName,
        ownerEmail: email,
        ownerPhone: phone,
        eventType: "access_blocked",
        title: "Account Restricted by Administrator",
        message: accessCtrl.access_reason || "Your scheduled Findine account restriction is now active.",
        severity: "critical",
      });
    } else if (evalRes.tempAccessJustExpired) {
      const prevExp = accessCtrl.access_expires_at;
      const nextFallbackStatus: AccessStatus = evalRes.decision.has_unpaid_invoice
        ? "PAYMENT_DUE"
        : "ACTIVE";
      accessCtrl = {
        ...accessCtrl,
        access_status: nextFallbackStatus,
        access_start_at: null,
        access_expires_at: null,
        access_reason: null,
        updated_at: nowIso,
      };
      store.accessControls[code] = accessCtrl;
      if (evalRes.decision.has_unpaid_invoice && sub.subscription_status !== "PAYMENT_DUE") {
        sub = { ...sub, subscription_status: "PAYMENT_DUE", updated_at: nowIso };
        store.subscriptions[code] = sub;
      }
      auditEntry = createAuditEntry({
        restaurant_id: restaurantId,
        tenant_code: code,
        admin_id: "system",
        admin_email: "system",
        action: "temp_access_expired",
        previous_status: "TEMPORARY_ACCESS",
        new_status: nextFallbackStatus,
        reason: `Temporary access expired at ${formatIstDateTime(prevExp)}`,
        notes: evalRes.decision.has_unpaid_invoice
          ? "Reverted to PAYMENT_DUE because invoice remains unpaid"
          : "Reverted to ACTIVE",
      });
      store.auditLogs = [auditEntry, ...store.auditLogs].slice(0, 2000);
      mutated = true;

      if (evalRes.decision.has_unpaid_invoice) {
        await emitBillingNotificationOnce({
          store,
          dedupKey: `temp_expired:${code}:${prevExp}`,
          tenantCode: code,
          restaurantName,
          ownerEmail: email,
          ownerPhone: phone,
          eventType: "billing_ended",
          title: "Temporary Access Expired — Payment Required",
          message: `Your temporary access ended on ${formatIstDateTime(prevExp)}. Please pay ₹${evalRes.decision.amount_due.toFixed(2)} to restore access.`,
          severity: "critical",
        });
      }
    } else if (accessCtrl.access_status !== evalRes.decision.effective_status && accessCtrl.access_status !== "TEMPORARY_ACCESS") {
      accessCtrl = {
        ...accessCtrl,
        access_status: evalRes.decision.effective_status,
        updated_at: nowIso,
      };
      store.accessControls[code] = accessCtrl;
      mutated = true;
    }

    // Ending-soon & temp-expiring-soon deduplicated reminders
    const remainingMs = Date.parse(sub.cycle_end_at) - nowMs;
    const isEndingSoon = remainingMs > 0 && remainingMs <= 3 * DAY_MS;
    if (isEndingSoon && currentCycleOrders > 0) {
      await emitBillingNotificationOnce({
        store,
        dedupKey: `ending_soon:${code}:${subCycleId}`,
        tenantCode: code,
        restaurantName,
        ownerEmail: email,
        ownerPhone: phone,
        eventType: "billing_ending_soon",
        title: "30-Day Billing Cycle Ending Soon",
        message: `Your 30-day cycle ends on ${formatIstDateTime(sub.cycle_end_at)}. Current usage: ${currentCycleOrders} billable orders (₹${currentCycleAmount.toFixed(2)}).`,
        severity: "info",
      });
      mutated = true;
    }

    if (evalRes.decision.temp_access_active && evalRes.decision.temp_access_expires_at) {
      const tempRemMs = Date.parse(evalRes.decision.temp_access_expires_at) - nowMs;
      if (tempRemMs > 0 && tempRemMs <= DAY_MS) {
        await emitBillingNotificationOnce({
          store,
          dedupKey: `temp_soon:${code}:${evalRes.decision.temp_access_expires_at}`,
          tenantCode: code,
          restaurantName,
          ownerEmail: email,
          ownerPhone: phone,
          eventType: "temp_access_expiring_soon",
          title: "Temporary Access Expiring Within 24 Hours",
          message: `Temporary access expires on ${evalRes.decision.temp_access_expires_ist}. Complete pending payment (₹${evalRes.decision.amount_due.toFixed(2)}) to avoid interruption.`,
          severity: "warning",
        });
        mutated = true;
      }
    }

    if (mutated) {
      writeBillingStoreLocal(store);
      invalidateBillingStoreCache();
      await syncBillingEntitiesToSupabase({
        subscription: sub,
        invoice: createdInvoice,
        accessControl: accessCtrl,
        charges: newCharges,
        audit: auditEntry,
      });
      if (newCharges.length > 0 || createdInvoice || evalRes.scheduledBlockActivated || evalRes.tempAccessJustExpired) {
        const evt = createdInvoice
          ? "invoice_generated"
          : evalRes.scheduledBlockActivated
          ? "account_blocked"
          : evalRes.tempAccessJustExpired
          ? "temp_access_updated"
          : "billing_updated";
        await Promise.allSettled([
          publishRealtimeEvent({
            scope: "billing",
            eventType: evt,
            tenantCode: code,
            entityId: createdInvoice?.id || sub.id,
            payload: {
              effective_status: evalRes.decision.effective_status,
              current_cycle_orders: currentCycleOrders,
              current_cycle_amount: currentCycleAmount,
              amount_due: evalRes.decision.amount_due,
            },
          }),
          publishRealtimeEvent({
            scope: "admin",
            eventType: evt,
            tenantCode: code,
            entityId: createdInvoice?.id || sub.id,
            payload: {
              tenant_code: code,
              effective_status: evalRes.decision.effective_status,
              amount_due: evalRes.decision.amount_due,
            },
          }),
        ]);
      }
    }

    const tenantTxs = store.transactions
      .filter((t) => t.tenant_code === code)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const lastPaidTx = tenantTxs.find((t) => t.payment_status === "SUCCESS") || null;
    const dueInvoice =
      tenantInvoices.find((i) => i.id === evalRes.decision.due_invoice_id) ||
      tenantInvoices.find((i) => i.payment_status !== "paid" && i.payment_status !== "waived") ||
      null;

    const elapsedMs = Math.max(0, nowMs - Date.parse(sub.cycle_start_at));
    const daysElapsed = Math.floor(elapsedMs / DAY_MS);
    const daysRemaining = Math.max(0, Math.ceil((Date.parse(sub.cycle_end_at) - nowMs) / DAY_MS));

    return {
      tenant_code: code,
      restaurant_id: restaurantId,
      restaurant_name: restaurantName,
      owner_name: ownerName,
      email,
      phone,
      city,
      subscription: sub,
      access_control: accessCtrl,
      decision: evalRes.decision,
      current_cycle_orders: currentCycleOrders,
      current_cycle_amount: currentCycleAmount,
      due_invoice: dueInvoice,
      invoices: tenantInvoices,
      transactions: tenantTxs,
      last_payment_at: lastPaidTx?.updated_at || dueInvoice?.paid_at || null,
      last_payment_ist: formatIstDateTime(lastPaidTx?.updated_at || dueInvoice?.paid_at || null),
      cycle_start_ist: formatIstDateTime(sub.cycle_start_at),
      cycle_end_ist: formatIstDateTime(sub.cycle_end_at),
      days_elapsed: daysElapsed,
      days_remaining: daysRemaining,
      is_cycle_ending_soon: isEndingSoon,
      recent_audit: store.auditLogs.filter((a) => a.tenant_code === code).slice(0, 30),
    };
  });
}

/**
 * Central API guard for all protected restaurant endpoints & public QR order creation.
 * Returns null if operational access is allowed, or a strict 402/403 NextResponse if denied.
 */
export async function enforceOperationalAccessGuard(
  rawTenantCode: string,
  opts?: { allowReadOnlyBilling?: boolean }
): Promise<{ allowed: true; summary: TenantBillingSummary } | { allowed: false; response: NextResponse; summary: TenantBillingSummary }> {
  const code = normalizeTenantCode(rawTenantCode);
  const summary = await reconcileTenantBilling(code);
  if (!summary) {
    // Unknown tenant falls back to existing 404/401 checks downstream
    return {
      allowed: false,
      summary: null as unknown as TenantBillingSummary,
      response: NextResponse.json({ ok: false, error: "Restaurant workspace not found." }, { status: 404 }),
    };
  }
  if (summary.decision.allowed || opts?.allowReadOnlyBilling) {
    return { allowed: true, summary };
  }
  return {
    allowed: false,
    summary,
    response: NextResponse.json(
      {
        ok: false,
        restricted: true,
        access_status: summary.decision.effective_status,
        title: summary.decision.title,
        error: summary.decision.message,
        decision: summary.decision,
        due_invoice: summary.due_invoice,
      },
      { status: summary.decision.http_status }
    ),
  };
}

/**
 * Initiate gateway checkout for a pending 30-day billing invoice (server-computed amount only).
 * Integrates YouPI-PG UPI / configured gateway & generates an idempotent BillingTransaction.
 */
export async function initiateInvoiceCheckout(params: {
  tenantCode: string;
  invoiceId?: string;
  method?: string;
  idempotencyKey?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  duplicate?: boolean;
  transaction?: BillingTransaction;
  invoice?: BillingInvoice;
  checkout?: {
    provider: string;
    upi_uri: string | null;
    gateway_order_id: string | null;
    checkout_url: string | null;
    amount: number;
    razorpay_key_id?: string | null;
    demo_webhook_supported?: boolean;
  };
}> {
  const summary = await reconcileTenantBilling(params.tenantCode);
  if (!summary) return { ok: false, error: "Restaurant not found." };

  const code = summary.tenant_code;
  return withKeyLock(`saas-billing:${code}`, async () => {
    const store = await loadBillingStore();
    const targetInv = params.invoiceId
      ? store.invoices.find((i) => i.id === params.invoiceId && i.tenant_code === code)
      : store.invoices.find(
          (i) =>
            i.tenant_code === code &&
            i.payment_status !== "paid" &&
            i.payment_status !== "waived" &&
            fromPaise(toPaise(i.total_amount) - toPaise(i.paid_amount)) > 0
        );

    if (!targetInv) {
      return { ok: false, error: "No pending billing invoice found for this restaurant." };
    }
    const amountDue = fromPaise(
      Math.max(0, toPaise(targetInv.total_amount) - toPaise(targetInv.paid_amount))
    );
    if (amountDue <= 0 || targetInv.payment_status === "paid") {
      return { ok: false, error: "Invoice is already settled." };
    }

    const idempKey =
      params.idempotencyKey?.trim() ||
      `bill_chk_${targetInv.id}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

    const existingTx = store.transactions.find((t) => t.idempotency_key === idempKey);
    if (existingTx) {
      return {
        ok: true,
        duplicate: true,
        transaction: existingTx,
        invoice: targetInv,
        checkout: {
          provider: existingTx.gateway_provider,
          upi_uri: existingTx.upi_uri,
          gateway_order_id: existingTx.gateway_order_id,
          checkout_url: null,
          amount: existingTx.amount,
        },
      };
    }

    const txId = `btx_${crypto.randomBytes(6).toString("hex")}`;
    const platformUpiVpa = process.env.FINDINE_PLATFORM_UPI_VPA || "findine@upi";
    const platformMerchant = process.env.FINDINE_PLATFORM_MERCHANT_NAME || "Findine SaaS";
    const upiUri = `upi://pay?pa=${encodeURIComponent(platformUpiVpa)}&pn=${encodeURIComponent(
      platformMerchant
    )}&am=${amountDue.toFixed(2)}&cu=INR&tr=${encodeURIComponent(txId)}&tn=${encodeURIComponent(
      `Findine Invoice ${targetInv.invoice_number}`
    )}`;

    let gatewayOrderId: string | null = `ord_fdn_${crypto.randomBytes(6).toString("hex")}`;
    let provider = "youpi_pg";
    let checkoutUrl: string | null = null;
    const rzpKey = process.env.RAZORPAY_KEY_ID || "";
    const rzpSecret = process.env.RAZORPAY_KEY_SECRET || "";

    // Optional real Razorpay Orders API when configured
    if (rzpKey && rzpSecret) {
      try {
        const authHdr = Buffer.from(`${rzpKey}:${rzpSecret}`).toString("base64");
        const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            Authorization: `Basic ${authHdr}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: toPaise(amountDue),
            currency: "INR",
            receipt: targetInv.invoice_number.slice(0, 40),
            notes: { tenant_code: code, invoice_id: targetInv.id },
          }),
        });
        if (rzpRes.ok) {
          const rzpData = await rzpRes.json();
          if (rzpData?.id) {
            gatewayOrderId = String(rzpData.id);
            provider = "razorpay";
          }
        }
      } catch {
        // fallback cleanly to YouPI-PG UPI checkout
      }
    } else if (process.env.YOUPI_PG_API_URL) {
      try {
        const ypRes = await fetch(`${process.env.YOUPI_PG_API_URL}/api/v1/payments`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": txId,
            ...(process.env.YOUPI_PG_API_KEY
              ? { Authorization: `Bearer ${process.env.YOUPI_PG_API_KEY}` }
              : {}),
          },
          body: JSON.stringify({
            amount: amountDue,
            currency: "INR",
            orderId: targetInv.invoice_number,
            customerName: summary.owner_name,
            customerEmail: summary.email,
            customerPhone: summary.phone,
          }),
        });
        if (ypRes.ok) {
          const ypData = await ypRes.json();
          gatewayOrderId = ypData?.paymentId || ypData?.id || gatewayOrderId;
          checkoutUrl = ypData?.checkoutUrl || null;
        }
      } catch {
        // fallback to native UPI intent
      }
    }

    const nowIso = new Date().toISOString();
    const tx: BillingTransaction = {
      id: txId,
      restaurant_id: summary.restaurant_id,
      tenant_code: code,
      invoice_id: targetInv.id,
      gateway_provider: provider,
      gateway_order_id: gatewayOrderId,
      gateway_transaction_id: null,
      idempotency_key: idempKey,
      amount: amountDue,
      payment_status: "INITIATED",
      payment_method: params.method || "upi",
      upi_uri: upiUri,
      utr: null,
      webhook_event_id: null,
      failure_reason: null,
      created_at: nowIso,
      updated_at: nowIso,
    };

    targetInv.payment_status = "payment_pending";
    store.transactions = [tx, ...store.transactions];
    writeBillingStoreLocal(store);
    invalidateBillingStoreCache();
    await syncBillingEntitiesToSupabase({ invoice: targetInv, transaction: tx });

    return {
      ok: true,
      transaction: tx,
      invoice: targetInv,
      checkout: {
        provider,
        upi_uri: upiUri,
        gateway_order_id: gatewayOrderId,
        checkout_url: checkoutUrl,
        amount: amountDue,
        razorpay_key_id: rzpKey || null,
        demo_webhook_supported: process.env.NODE_ENV !== "production",
      },
    };
  });
}

/**
 * Verified backend settlement/webhook processor.
 * Never trusts client-side claims; requires verified gateway HMAC signature or verified Super Admin action.
 * Handles pending, failed, duplicate webhooks, partial payments, and full cycle unlock.
 */
export async function settleOrUpdateBillingTransaction(params: {
  tenantCode: string;
  invoiceId: string;
  txId?: string;
  gatewayTransactionId?: string;
  webhookEventId?: string;
  status: "PENDING" | "SUCCESS" | "FAILED";
  amount?: number;
  method?: string;
  utr?: string;
  failureReason?: string;
  actor: string;
  nowMs?: number;
}): Promise<{
  ok: boolean;
  error?: string;
  duplicate?: boolean;
  unlocked?: boolean;
  message?: string;
  invoice?: BillingInvoice;
  transaction?: BillingTransaction;
  summary?: TenantBillingSummary | null;
}> {
  const code = normalizeTenantCode(params.tenantCode);
  const res = await withKeyLock(`saas-billing:${code}`, async () => {
    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const store = await loadBillingStore();

    // Idempotent duplicate webhook / gateway transaction protection
    if (params.webhookEventId) {
      const dupWebhook = store.transactions.find(
        (t) => t.webhook_event_id === params.webhookEventId
      );
      if (dupWebhook) {
        const inv = store.invoices.find((i) => i.id === dupWebhook.invoice_id);
        return {
          ok: true,
          duplicate: true,
          unlocked: false,
          message: "Duplicate webhook ignored cleanly.",
          invoice: inv,
          transaction: dupWebhook,
        };
      }
    }
    if (params.gatewayTransactionId) {
      const dupGw = store.transactions.find(
        (t) =>
          t.gateway_transaction_id === params.gatewayTransactionId &&
          t.payment_status === "SUCCESS"
      );
      if (dupGw) {
        const inv = store.invoices.find((i) => i.id === dupGw.invoice_id);
        return {
          ok: true,
          duplicate: true,
          unlocked: false,
          message: "Gateway transaction already processed.",
          invoice: inv,
          transaction: dupGw,
        };
      }
    }

    const inv = store.invoices.find(
      (i) => i.id === params.invoiceId && i.tenant_code === code
    );
    if (!inv) return { ok: false, error: "Billing invoice not found." };

    let tx = params.txId
      ? store.transactions.find((t) => t.id === params.txId && t.tenant_code === code)
      : store.transactions.find(
          (t) => t.invoice_id === inv.id && t.payment_status !== "SUCCESS"
        );

    const remainingDue = fromPaise(
      Math.max(0, toPaise(inv.total_amount) - toPaise(inv.paid_amount))
    );
    const txAmount =
      params.amount !== undefined && Number.isFinite(params.amount)
        ? fromPaise(toPaise(params.amount))
        : tx?.amount ?? remainingDue;

    if (!tx) {
      tx = {
        id: `btx_${crypto.randomBytes(6).toString("hex")}`,
        restaurant_id: inv.restaurant_id,
        tenant_code: code,
        invoice_id: inv.id,
        gateway_provider: "youpi_pg",
        gateway_order_id: null,
        gateway_transaction_id: params.gatewayTransactionId || null,
        idempotency_key:
          params.webhookEventId ||
          params.gatewayTransactionId ||
          `btx_direct_${inv.id}_${nowMs}`,
        amount: txAmount,
        payment_status: "INITIATED",
        payment_method: params.method || "upi",
        upi_uri: null,
        utr: params.utr || null,
        webhook_event_id: params.webhookEventId || null,
        failure_reason: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.transactions = [tx, ...store.transactions];
    }

    if (tx.payment_status === "SUCCESS" && params.status === "SUCCESS") {
      return {
        ok: true,
        duplicate: true,
        unlocked: false,
        message: "Payment already verified and settled.",
        invoice: inv,
        transaction: tx,
      };
    }

    tx.gateway_transaction_id = params.gatewayTransactionId || tx.gateway_transaction_id;
    tx.webhook_event_id = params.webhookEventId || tx.webhook_event_id;
    tx.utr = params.utr || tx.utr;
    tx.payment_method = params.method || tx.payment_method;
    tx.updated_at = nowIso;

    const settings = await getPlatformSettingsDb();
    const tenantMeta = await findAdminTenantDb({ tenant_code: code });
    const restName = tenantMeta?.restaurant_name || code;

    if (params.status === "PENDING") {
      tx.payment_status = "PENDING";
      inv.payment_status = "payment_pending";
      writeBillingStoreLocal(store);
      invalidateBillingStoreCache();
      await syncBillingEntitiesToSupabase({ invoice: inv, transaction: tx });
      return {
        ok: true,
        unlocked: false,
        message: "Payment is pending confirmation. Access remains restricted until verification completes.",
        invoice: inv,
        transaction: tx,
      };
    }

    if (params.status === "FAILED") {
      tx.payment_status = "FAILED";
      tx.failure_reason = params.failureReason || "Gateway payment failed";
      inv.payment_status = inv.paid_amount > 0 ? "partially_paid" : "failed";
      const audit = createAuditEntry({
        restaurant_id: inv.restaurant_id,
        tenant_code: code,
        admin_id: params.actor,
        admin_email: params.actor,
        action: "billing_payment_failed",
        previous_status: store.accessControls[code]?.access_status || "PAYMENT_DUE",
        new_status: "PAYMENT_DUE",
        reason: tx.failure_reason,
        notes: `Invoice ${inv.invoice_number}`,
      });
      store.auditLogs = [audit, ...store.auditLogs].slice(0, 2000);
      await emitBillingNotificationOnce({
        store,
        dedupKey: `pay_failed:${tx.id}`,
        tenantCode: code,
        restaurantName: restName,
        ownerEmail: tenantMeta?.email,
        ownerPhone: tenantMeta?.phone,
        eventType: "payment_failed",
        title: `Billing Payment Failed (${inv.invoice_number})`,
        message: `Payment of ₹${tx.amount.toFixed(2)} failed: ${tx.failure_reason}. Please retry to restore account access.`,
        severity: "critical",
      });
      writeBillingStoreLocal(store);
      invalidateBillingStoreCache();
      await syncBillingEntitiesToSupabase({ invoice: inv, transaction: tx, audit });
      return {
        ok: true,
        unlocked: false,
        message: "Payment failed. Please retry.",
        invoice: inv,
        transaction: tx,
      };
    }

    // Verified SUCCESS settlement
    tx.payment_status = "SUCCESS";
    tx.failure_reason = null;
    inv.paid_amount = fromPaise(toPaise(inv.paid_amount) + toPaise(txAmount));
    const fullPaid = toPaise(inv.paid_amount) >= toPaise(inv.total_amount);
    inv.payment_status = fullPaid ? "paid" : "partially_paid";

    let unlocked = false;
    let sub = store.subscriptions[code];
    let accessCtrl = store.accessControls[code];
    let audit: AdminAccessAuditEntry | undefined;

    if (fullPaid) {
      inv.paid_at = nowIso;
      const cycleDays = Math.max(1, Number(settings.billing_cycle_days || 30));
      if (sub) {
        const nextNum = sub.cycle_number + 1;
        sub = {
          ...sub,
          id: `sub_${code}_c${nextNum}`,
          cycle_number: nextNum,
          cycle_start_at: nowIso,
          cycle_end_at: new Date(nowMs + cycleDays * DAY_MS).toISOString(),
          subscription_status: "ACTIVE",
          updated_at: nowIso,
        };
        store.subscriptions[code] = sub;
      }

      if (accessCtrl) {
        const prev = accessCtrl.access_status;
        if (!accessCtrl.manual_block_active && !accessCtrl.suspended_active) {
          accessCtrl = {
            ...accessCtrl,
            access_status: "ACTIVE",
            access_start_at: null,
            access_expires_at: null,
            access_reason: null,
            updated_at: nowIso,
          };
          store.accessControls[code] = accessCtrl;
          unlocked = true;
        }
        audit = createAuditEntry({
          restaurant_id: inv.restaurant_id,
          tenant_code: code,
          admin_id: params.actor,
          admin_email: params.actor,
          action: "billing_payment_settled",
          previous_status: prev,
          new_status: accessCtrl.access_status,
          reason: `Invoice ${inv.invoice_number} paid (₹${inv.total_amount.toFixed(2)})`,
          notes: `Gateway Tx: ${tx.gateway_transaction_id || tx.id}`,
        });
        store.auditLogs = [audit, ...store.auditLogs].slice(0, 2000);
      }

      // Non-destructively settle legacy state ledger entries & reset legacy billingCycleStart
      const stateRes = await getTenantStateCached(code);
      if (stateRes.found && stateRes.state) {
        const invEndMs = Date.parse(inv.cycle_end_at);
        const prevLedger = Array.isArray(stateRes.state.ledger) ? stateRes.state.ledger : [];
        const updatedState: TenantStateBlob = {
          ...stateRes.state,
          billingCycleStart: nowIso,
          ledger: prevLedger.map((entry) => {
            const bMs = Date.parse(String(entry.billed_at || nowIso));
            if (entry.status === "charged" && (!Number.isFinite(invEndMs) || bMs <= invEndMs)) {
              return { ...entry, status: "settled", settled_at: nowIso };
            }
            return entry;
          }),
        };
        await saveDashboardTenantStateAtomic(code, updatedState).catch(() => {});
      }

      if (tenantMeta) {
        await upsertAdminTenantDb({
          ...tenantMeta,
          email: tenantMeta.email,
          settled_income: fromPaise(toPaise(tenantMeta.settled_income) + toPaise(inv.total_amount)),
          pending_payment: 0,
        }).catch(() => {});
      }

      await emitBillingNotificationOnce({
        store,
        dedupKey: `pay_success:${inv.id}`,
        tenantCode: code,
        restaurantName: restName,
        ownerEmail: tenantMeta?.email,
        ownerPhone: tenantMeta?.phone,
        eventType: "payment_success",
        title: "Payment Successful — Account Active",
        message: "Payment successful! Your Findine account is active again.",
        severity: "info",
      });
    }

    writeBillingStoreLocal(store);
    invalidateBillingStoreCache();
    await syncBillingEntitiesToSupabase({
      subscription: sub,
      invoice: inv,
      accessControl: accessCtrl,
      transaction: tx,
      audit,
    });
    await Promise.allSettled([
      publishRealtimeEvent({
        scope: "billing",
        eventType: fullPaid ? "payment_confirmed" : "billing_updated",
        tenantCode: code,
        entityId: inv.id,
        payload: {
          unlocked,
          invoice_id: inv.id,
          payment_status: inv.payment_status,
          effective_status: accessCtrl?.access_status || (unlocked ? "ACTIVE" : "PAYMENT_DUE"),
        },
      }),
      publishRealtimeEvent({
        scope: "admin",
        eventType: fullPaid ? "payment_confirmed" : "billing_updated",
        tenantCode: code,
        entityId: inv.id,
        payload: {
          tenant_code: code,
          unlocked,
          amount: tx.amount,
          payment_status: inv.payment_status,
        },
      }),
    ]);

    return {
      ok: true,
      unlocked,
      message: fullPaid
        ? "Payment successful! Your Findine account is active again."
        : `Partial payment of ₹${txAmount.toFixed(2)} recorded.`,
      invoice: inv,
      transaction: tx,
    };
  });

  if (!res.ok) return res;
  const refreshed = await reconcileTenantBilling(code, { nowMs: params.nowMs });
  return { ...res, summary: refreshed };
}

// ─── Admin Access Control Mutations ─────────────────────────────────────────

export async function adminBlockRestaurant(params: {
  tenantCode: string;
  adminId: string;
  adminEmail: string;
  reason: string;
  notes?: string;
  immediate?: boolean;
  scheduledAtUtc?: string | null;
  nowMs?: number;
}): Promise<TenantBillingSummary | null> {
  const code = normalizeTenantCode(params.tenantCode);
  const existing = await reconcileTenantBilling(code, { nowMs: params.nowMs });
  if (!existing) return null;

  await withKeyLock(`saas-billing:${code}`, async () => {
    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const store = await loadBillingStore();
    const current = store.accessControls[code] || existing.access_control;
    const isImmediate = params.immediate !== false || !params.scheduledAtUtc;
    const prevStatus = existing.decision.effective_status;

    const updated: RestaurantAccessControl = {
      ...current,
      manual_block_active: isImmediate,
      scheduled_block_at: isImmediate ? null : params.scheduledAtUtc || null,
      access_status: isImmediate ? "ADMIN_BLOCKED" : current.access_status,
      access_reason: params.reason.trim(),
      admin_note: params.notes?.trim() || current.admin_note || null,
      updated_by: params.adminEmail,
      updated_at: nowIso,
    };
    store.accessControls[code] = updated;

    const audit = createAuditEntry({
      restaurant_id: existing.restaurant_id,
      tenant_code: code,
      admin_id: params.adminId,
      admin_email: params.adminEmail,
      action: isImmediate ? "admin_block_immediate" : "admin_block_scheduled",
      previous_status: prevStatus,
      new_status: isImmediate ? "ADMIN_BLOCKED" : `${prevStatus} (scheduled: ${params.scheduledAtUtc})`,
      reason: params.reason.trim(),
      notes: params.notes?.trim() || null,
    });
    store.auditLogs = [audit, ...store.auditLogs].slice(0, 2000);

    if (isImmediate) {
      const tenantMeta = await findAdminTenantDb({ tenant_code: code });
      if (tenantMeta) {
        await upsertAdminTenantDb({
          ...tenantMeta,
          email: tenantMeta.email,
          blocked: true,
          blocked_at: nowIso,
          account_status: "suspended",
          suspended_reason: params.reason.trim(),
        }).catch(() => {});
      }
      await emitBillingNotificationOnce({
        store,
        dedupKey: `admin_block:${code}:${nowIso}`,
        tenantCode: code,
        restaurantName: existing.restaurant_name,
        ownerEmail: existing.email,
        ownerPhone: existing.phone,
        eventType: "access_blocked",
        title: "Account Restricted by Findine Admin",
        message: params.reason.trim(),
        severity: "critical",
      });
    }

    writeBillingStoreLocal(store);
    invalidateBillingStoreCache();
    await syncBillingEntitiesToSupabase({ accessControl: updated, audit });
    if (isImmediate) {
      await Promise.allSettled([
        publishRealtimeEvent({
          scope: "billing",
          eventType: "account_blocked",
          tenantCode: code,
          entityId: code,
          payload: { effective_status: "ADMIN_BLOCKED", reason: params.reason.trim() },
        }),
        publishRealtimeEvent({
          scope: "tenant",
          eventType: "account_blocked",
          tenantCode: code,
          entityId: code,
          payload: { effective_status: "ADMIN_BLOCKED", reason: params.reason.trim() },
        }),
        publishRealtimeEvent({
          scope: "admin",
          eventType: "account_blocked",
          tenantCode: code,
          entityId: code,
          payload: { tenant_code: code, effective_status: "ADMIN_BLOCKED" },
        }),
      ]);
    }
  });

  return reconcileTenantBilling(code, { nowMs: params.nowMs });
}

export async function adminUnblockRestaurant(params: {
  tenantCode: string;
  adminId: string;
  adminEmail: string;
  reason?: string;
  notes?: string;
  nowMs?: number;
}): Promise<TenantBillingSummary | null> {
  const code = normalizeTenantCode(params.tenantCode);
  const existing = await reconcileTenantBilling(code, { nowMs: params.nowMs });
  if (!existing) return null;

  await withKeyLock(`saas-billing:${code}`, async () => {
    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const store = await loadBillingStore();
    const current = store.accessControls[code] || existing.access_control;
    const prevStatus = existing.decision.effective_status;

    const updated: RestaurantAccessControl = {
      ...current,
      manual_block_active: false,
      suspended_active: false,
      scheduled_block_at: null,
      access_status: "ACTIVE",
      updated_by: params.adminEmail,
      updated_at: nowIso,
    };
    store.accessControls[code] = updated;

    // Sync tenant metadata so legacy login/block checks unlock if billing is valid
    const tenantMeta = await findAdminTenantDb({ tenant_code: code });
    if (tenantMeta) {
      await upsertAdminTenantDb({
        ...tenantMeta,
        email: tenantMeta.email,
        blocked: false,
        blocked_at: undefined,
        account_status: "active",
        suspended_reason: undefined,
      }).catch(() => {});
    }

    // Re-evaluate post-unblock: never auto-bypass unpaid overdue billing!
    const tenantInvoices = store.invoices.filter((i) => i.tenant_code === code);
    const postEval = evaluateAccessDecision({
      subscription: store.subscriptions[code] || existing.subscription,
      accessControl: updated,
      invoices: tenantInvoices,
      currentCycleUnbilledAmount: existing.current_cycle_amount,
      nowMs,
    });
    updated.access_status = postEval.decision.effective_status;
    store.accessControls[code] = updated;

    const audit = createAuditEntry({
      restaurant_id: existing.restaurant_id,
      tenant_code: code,
      admin_id: params.adminId,
      admin_email: params.adminEmail,
      action: "admin_unblock",
      previous_status: prevStatus,
      new_status: updated.access_status,
      reason: params.reason?.trim() || "Unblocked by administrator",
      notes: params.notes?.trim() || null,
    });
    store.auditLogs = [audit, ...store.auditLogs].slice(0, 2000);

    if (postEval.decision.allowed) {
      await emitBillingNotificationOnce({
        store,
        dedupKey: `access_restored:${code}:${nowIso}`,
        tenantCode: code,
        restaurantName: existing.restaurant_name,
        ownerEmail: existing.email,
        ownerPhone: existing.phone,
        eventType: "access_restored",
        title: "Account Access Restored",
        message: "Your Findine restaurant workspace access has been restored by an administrator.",
        severity: "info",
      });
    }

    writeBillingStoreLocal(store);
    invalidateBillingStoreCache();
    await syncBillingEntitiesToSupabase({ accessControl: updated, audit });
    await Promise.allSettled([
      publishRealtimeEvent({
        scope: "billing",
        eventType: "account_unblocked",
        tenantCode: code,
        entityId: code,
        payload: { effective_status: updated.access_status },
      }),
      publishRealtimeEvent({
        scope: "admin",
        eventType: "account_unblocked",
        tenantCode: code,
        entityId: code,
        payload: { tenant_code: code, effective_status: updated.access_status },
      }),
    ]);
  });

  return reconcileTenantBilling(code, { nowMs: params.nowMs });
}

export async function adminSetTemporaryAccess(params: {
  tenantCode: string;
  adminId: string;
  adminEmail: string;
  startAtUtc?: string | null;
  expiresAtUtc: string;
  reason: string;
  notes?: string;
  actionName?: "grant_temp_access" | "set_access_expiry" | "extend_temp_access";
  nowMs?: number;
}): Promise<TenantBillingSummary | null> {
  const code = normalizeTenantCode(params.tenantCode);
  const existing = await reconcileTenantBilling(code, { nowMs: params.nowMs });
  if (!existing) return null;

  await withKeyLock(`saas-billing:${code}`, async () => {
    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const store = await loadBillingStore();
    const current = store.accessControls[code] || existing.access_control;
    const prevStatus = existing.decision.effective_status;
    const prevExp = current.access_expires_at;

    const updated: RestaurantAccessControl = {
      ...current,
      // IMPORTANT: NEVER clear manual_block_active — manual ADMIN_BLOCKED takes priority over temporary access!
      access_status: current.manual_block_active ? "ADMIN_BLOCKED" : "TEMPORARY_ACCESS",
      access_start_at: params.startAtUtc || current.access_start_at || nowIso,
      access_expires_at: params.expiresAtUtc,
      access_reason: params.reason.trim(),
      admin_note: params.notes?.trim() || current.admin_note || null,
      updated_by: params.adminEmail,
      updated_at: nowIso,
    };
    store.accessControls[code] = updated;

    const audit = createAuditEntry({
      restaurant_id: existing.restaurant_id,
      tenant_code: code,
      admin_id: params.adminId,
      admin_email: params.adminEmail,
      action: params.actionName || "grant_temp_access",
      previous_status: prevStatus,
      new_status: updated.access_status,
      reason: params.reason.trim(),
      notes: params.notes?.trim() || `Expires: ${formatIstDateTime(params.expiresAtUtc)}`,
      metadata: {
        previous_expires_at: prevExp,
        new_expires_at: params.expiresAtUtc,
        billing_cycle_unchanged: true,
      },
    });
    store.auditLogs = [audit, ...store.auditLogs].slice(0, 2000);

    await emitBillingNotificationOnce({
      store,
      dedupKey: `temp_granted:${code}:${params.expiresAtUtc}`,
      tenantCode: code,
      restaurantName: existing.restaurant_name,
      ownerEmail: existing.email,
      ownerPhone: existing.phone,
      eventType: "temp_access_granted",
      title: "Temporary Access Granted",
      message: `Findine granted temporary access until ${formatIstDateTime(params.expiresAtUtc)}. Reason: ${params.reason.trim()}.`,
      severity: "info",
    });

    writeBillingStoreLocal(store);
    invalidateBillingStoreCache();
    await syncBillingEntitiesToSupabase({ accessControl: updated, audit });
    await Promise.allSettled([
      publishRealtimeEvent({
        scope: "billing",
        eventType: "temp_access_updated",
        tenantCode: code,
        entityId: code,
        payload: {
          effective_status: updated.access_status,
          expires_at: params.expiresAtUtc,
        },
      }),
      publishRealtimeEvent({
        scope: "admin",
        eventType: "temp_access_updated",
        tenantCode: code,
        entityId: code,
        payload: { tenant_code: code, effective_status: updated.access_status },
      }),
    ]);
  });

  return reconcileTenantBilling(code, { nowMs: params.nowMs });
}

export async function adminRemoveTemporaryAccess(params: {
  tenantCode: string;
  adminId: string;
  adminEmail: string;
  reason?: string;
  nowMs?: number;
}): Promise<TenantBillingSummary | null> {
  const code = normalizeTenantCode(params.tenantCode);
  const existing = await reconcileTenantBilling(code, { nowMs: params.nowMs });
  if (!existing) return null;

  await withKeyLock(`saas-billing:${code}`, async () => {
    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const store = await loadBillingStore();
    const current = store.accessControls[code] || existing.access_control;
    const prevStatus = existing.decision.effective_status;

    const updated: RestaurantAccessControl = {
      ...current,
      access_status: current.manual_block_active ? "ADMIN_BLOCKED" : "ACTIVE",
      access_start_at: null,
      access_expires_at: null,
      updated_by: params.adminEmail,
      updated_at: nowIso,
    };

    const tenantInvoices = store.invoices.filter((i) => i.tenant_code === code);
    const postEval = evaluateAccessDecision({
      subscription: store.subscriptions[code] || existing.subscription,
      accessControl: updated,
      invoices: tenantInvoices,
      currentCycleUnbilledAmount: existing.current_cycle_amount,
      nowMs,
    });
    updated.access_status = postEval.decision.effective_status;
    store.accessControls[code] = updated;

    const audit = createAuditEntry({
      restaurant_id: existing.restaurant_id,
      tenant_code: code,
      admin_id: params.adminId,
      admin_email: params.adminEmail,
      action: "remove_temp_access",
      previous_status: prevStatus,
      new_status: updated.access_status,
      reason: params.reason?.trim() || "Temporary access removed by administrator",
      notes: null,
    });
    store.auditLogs = [audit, ...store.auditLogs].slice(0, 2000);

    writeBillingStoreLocal(store);
    invalidateBillingStoreCache();
    await syncBillingEntitiesToSupabase({ accessControl: updated, audit });
    await Promise.allSettled([
      publishRealtimeEvent({
        scope: "billing",
        eventType: "temp_access_updated",
        tenantCode: code,
        entityId: code,
        payload: { effective_status: updated.access_status },
      }),
      publishRealtimeEvent({
        scope: "admin",
        eventType: "temp_access_updated",
        tenantCode: code,
        entityId: code,
        payload: { tenant_code: code, effective_status: updated.access_status },
      }),
    ]);
  });

  return reconcileTenantBilling(code, { nowMs: params.nowMs });
}

/**
 * Aggregates full overview metrics & directory for Admin "Restaurant Billing & Access Management"
 */
export async function buildAdminBillingAccessOverview(nowMs = Date.now()) {
  const tenants = await listAdminTenantsDb();
  const localStates = readLocalTenantStates();

  const knownCodes = new Map<string, AdminTenantRecord | null>();
  for (const t of tenants) {
    const code = normalizeTenantCode(t.tenant_code);
    if (code && code !== "FN-000000") knownCodes.set(code, t);
  }
  for (const code of Object.keys(localStates)) {
    const clean = normalizeTenantCode(code);
    if (clean && clean !== "FN-000000" && !knownCodes.has(clean)) {
      knownCodes.set(clean, null);
    }
  }

  const summaries: TenantBillingSummary[] = [];
  for (const [code, tMeta] of knownCodes.entries()) {
    const s = await reconcileTenantBilling(code, {
      nowMs,
      preloadedTenant: tMeta,
      preloadedState: localStates[code] ?? undefined,
    });
    if (s) summaries.push(s);
  }

  summaries.sort((a, b) => Date.parse(b.subscription.updated_at) - Date.parse(a.subscription.updated_at));

  const store = await loadBillingStore();
  const now = new Date(nowMs);
  const startOfThisMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const startOfPrevMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1);

  const paidTxs = store.transactions.filter((t) => t.payment_status === "SUCCESS");
  const revenueThisMonth = fromPaise(
    paidTxs
      .filter((t) => Date.parse(t.updated_at) >= startOfThisMonth)
      .reduce((s, t) => s + toPaise(t.amount), 0)
  );
  const revenuePrevCycle = fromPaise(
    paidTxs
      .filter((t) => {
        const ms = Date.parse(t.updated_at);
        return ms >= startOfPrevMonth && ms < startOfThisMonth;
      })
      .reduce((s, t) => s + toPaise(t.amount), 0)
  );

  const upcomingThresholdMs = 5 * DAY_MS;
  const expiringTempAccess = summaries
    .filter((s) => s.decision.temp_access_active && s.decision.temp_access_expires_at)
    .sort(
      (a, b) =>
        Date.parse(a.decision.temp_access_expires_at || "") -
        Date.parse(b.decision.temp_access_expires_at || "")
    )
    .map((s) => ({
      tenant_code: s.tenant_code,
      restaurant_name: s.restaurant_name,
      owner_name: s.owner_name,
      expires_at: s.decision.temp_access_expires_at,
      expires_at_ist: s.decision.temp_access_expires_ist,
      amount_pending: s.decision.amount_due,
      reason: s.decision.temp_access_reason || "—",
      granted_by: s.access_control.updated_by || "admin",
      cycle_end_ist: s.cycle_end_ist,
    }));

  const kpis = {
    total_restaurants: summaries.length,
    active_restaurants: summaries.filter((s) => s.decision.effective_status === "ACTIVE").length,
    payment_due_restaurants: summaries.filter((s) => s.decision.effective_status === "PAYMENT_DUE").length,
    admin_blocked_restaurants: summaries.filter((s) => s.decision.effective_status === "ADMIN_BLOCKED").length,
    temp_access_restaurants: summaries.filter((s) => s.decision.effective_status === "TEMPORARY_ACCESS").length,
    suspended_restaurants: summaries.filter((s) => s.decision.effective_status === "SUSPENDED").length,
    total_outstanding_payments: fromPaise(
      summaries.reduce((acc, s) => acc + toPaise(s.decision.amount_due), 0)
    ),
    revenue_collected_this_month: revenueThisMonth,
    revenue_collected_previous_cycle: revenuePrevCycle,
    upcoming_billing_expiries: summaries.filter((s) => {
      const rem = Date.parse(s.subscription.cycle_end_at) - nowMs;
      return rem > 0 && rem <= upcomingThresholdMs;
    }).length,
  };

  return {
    kpis,
    restaurants: summaries,
    expiring_temp_access: expiringTempAccess,
    audit_logs: store.auditLogs.slice(0, 200),
  };
}

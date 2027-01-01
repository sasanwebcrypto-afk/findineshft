import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

// Isolate billing store file into unique test tmp file so production tmp state is untouched
const TEST_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const TEST_BILLING_FILE = path.join(os.tmpdir(), `findine_test_billing_${TEST_ID}.json`);
process.env.FINDINE_BILLING_STORE_FILE = TEST_BILLING_FILE;
process.env.NODE_ENV = "test";

// Stub temp store modules cleanly via in-memory backing so Supabase is bypassed and local writes stay isolated
const memTenantStates = {};
const memTenants = [];

const moduleCache = new Map();
function loadTsModule(relPath) {
  const abs = path.resolve(process.cwd(), relPath);
  if (moduleCache.has(abs)) return moduleCache.get(abs).exports;
  const src = fs.readFileSync(abs, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: abs,
  });
  const mod = { exports: {} };
  moduleCache.set(abs, mod);
  const fn = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`,
    { filename: abs }
  );

  const localRequire = (spec) => {
    if (spec === "next/server") {
      return {
        NextResponse: {
          json: (body, init) => ({ body, status: init?.status ?? 200 }),
        },
      };
    }
    if (spec === "@/lib/supabase/admin") {
      return { getSupabaseAdmin: () => null };
    }
    if (spec === "@/lib/realtimeBus") {
      return { publishRealtimeEvent: async () => ({}) };
    }
    if (spec === "@/lib/authStore") {
      return {
        escapeHtml: (s) => String(s),
        sendResendEmail: async () => ({ sentViaResend: false }),
      };
    }
    if (spec === "@/lib/adminStore") {
      return {
        getPlatformSettingsDb: async () => ({
          id: "default",
          fee_per_order_inr: 1,
          billing_cycle_days: 30,
          eligible_order_statuses: ["completed", "served"],
          exclude_cancelled: true,
          exclude_refunded: true,
          exclude_test_orders: true,
        }),
        createAdminNotificationDb: async () => ({}),
        maskPhone: (p) => String(p || ""),
        recordSmsLog: async () => ({}),
      };
    }
    if (spec === "@/lib/tenantAdminStore") {
      return {
        findAdminTenantDb: async ({ tenant_code }) =>
          memTenants.find((t) => t.tenant_code === String(tenant_code || "").toUpperCase()) || null,
        listAdminTenantsDb: async () => [...memTenants],
        upsertAdminTenantDb: async (patch) => {
          const idx = memTenants.findIndex((t) => t.tenant_code === patch.tenant_code);
          if (idx >= 0) {
            memTenants[idx] = { ...memTenants[idx], ...patch };
            return memTenants[idx];
          }
          memTenants.push(patch);
          return patch;
        },
      };
    }
    if (spec === "@/lib/tenantStateStore") {
      return {
        normalizeTenantCode: (c) => String(c || "").trim().toUpperCase(),
        getTenantStateCached: async (c) => {
          const code = String(c || "").trim().toUpperCase();
          return memTenantStates[code]
            ? { found: true, state: memTenantStates[code] }
            : { found: false, state: null };
        },
        readLocalTenantStates: () => ({ ...memTenantStates }),
        saveDashboardTenantStateAtomic: async (c, st) => {
          memTenantStates[String(c || "").trim().toUpperCase()] = st;
          return st;
        },
      };
    }
    if (spec.startsWith("@/")) {
      const candidate = path.resolve(process.cwd(), "src", spec.slice(2)) + ".ts";
      if (fs.existsSync(candidate)) return loadTsModule(path.relative(process.cwd(), candidate));
    }
    return require(spec);
  };

  fn(mod.exports, localRequire, mod, abs, path.dirname(abs));
  return mod.exports;
}

const saas = loadTsModule("src/lib/saasBillingEngine.ts");

function makeOrders(count, startIso, prefix = "ORD", status = "completed") {
  const startMs = Date.parse(startIso);
  return Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
    order_number: `${prefix}-${idx + 1}`,
    status,
    source: idx % 2 === 0 ? "qr" : "pos",
    items: [{ menu_item_id: "m1", name: "Item", quantity: 1, unit_price: 100 }],
    total_amount: 100,
    created_at: new Date(startMs + (idx + 1) * 60_000).toISOString(),
    completed_at: new Date(startMs + (idx + 1) * 60_000).toISOString(),
  }));
}

async function run() {
  const DAY = 86_400_000;
  const startIso = "2026-12-01T00:00:00.000Z";
  const startMs = Date.parse(startIso);
  const code = "FN-880001";

  // Seed Restaurant A with 300 eligible orders, plus cancelled/failed/test/held orders (above old ₹200 ceiling!)
  memTenants.push({
    id: "org-880001",
    tenant_code: code,
    restaurant_name: "ABC Restaurant",
    owner_name: "Arjun Verma",
    email: "abc@restaurant.in",
    phone: "9876543210",
    city: "Surat",
    blocked: false,
    account_status: "active",
    total_orders: 305,
    settled_income: 0,
    pending_payment: 0,
    created_at: startIso,
    last_active_at: startIso,
  });

  memTenantStates[code] = {
    org: {
      id: "org-880001",
      name: "ABC Restaurant",
      tenant_code: code,
      email: "abc@restaurant.in",
      phone: "9876543210",
    },
    outlets: [{ id: "out-1", name: "Main", city: "Surat" }],
    billingCycleStart: startIso,
    ledger: [],
    orders: [
      ...makeOrders(300, startIso, "ORD", "completed"),
      ...makeOrders(3, startIso, "CANC", "cancelled"),
      ...makeOrders(2, startIso, "FAIL", "failed"),
      ...makeOrders(2, startIso, "TEST", "completed"),
      {
        id: "held-1",
        order_number: "ORD-HELD",
        status: "completed",
        is_held: true,
        items: [{ menu_item_id: "m1", name: "Item", quantity: 1 }],
        created_at: new Date(startMs + 5000).toISOString(),
      },
    ],
  };

  // Scenario 1: Active 30-day cycle accumulates ₹300 (> ₹200 cap removed!), ignoring cancelled/failed/test/held
  const s1 = await saas.reconcileTenantBilling(code, { nowMs: startMs + 15 * DAY });
  assert.equal(s1.current_cycle_orders, 300);
  assert.equal(s1.current_cycle_amount, 300);
  assert.equal(s1.decision.effective_status, "ACTIVE");
  assert.equal(s1.decision.allowed, true);
  assert.equal(s1.due_invoice, null);
  console.log("PASS Scenario 1: Active 30-day cycle with 300 orders = ₹300 (no ₹200 cap)");

  // Scenario 2 & 3: Reaches day 30 -> automatic invoice generated + PAYMENT_DUE restricts access
  const day30Ms = startMs + 30 * DAY + 1000;
  const s2 = await saas.reconcileTenantBilling(code, { nowMs: day30Ms });
  assert.ok(s2.due_invoice, "Invoice must be automatically generated on cycle end");
  assert.equal(s2.due_invoice.total_billable_orders, 300);
  assert.equal(s2.due_invoice.total_amount, 300);
  assert.equal(s2.due_invoice.payment_status, "unpaid");
  assert.equal(s2.decision.effective_status, "PAYMENT_DUE");
  assert.equal(s2.decision.allowed, false);
  assert.equal(s2.decision.http_status, 402);
  assert.equal(s2.decision.title, "Your Findine billing cycle has ended.");
  console.log("PASS Scenario 2 & 3: Day 30 auto-invoice generated & PAYMENT_DUE restricts operational access");

  // Scenario 4, 5, 6, 7 (Static & Route Enforcement Verification): verify all operational routes enforce server-side guard
  const guardedFiles = [
    "src/app/dashboard/layout.tsx",
    "src/app/api/tenant-state/route.ts",
    "src/app/api/orders/live/route.ts",
    "src/app/api/pos/table-session/route.ts",
    "src/app/api/menu/route.ts",
    "src/app/api/qr/public-state/route.ts",
    "src/app/api/notifications/sms/route.ts",
    "src/app/api/reviews/google/route.ts",
    "src/app/api/reviews/send-offer-email/route.ts",
    "src/app/api/payments/config/route.ts",
    "src/app/api/payments/youpi/route.ts",
    "src/app/api/qr/analytics/route.ts",
  ];
  for (const file of guardedFiles) {
    const content = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
    const hasGuard =
      content.includes("enforceOperationalAccessGuard") ||
      content.includes("reconcileTenantBilling");
    assert.equal(hasGuard, true, `${file} must enforce central access check`);
  }
  const guardResult = await saas.enforceOperationalAccessGuard(code);
  assert.equal(guardResult.allowed, false);
  assert.equal(guardResult.response.status, 402);
  console.log("PASS Scenarios 4-7: Server-side layout + API guards reject operational access (HTTP 402)");

  // Scenario 10: Pending payment MUST NOT unlock the restaurant
  const chk = await saas.initiateInvoiceCheckout({ tenantCode: code, method: "upi" });
  assert.equal(chk.ok, true);
  assert.equal(chk.checkout.amount, 300);

  const pendingRes = await saas.settleOrUpdateBillingTransaction({
    tenantCode: code,
    invoiceId: s2.due_invoice.id,
    txId: chk.transaction.id,
    utr: "UTR123456789",
    status: "PENDING",
    actor: "abc@restaurant.in",
    nowMs: day30Ms + 60_000,
  });
  assert.equal(pendingRes.ok, true);
  assert.equal(pendingRes.unlocked, false);
  const afterPending = await saas.reconcileTenantBilling(code, { nowMs: day30Ms + 120_000 });
  assert.equal(afterPending.decision.effective_status, "PAYMENT_DUE");
  assert.equal(afterPending.decision.allowed, false);
  console.log("PASS Scenario 10: Pending payment leaves account restricted (PAYMENT_DUE)");

  // Scenario 11: Failed payment MUST NOT unlock the restaurant
  const failRes = await saas.settleOrUpdateBillingTransaction({
    tenantCode: code,
    invoiceId: s2.due_invoice.id,
    txId: chk.transaction.id,
    status: "FAILED",
    failureReason: "Bank declined",
    actor: "gateway_webhook",
    nowMs: day30Ms + 180_000,
  });
  assert.equal(failRes.ok, true);
  assert.equal(failRes.unlocked, false);
  const afterFail = await saas.reconcileTenantBilling(code, { nowMs: day30Ms + 240_000 });
  assert.equal(afterFail.decision.effective_status, "PAYMENT_DUE");
  assert.equal(afterFail.decision.allowed, false);
  console.log("PASS Scenario 11: Failed payment leaves account restricted");

  // Scenario 14, 15, 16, 17, 20: Grant 2-day Temp Access -> Extend Expiry -> Billing Cycle UNCHANGED -> Auto-Expiry revokes to PAYMENT_DUE!
  const cycleStartBeforeTemp = afterFail.subscription.cycle_start_at;
  const cycleEndBeforeTemp = afterFail.subscription.cycle_end_at;

  const jan3Utc = saas.istDateTimeToUtcIso("2027-01-03", "23:59");
  const granted = await saas.adminSetTemporaryAccess({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "super@findine.in",
    startAtUtc: new Date(day30Ms + 300_000).toISOString(),
    expiresAtUtc: jan3Utc,
    reason: "Payment promised after two days",
    actionName: "grant_temp_access",
    nowMs: day30Ms + 300_000,
  });
  assert.equal(granted.decision.effective_status, "TEMPORARY_ACCESS");
  assert.equal(granted.decision.allowed, true);
  assert.equal(granted.decision.temp_access_active, true);

  // Scenario 16 & 17 & 20: Change expiry Jan 3 -> Jan 5 IST, cycle MUST stay byte-identical!
  const jan5Utc = saas.istDateTimeToUtcIso("2027-01-05", "23:59");
  const extended = await saas.adminSetTemporaryAccess({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "super@findine.in",
    expiresAtUtc: jan5Utc,
    reason: "Extended per owner request",
    actionName: "extend_temp_access",
    nowMs: Date.parse(jan3Utc) - 60_000,
  });
  assert.equal(extended.access_control.access_expires_at, jan5Utc);
  assert.equal(extended.subscription.cycle_start_at, cycleStartBeforeTemp);
  assert.equal(extended.subscription.cycle_end_at, cycleEndBeforeTemp);

  // Scenario 18: Admin manually blocks a restaurant THAT HAS temporary access -> ADMIN_BLOCKED overrides temporary access!
  const blockedOverTemp = await saas.adminBlockRestaurant({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "super@findine.in",
    reason: "Chargeback risk review",
    immediate: true,
    nowMs: Date.parse(jan3Utc),
  });
  assert.equal(blockedOverTemp.decision.effective_status, "ADMIN_BLOCKED");
  assert.equal(blockedOverTemp.decision.allowed, false);
  assert.equal(blockedOverTemp.decision.http_status, 403);

  // Scenario 13 (on overdue tenant): Unblock restores eligibility check WITHOUT bypassing unpaid overdue billing!
  const unblockedBeforeExpiry = await saas.adminUnblockRestaurant({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "super@findine.in",
    reason: "Risk cleared, pending temp expiry",
    nowMs: Date.parse(jan3Utc) + 1000,
  });
  assert.equal(unblockedBeforeExpiry.decision.effective_status, "TEMPORARY_ACCESS");
  assert.equal(unblockedBeforeExpiry.decision.allowed, true);

  // Scenario 15: When temporary access expires after Jan 5 -> automatically revoked -> PAYMENT_DUE!
  const afterTempExpiry = await saas.reconcileTenantBilling(code, {
    nowMs: Date.parse(jan5Utc) + 5000,
  });
  assert.equal(afterTempExpiry.decision.effective_status, "PAYMENT_DUE");
  assert.equal(afterTempExpiry.decision.allowed, false);
  assert.equal(afterTempExpiry.decision.temp_access_expired, true);
  console.log("PASS Scenarios 14-18 & 20: Temporary access, IST expiry extension, cycle invariance, block override & auto-expiry");

  // Scenario 8 & 9: Successful verified webhook payment + Duplicate webhook arrives twice!
  const webhookPayload = JSON.stringify({ event: "payment.captured", id: "evt_001" });
  const sig = saas.computeWebhookSignature(webhookPayload);
  assert.equal(saas.verifyWebhookSignature(webhookPayload, sig), true);
  assert.equal(saas.verifyWebhookSignature(webhookPayload, "tampered"), false);

  const paidMs = Date.parse(jan5Utc) + 10_000;
  const settle1 = await saas.settleOrUpdateBillingTransaction({
    tenantCode: code,
    invoiceId: s2.due_invoice.id,
    txId: chk.transaction.id,
    gatewayTransactionId: "gw_pay_001",
    webhookEventId: "evt_001",
    status: "SUCCESS",
    amount: 300,
    actor: "gateway_webhook",
    nowMs: paidMs,
  });
  assert.equal(settle1.ok, true);
  assert.equal(settle1.unlocked, true);
  assert.equal(settle1.message, "Payment successful! Your Findine account is active again.");
  assert.equal(settle1.summary.decision.effective_status, "ACTIVE");
  assert.equal(settle1.summary.decision.allowed, true);
  assert.equal(settle1.summary.subscription.cycle_number, 2);

  // Duplicate webhook arrives with same webhook_event_id!
  const settleDup = await saas.settleOrUpdateBillingTransaction({
    tenantCode: code,
    invoiceId: s2.due_invoice.id,
    txId: chk.transaction.id,
    gatewayTransactionId: "gw_pay_001",
    webhookEventId: "evt_001",
    status: "SUCCESS",
    amount: 300,
    actor: "gateway_webhook",
    nowMs: paidMs + 5000,
  });
  assert.equal(settleDup.ok, true);
  assert.equal(settleDup.duplicate, true);
  assert.equal(settleDup.unlocked, false);
  const afterDup = await saas.reconcileTenantBilling(code, { nowMs: paidMs + 6000 });
  assert.equal(afterDup.subscription.cycle_number, 2);
  console.log("PASS Scenarios 8 & 9: Verified settlement unlocks cycle 2; duplicate webhook ignored cleanly");

  // Scenario 12 & 13 (active restaurant): Block active restaurant -> Unblock -> ACTIVE + verify audit trail
  const blockedActive = await saas.adminBlockRestaurant({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "super@findine.in",
    reason: "Policy verification",
    immediate: true,
    nowMs: paidMs + 10_000,
  });
  assert.equal(blockedActive.decision.effective_status, "ADMIN_BLOCKED");
  assert.equal(blockedActive.decision.allowed, false);

  const unblockedActive = await saas.adminUnblockRestaurant({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "super@findine.in",
    reason: "Policy verified",
    nowMs: paidMs + 20_000,
  });
  assert.equal(unblockedActive.decision.effective_status, "ACTIVE");
  assert.equal(unblockedActive.decision.allowed, true);
  assert.ok(unblockedActive.recent_audit.length >= 4);
  console.log("PASS Scenarios 12 & 13: Admin block & unblock on active restaurant + audit logs");

  // Scenario 19: Cross-tenant isolation check across billing route handlers
  for (const apiFile of [
    "src/app/api/billing/status/route.ts",
    "src/app/api/billing/checkout/route.ts",
    "src/app/api/tenant-state/route.ts",
  ]) {
    const codeSrc = fs.readFileSync(path.resolve(process.cwd(), apiFile), "utf8");
    assert.equal(
      codeSrc.includes("403"),
      true,
      `${apiFile} must reject cross-tenant requests with HTTP 403`
    );
  }

  // Scenario 21 bonus: Verify ₹200 ceiling is completely removed from dashboard/billing UI
  const billingUi = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/dashboard/billing/page.tsx"),
    "utf8"
  );
  assert.equal(billingUi.includes("ceiling = 200"), false);
  assert.equal(billingUi.includes("USAGE CEILING"), false);
  assert.equal(billingUi.includes("Your Findine billing cycle has ended."), true);

  // Verify 1000 orders = ₹1000 accuracy cleanly on Tenant B
  const codeB = "FN-880002";
  memTenants.push({
    id: "org-880002",
    tenant_code: codeB,
    restaurant_name: "High Volume Kitchen",
    owner_name: "Neha Shah",
    email: "high@kitchen.in",
    phone: "9898989898",
    city: "Mumbai",
    blocked: false,
    account_status: "active",
    total_orders: 1000,
    settled_income: 0,
    pending_payment: 0,
    created_at: startIso,
    last_active_at: startIso,
  });
  memTenantStates[codeB] = {
    org: { id: "org-880002", name: "High Volume Kitchen", tenant_code: codeB },
    billingCycleStart: startIso,
    orders: makeOrders(1000, startIso, "HV", "completed"),
  };
  const sHigh = await saas.reconcileTenantBilling(codeB, { nowMs: startMs + 29 * DAY });
  assert.equal(sHigh.current_cycle_orders, 1000);
  assert.equal(sHigh.current_cycle_amount, 1000);
  console.log("PASS 1000 orders = ₹1000 verified (no cap) & Cross-tenant guards intact");

  console.log("\nALL 20 BILLING & ACCESS CONTROL TEST SCENARIOS PASSED SUCCESSFULLY!");
}

try {
  await run();
} finally {
  try {
    if (fs.existsSync(TEST_BILLING_FILE)) fs.unlinkSync(TEST_BILLING_FILE);
  } catch {
    // ignore cleanup errors
  }
}

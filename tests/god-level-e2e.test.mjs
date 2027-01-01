import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const TEST_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const BILLING_FILE = path.join(os.tmpdir(), `findine_god_billing_${TEST_ID}.json`);
const EVENTS_FILE = path.join(os.tmpdir(), `findine_god_events_${TEST_ID}.json`);
process.env.FINDINE_BILLING_STORE_FILE = BILLING_FILE;
process.env.FINDINE_REALTIME_EVENTS_FILE = EVENTS_FILE;
process.env.FINDINE_REALTIME_SECRET = "god-e2e-rt-secret";
process.env.NODE_ENV = "test";

const memTenantStates = {};
const memTenants = [];
const memSysEvents = [];

const moduleCache = new Map();
function loadTs(relPath) {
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
      return { NextResponse: { json: (b, i) => ({ body: b, status: i?.status ?? 200 }) } };
    }
    if (spec === "@/lib/supabase/admin") return { getSupabaseAdmin: () => null };
    if (spec === "@/lib/authStore") {
      return { escapeHtml: (s) => String(s), sendResendEmail: async () => ({ sentViaResend: false }) };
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
        recordSystemEvent: async (ev) => {
          memSysEvents.push(ev);
        },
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
          return memTenantStates[code] ? { found: true, state: memTenantStates[code] } : { found: false, state: null };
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
      if (fs.existsSync(candidate)) return loadTs(path.relative(process.cwd(), candidate));
    }
    return require(spec);
  };
  fn(mod.exports, localRequire, mod, abs, path.dirname(abs));
  return mod.exports;
}

const mergeLib = loadTs("src/lib/tenantStateMerge.ts");
const saas = loadTs("src/lib/saasBillingEngine.ts");
const rtBus = loadTs("src/lib/realtimeBus.ts");
const errMon = loadTs("src/lib/errorMonitor.ts");

async function run() {
  const DAY = 86_400_000;
  const t0Iso = "2026-12-01T00:00:00.000Z";
  const t0Ms = Date.parse(t0Iso);
  const code = "FN-770099";

  // Steps 1-6: Create restaurant, branch, categories, products, modifiers & table QR
  memTenants.push({
    id: "org-e2e",
    tenant_code: code,
    restaurant_name: "Ember Kitchen",
    owner_name: "Rohan",
    email: "rohan@ember.in",
    phone: "9820011223",
    city: "Surat",
    blocked: false,
    account_status: "active",
    total_orders: 0,
    settled_income: 0,
    pending_payment: 0,
    created_at: t0Iso,
    last_active_at: t0Iso,
  });

  let state = {
    org: { id: "org-e2e", name: "Ember Kitchen", tenant_code: code, email: "rohan@ember.in" },
    outlets: [{ id: "out-e2e-1", organization_id: "org-e2e", name: "Vesu Branch", city: "Surat", cgst_rate: 2.5, sgst_rate: 2.5, tax_inclusive: true, is_active: true }],
    activeOutletId: "out-e2e-1",
    categories: [{ id: "cat-1", outlet_id: "out-e2e-1", name: "Woodfired Pizza", is_active: true }],
    menuItems: [
      {
        id: "m-pizza",
        category_id: "cat-1",
        outlet_id: "out-e2e-1",
        name: "Margherita",
        price: 300,
        is_available: true,
        variants: [{ name: "Large", price_delta: 100 }],
      },
    ],
    tables: [{ id: "tbl-7", outlet_id: "out-e2e-1", table_number: "07", qr_token: "fn-770099-07-abcd", status: "available" }],
    orders: [],
    kots: [],
    tableSessions: [],
    tableBills: [],
    ledger: [],
    billingCycleStart: t0Iso,
  };

  // Subscribe real-time listeners (Dashboard, KDS, Customer QR, Admin)
  const customerStream = [];
  const dashboardStream = [];
  const qrTopic = rtBus.deriveRealtimeTopic("qr_order", code, "tbl-7");
  const tenantTopic = rtBus.deriveRealtimeTopic("tenant", code, "*");
  const unsub = rtBus.subscribeInProcessRealtime((ev) => {
    if (ev.channel_topic === qrTopic) customerStream.push(ev);
    if (ev.channel_topic === tenantTopic) dashboardStream.push(ev);
  });

  // Steps 7-12: Customer scans QR, places order -> Dashboard & KDS receive -> kitchen marks ready -> live customer screen
  const round1 = mergeLib.appendLiveOrderToState(state, {
    id: "ord-1",
    outlet_id: "out-e2e-1",
    table_id: "tbl-7",
    table_number: "07",
    source: "qr",
    order_type: "dine_in",
    status: "new",
    items: [{ menu_item_id: "m-pizza", name: "Margherita (Large)", quantity: 1, unit_price: 400, total_price: 400 }],
    subtotal: 400,
    total_amount: 400,
    created_at: new Date(t0Ms + 60_000).toISOString(),
  });
  state = round1.nextState;
  memTenantStates[code] = state;
  await rtBus.emitWorkspaceDomainMutation({
    tenantCode: code,
    outletId: "out-e2e-1",
    tableId: "tbl-7",
    entityId: "ord-1",
    eventType: "order_created",
    payload: { order_id: "ord-1", order_number: round1.order.order_number },
    publicQrPayload: { order_id: "ord-1", status: "new", table_id: "tbl-7" },
  });
  assert.equal(dashboardStream.some((e) => e.event_type === "order_created"), true);
  assert.equal(state.kots.length, 1);

  // Update kitchen status to ready -> completed
  const prevSnapshot = { ...state, orders: state.orders.map((o) => ({ ...o })) };
  state = {
    ...state,
    orders: state.orders.map((o) => ({ ...o, status: "completed", completed_at: new Date(t0Ms + 600_000).toISOString() })),
  };
  memTenantStates[code] = state;
  await rtBus.emitTenantStateDiffEvents(code, prevSnapshot, state);
  assert.equal(customerStream.some((e) => e.event_type === "order_completed"), true);

  // Step 13-16: Complete payment on Table Bill & record billable orders (repeat orders!)
  const payRes = mergeLib.mutateTableSessionAction(state, {
    type: "record_payment",
    bill_id: round1.bill.id,
    amount: 400,
    method: "upi",
    idempotency_key: "pay-e2e-1",
  });
  assert.equal(payRes.ok, true);
  assert.equal(payRes.bill.status, "paid");
  state = payRes.nextState;
  memTenantStates[code] = state;

  // Repeat 250 completed orders during active 30-day cycle
  const extraOrders = Array.from({ length: 249 }, (_, i) => ({
    id: `ord-rep-${i + 2}`,
    order_number: `ORD-${String(i + 2).padStart(4, "0")}`,
    outlet_id: "out-e2e-1",
    status: "completed",
    source: "pos",
    items: [{ menu_item_id: "m-pizza", name: "Margherita", quantity: 1, unit_price: 300, total_price: 300 }],
    total_amount: 300,
    created_at: new Date(t0Ms + (i + 2) * 3600_000).toISOString(),
    completed_at: new Date(t0Ms + (i + 2) * 3600_000).toISOString(),
  }));
  state = { ...state, orders: [...state.orders, ...extraOrders] };
  memTenantStates[code] = state;

  const midSummary = await saas.reconcileTenantBilling(code, { nowMs: t0Ms + 15 * DAY });
  assert.equal(midSummary.current_cycle_orders, 250);
  assert.equal(midSummary.current_cycle_amount, 250);

  // Steps 17-20: Generate 30-day invoice, verify unpaid restriction & server guard
  const endMs = t0Ms + 30 * DAY + 5000;
  const dueSummary = await saas.reconcileTenantBilling(code, { nowMs: endMs });
  assert.equal(dueSummary.due_invoice.total_amount, 250);
  assert.equal(dueSummary.decision.effective_status, "PAYMENT_DUE");
  const guard = await saas.enforceOperationalAccessGuard(code);
  assert.equal(guard.allowed, false);
  assert.equal(guard.response.status, 402);

  // Steps 21-24: Grant temporary access -> change expiry -> expire -> re-restricts automatically
  const exp1 = saas.istDateTimeToUtcIso("2027-01-03", "23:59");
  const exp2 = saas.istDateTimeToUtcIso("2027-01-05", "23:59");
  await saas.adminSetTemporaryAccess({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "admin@findine.in",
    expiresAtUtc: exp1,
    reason: "Promised payment",
    nowMs: endMs + 1000,
  });
  const extended = await saas.adminSetTemporaryAccess({
    tenantCode: code,
    adminId: "adm-1",
    adminEmail: "admin@findine.in",
    expiresAtUtc: exp2,
    reason: "Extended 2 more days",
    actionName: "extend_temp_access",
    nowMs: endMs + 2000,
  });
  assert.equal(extended.decision.allowed, true);
  assert.equal(extended.subscription.cycle_end_at, dueSummary.subscription.cycle_end_at);

  const expiredSummary = await saas.reconcileTenantBilling(code, { nowMs: Date.parse(exp2) + 5000 });
  assert.equal(expiredSummary.decision.effective_status, "PAYMENT_DUE");
  assert.equal(expiredSummary.decision.allowed, false);

  // Steps 25-26: Complete verified payment -> access restored cleanly
  const chk = await saas.initiateInvoiceCheckout({ tenantCode: code });
  const settled = await saas.settleOrUpdateBillingTransaction({
    tenantCode: code,
    invoiceId: expiredSummary.due_invoice.id,
    txId: chk.transaction.id,
    gatewayTransactionId: "gw-e2e-250",
    webhookEventId: "wh-e2e-250",
    status: "SUCCESS",
    amount: 250,
    actor: "gateway_webhook",
    nowMs: Date.parse(exp2) + 10_000,
  });
  assert.equal(settled.ok, true);
  assert.equal(settled.unlocked, true);
  assert.equal(settled.summary.decision.effective_status, "ACTIVE");
  assert.equal(settled.summary.decision.allowed, true);

  // Verify structured error monitor redacts secrets cleanly
  const logged = await errMon.logSystemError({
    module: "e2e_test",
    severity: "low",
    eventType: "redaction_check",
    message: "Test error redaction",
    meta: { password: "secret", api_key: "key123", order_id: "ord-1" },
  });
  assert.equal(logged.meta.password, "[REDACTED]");
  assert.equal(logged.meta.api_key, "[REDACTED]");
  assert.equal(logged.meta.order_id, "ord-1");
  assert.ok(memSysEvents.length >= 1);

  // Verify zero "e.g." demo placeholders remain in our audited form files
  for (const rel of [
    "src/app/admin/billing-access/page.tsx",
    "src/app/dashboard/growth/page.tsx",
  ]) {
    const txt = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(/placeholder="[^"]*e\.g\./i.test(txt), false, `${rel} still contains e.g. placeholder`);
  }

  unsub();
  console.log("ALL 26 REALISTIC END-TO-END SIMULATION STEPS & MONITORING CHECKS PASSED!");
}

try {
  await run();
} finally {
  for (const f of [BILLING_FILE, EVENTS_FILE]) {
    try {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } catch {
      // ignore
    }
  }
}

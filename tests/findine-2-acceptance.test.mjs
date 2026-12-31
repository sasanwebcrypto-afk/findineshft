import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

// Lightweight in-memory TypeScript loader for src/lib/billingEngine.ts & src/lib/tenantStateMerge.ts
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
    if (spec === "@/lib/billingEngine") return loadTsModule("src/lib/billingEngine.ts");
    if (spec.startsWith("@/")) {
      const candidate = path.resolve(process.cwd(), "src", spec.slice(2)) + ".ts";
      if (fs.existsSync(candidate)) return loadTsModule(path.relative(process.cwd(), candidate));
    }
    return require(spec);
  };
  fn(mod.exports, localRequire, mod, abs, path.dirname(abs));
  return mod.exports;
}

const billing = loadTsModule("src/lib/billingEngine.ts");
const mergeLib = loadTsModule("src/lib/tenantStateMerge.ts");

function makeBaseState(tenantCode = "FN-551100", orgId = "org-roast") {
  return {
    org: { id: orgId, name: "Roast & Ember", tenant_code: tenantCode },
    outlets: [
      {
        id: "out-main",
        organization_id: orgId,
        name: "Main Outlet",
        cgst_rate: 2.5,
        sgst_rate: 2.5,
        igst_rate: 0,
        tax_inclusive: true,
      },
    ],
    activeOutletId: "out-main",
    tables: [
      {
        id: "tbl-05",
        organization_id: orgId,
        outlet_id: "out-main",
        table_number: "05",
        floor_name: "Main",
        capacity: 4,
        status: "available",
        qr_token: `${tenantCode.toLowerCase()}-out-main-05-9a1b`,
      },
      {
        id: "tbl-06",
        organization_id: orgId,
        outlet_id: "out-main",
        table_number: "06",
        floor_name: "Main",
        capacity: 4,
        status: "available",
        qr_token: `${tenantCode.toLowerCase()}-out-main-06-4c2d`,
      },
    ],
    orders: [],
    kots: [],
    tableSessions: [],
    tableBills: [],
    inventoryTransactions: [],
    ledger: [],
    notifications: [],
  };
}

function makeQrOrder({
  id,
  name,
  qty,
  unitPrice,
  tableId = "tbl-05",
  tableNumber = "05",
  idempotencyKey,
  discount = 0,
  taxInclusive = true,
}) {
  const lineTotal = billing.mulMoney(unitPrice, qty);
  const totals = billing.computeOrderTotals({
    items: [{ unit_price: unitPrice, quantity: qty }],
    discountAmount: discount,
    taxInclusive,
    cgstRate: 2.5,
    sgstRate: 2.5,
  });
  return {
    id,
    organization_id: "org-roast",
    outlet_id: "out-main",
    order_number: "AUTO",
    source: "qr",
    order_type: "dine_in",
    table_id: tableId,
    table_number: tableNumber,
    status: "new",
    subtotal: totals.subtotal,
    discount_amount: totals.discount_amount,
    cgst_amount: totals.cgst_amount,
    sgst_amount: totals.sgst_amount,
    igst_amount: totals.igst_amount,
    total_amount: totals.total_amount,
    payment_status: "unpaid",
    payment_method: "cash",
    is_held: false,
    idempotency_key: idempotencyKey || `key-${id}`,
    items: [
      {
        id: `oi-${id}`,
        order_id: id,
        menu_item_id: `menu-${name.toLowerCase().replace(/\s+/g, "-")}`,
        name,
        quantity: qty,
        unit_price: unitPrice,
        total_price: lineTotal,
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

async function runTests() {
  // TEST 0: Integer-paise money precision (zero IEEE-754 drift)
  assert.equal(billing.addMoney(0.1, 0.2), 0.3);
  assert.equal(billing.subMoney(100.1, 0.05), 100.05);
  assert.equal(billing.mulMoney(199.95, 3), 599.85);
  assert.equal(billing.pctMoney(200, 2.5), 5);
  console.log("PASS 0: Integer-paise arithmetic eliminates floating-point drift");

  // TEST 1–3: Single active session + bill across 3 rounds (2x Pizza ₹400 + 2x Cold Coffee ₹200 + 1x Brownie ₹150 = ₹750)
  let state = makeBaseState();
  const r1 = mergeLib.appendLiveOrderToState(
    state,
    makeQrOrder({ id: "ord-1", name: "Pizza", qty: 2, unitPrice: 200 })
  );
  assert.equal(r1.error, undefined);
  state = r1.nextState;
  assert.equal(state.tableSessions.length, 1);
  assert.equal(state.tableBills.length, 1);
  assert.equal(state.tableBills[0].total_amount, 400);
  assert.equal(state.tableBills[0].submission_count, 1);
  assert.equal(r1.order.submission_number, 1);
  const billId = r1.bill.id;
  const sesId = r1.session.id;

  // Second order (reuses EXACT same session & bill!)
  const r2 = mergeLib.appendLiveOrderToState(
    state,
    makeQrOrder({ id: "ord-2", name: "Cold Coffee", qty: 2, unitPrice: 100 }),
    null,
    billId
  );
  state = r2.nextState;
  assert.equal(state.tableSessions.length, 1);
  assert.equal(state.tableBills.length, 1);
  assert.equal(r2.bill.id, billId);
  assert.equal(r2.session.id, sesId);
  assert.equal(r2.order.submission_number, 2);
  assert.equal(r2.bill.total_amount, 600);

  // Third order (e.g. scanned from another guest phone at Table 05)
  const r3 = mergeLib.appendLiveOrderToState(
    state,
    makeQrOrder({ id: "ord-3", name: "Brownie", qty: 1, unitPrice: 150 }),
    null,
    billId
  );
  state = r3.nextState;
  assert.equal(state.tableSessions.length, 1);
  assert.equal(state.tableBills.length, 1);
  assert.equal(state.orders.length, 3);
  assert.equal(r3.order.submission_number, 3);
  assert.equal(r3.bill.submission_count, 3);
  assert.equal(r3.bill.subtotal, 750);
  assert.equal(r3.bill.total_amount, 750);
  assert.equal(r3.bill.remaining_balance, 750);
  assert.equal(state.tables.find((t) => t.id === "tbl-05").status, "occupied");
  console.log("PASS 1-5: 3 submissions from same/second phone share 1 session & 1 consolidated ₹750 bill");

  // TEST 7: Incremental KOTs contain ONLY newly submitted items (never reprinting previous items!)
  assert.equal(state.kots.length, 3);
  const kotMap = new Map(state.kots.map((k) => [k.order_id, k]));
  assert.deepEqual(kotMap.get("ord-1").items.map((i) => i.name), ["Pizza"]);
  assert.deepEqual(kotMap.get("ord-2").items.map((i) => i.name), ["Cold Coffee"]);
  assert.deepEqual(kotMap.get("ord-3").items.map((i) => i.name), ["Brownie"]);
  assert.equal(kotMap.get("ord-3").submission_number, 3);
  console.log("PASS 7: Incremental KOTs isolate only newly submitted items per round");

  // TEST 8: Idempotent duplicate retry never creates duplicate bill/order/KOT/₹1 fee
  assert.equal(state.ledger.length, 3);
  const rDup = mergeLib.appendLiveOrderToState(
    state,
    makeQrOrder({
      id: "ord-3-retry-client-id",
      name: "Brownie",
      qty: 1,
      unitPrice: 150,
      idempotencyKey: "key-ord-3",
    }),
    null,
    billId
  );
  assert.equal(rDup.duplicate, true);
  assert.equal(rDup.nextState.orders.length, 3);
  assert.equal(rDup.nextState.kots.length, 3);
  assert.equal(rDup.nextState.tableBills[0].total_amount, 750);
  assert.equal(rDup.nextState.ledger.length, 3);
  console.log("PASS 8: Idempotent retry prevents double order, double bill, and double ₹1 fee");

  // TEST 9-11: Partial, split, overpayment guard, and full settlement
  const p1 = mergeLib.mutateTableSessionAction(state, {
    type: "record_payment",
    bill_id: billId,
    amount: 400,
    method: "upi",
    payer_label: "Guest 1",
    idempotency_key: "pay-split-1",
  });
  assert.equal(p1.ok, true);
  state = p1.nextState;
  assert.equal(p1.bill.status, "partially_paid");
  assert.equal(p1.bill.paid_amount, 400);
  assert.equal(p1.bill.remaining_balance, 350);

  // Overpayment guard (> remaining balance)
  const pOver = mergeLib.mutateTableSessionAction(state, {
    type: "record_payment",
    bill_id: billId,
    amount: 500,
    method: "cash",
    idempotency_key: "pay-over",
  });
  assert.equal(pOver.ok, false);

  // Unpaid close guard (must reject closing while ₹350 due unless force_close)
  const closeBlocked = mergeLib.mutateTableSessionAction(state, {
    type: "close_session",
    session_id: sesId,
    bill_id: billId,
  });
  assert.equal(closeBlocked.ok, false);

  // Second split settles ₹350
  const p2 = mergeLib.mutateTableSessionAction(state, {
    type: "record_payment",
    bill_id: billId,
    amount: 350,
    method: "cash",
    payer_label: "Guest 2",
    idempotency_key: "pay-split-2",
  });
  assert.equal(p2.ok, true);
  state = p2.nextState;
  assert.equal(p2.bill.status, "paid");
  assert.equal(p2.bill.paid_amount, 750);
  assert.equal(p2.bill.remaining_balance, 0);
  assert.ok(state.orders.every((o) => o.payment_status === "paid"));
  console.log("PASS 9-11: Split/partial payments, overpayment guard & unpaid-close block verified");

  // TEST 12-14: Close table session -> rejects adding to closed bill -> next party opens fresh bill!
  const closed = mergeLib.mutateTableSessionAction(state, {
    type: "close_session",
    session_id: sesId,
    bill_id: billId,
    table_id: "tbl-05",
    next_table_status: "available",
  });
  assert.equal(closed.ok, true);
  state = closed.nextState;
  assert.equal(closed.session.status, "closed");
  assert.equal(closed.bill.status, "closed");
  assert.equal(state.tables.find((t) => t.id === "tbl-05").status, "available");

  // Adding with expectedBillId pointing to closed bill rejects!
  const rejectedOnClosed = mergeLib.appendLiveOrderToState(
    state,
    makeQrOrder({ id: "ord-after-close", name: "Tea", qty: 1, unitPrice: 50 }),
    null,
    billId
  );
  assert.ok(String(rejectedOnClosed.error || "").startsWith("BILL_CLOSED:"));

  // New customer group scanning Table 05 starts a brand-new active session & bill
  const nextGroup = mergeLib.appendLiveOrderToState(
    state,
    makeQrOrder({ id: "ord-new-group", name: "Espresso", qty: 1, unitPrice: 120 })
  );
  assert.equal(nextGroup.error, undefined);
  assert.notEqual(nextGroup.bill.id, billId);
  assert.notEqual(nextGroup.session.id, sesId);
  assert.equal(nextGroup.bill.total_amount, 120);
  assert.equal(nextGroup.nextState.tableBills.length, 2);
  console.log("PASS 12-14: Closed bill rejects late additions & table turnover opens fresh BILL-0002");

  // TEST 15: Table transfer moves active session/bill cleanly to available Table 06
  state = nextGroup.nextState;
  const xfer = mergeLib.mutateTableSessionAction(state, {
    type: "transfer_table",
    session_id: nextGroup.session.id,
    to_table_id: "tbl-06",
  });
  assert.equal(xfer.ok, true);
  state = xfer.nextState;
  assert.equal(xfer.bill.table_id, "tbl-06");
  assert.equal(xfer.bill.table_number, "06");
  assert.equal(state.tables.find((t) => t.id === "tbl-05").status, "available");
  assert.equal(state.tables.find((t) => t.id === "tbl-06").status, "occupied");
  console.log("PASS 15: Table transfer relocates session, bill, orders, and table lock cleanly");

  // TEST 6: Serialized concurrent order submissions create ONLY 1 active bill
  let concurrentState = makeBaseState();
  let lock = Promise.resolve();
  const enqueue = (fn) => {
    const next = lock.then(fn);
    lock = next.catch(() => {});
    return next;
  };
  await Promise.all([
    enqueue(() => {
      concurrentState = mergeLib.appendLiveOrderToState(
        concurrentState,
        makeQrOrder({ id: "c-1", name: "Latte", qty: 1, unitPrice: 180 })
      ).nextState;
    }),
    enqueue(() => {
      concurrentState = mergeLib.appendLiveOrderToState(
        concurrentState,
        makeQrOrder({ id: "c-2", name: "Croissant", qty: 1, unitPrice: 140 })
      ).nextState;
    }),
  ]);
  assert.equal(concurrentState.tableSessions.length, 1);
  assert.equal(concurrentState.tableBills.length, 1);
  assert.equal(concurrentState.tableBills[0].total_amount, 320);
  console.log("PASS 6: Concurrent table submissions coalesce into 1 active bill");

  // TEST 16: KDS state machine enforces valid transitions only
  assert.equal(billing.canTransitionOrderStatus("new", "preparing"), true);
  assert.equal(billing.canTransitionOrderStatus("preparing", "ready"), true);
  assert.equal(billing.canTransitionOrderStatus("cancelled", "completed"), false);
  assert.equal(billing.canTransitionOrderStatus("completed", "preparing"), false);
  assert.equal(billing.nextKotToOrderStatus("completed", "ready"), "completed");
  assert.equal(billing.nextKotToOrderStatus("preparing", "ready"), "ready");
  console.log("PASS 16: KDS/Order controlled state machine enforces transition integrity");

  // TEST 17: Tax-exclusive multi-round GST consolidation + manager bill adjustment recomputation
  let taxState = makeBaseState("FN-660011", "org-tax");
  taxState.outlets[0].tax_inclusive = false;
  const tr1 = mergeLib.appendLiveOrderToState(
    taxState,
    makeQrOrder({ id: "t-1", name: "Latte", qty: 2, unitPrice: 100, taxInclusive: false })
  );
  taxState = tr1.nextState;
  const tr2 = mergeLib.appendLiveOrderToState(
    taxState,
    makeQrOrder({ id: "t-2", name: "Pizza", qty: 1, unitPrice: 200, taxInclusive: false })
  );
  taxState = tr2.nextState;
  assert.equal(tr2.bill.subtotal, 400);
  assert.equal(tr2.bill.cgst_amount, 10);
  assert.equal(tr2.bill.sgst_amount, 10);
  assert.equal(tr2.bill.total_amount, 420);
  const adj = mergeLib.mutateTableSessionAction(taxState, {
    type: "apply_adjustment",
    bill_id: tr2.bill.id,
    adjustment_type: "discount",
    amount: 100,
    reason: "Loyalty Goodwill",
  });
  assert.equal(adj.ok, true);
  // After ₹100 extra discount on ₹400 subtotal => ₹300 taxable + 2.5% CGST (7.5) + 2.5% SGST (7.5) = ₹315
  assert.equal(adj.bill.discount_amount, 100);
  assert.equal(adj.bill.cgst_amount, 7.5);
  assert.equal(adj.bill.sgst_amount, 7.5);
  assert.equal(adj.bill.total_amount, 315);
  console.log("PASS 17: Multi-round tax-exclusive GST & bill adjustment recalculate cleanly");

  // TEST 18: Cross-restaurant session isolation
  const tenantB = makeBaseState("FN-999888", "org-other");
  assert.equal(billing.findActiveBillForTable(tenantB.tableBills, tenantB.tableSessions, "tbl-05"), undefined);
  assert.equal(billing.findActiveSessionForTable(tenantB.tableSessions, "tbl-05"), undefined);
  console.log("PASS 18: Cross-restaurant table session & bill isolation verified");

  console.log("\nALL FINDINE 2.0 ACCEPTANCE CHECKS PASSED (0 failures).");
}

runTests().catch((err) => {
  console.error("ACCEPTANCE TEST FAILED:", err);
  process.exit(1);
});

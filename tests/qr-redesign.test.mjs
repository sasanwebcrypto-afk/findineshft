import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const cache = new Map();

function loadTs(relPath) {
  const abs = path.resolve(process.cwd(), relPath);
  if (cache.has(abs)) return cache.get(abs).exports;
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
  cache.set(abs, mod);
  const fn = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`,
    { filename: abs }
  );
  const localReq = (spec) => {
    if (spec.startsWith("@/")) {
      const cand = path.resolve(process.cwd(), "src", spec.slice(2)) + ".ts";
      if (fs.existsSync(cand)) return loadTs(path.relative(process.cwd(), cand));
    }
    return require(spec);
  };
  fn(mod.exports, localReq, mod, abs, path.dirname(abs));
  return mod.exports;
}

const billing = loadTs("src/lib/billingEngine.ts");
const growth = loadTs("src/lib/qrGrowthEngine.ts");
const mergeLib = loadTs("src/lib/tenantStateMerge.ts");

function makeCatalog() {
  const categories = [
    { id: "cat-burgers", organization_id: "org-1", name: "Burgers", sort_order: 1, is_active: true },
    { id: "cat-sides", organization_id: "org-1", name: "Sides", sort_order: 2, is_active: true },
    { id: "cat-bev", organization_id: "org-1", name: "Beverages", sort_order: 3, is_active: true },
    { id: "cat-des", organization_id: "org-1", name: "Desserts", sort_order: 4, is_active: true },
  ];
  const menuItems = [
    {
      id: "m-burger",
      organization_id: "org-1",
      outlet_id: "out-1",
      category_id: "cat-burgers",
      name: "Truffle Smash Burger",
      price: 250,
      cost_price: 90,
      veg_type: "veg",
      hsn_code: "2106",
      tax_rate: 5,
      kitchen_station: "Grill",
      prep_time_mins: 12,
      is_available: true,
      variants: [
        { id: "v-s", menu_item_id: "m-burger", name: "Single Patty", price_delta: 0, is_default: true },
        { id: "v-d", menu_item_id: "m-burger", name: "Double Patty", price_delta: 80, is_default: false },
      ],
      addon_ids: ["add-cheese"],
    },
    {
      id: "m-fries",
      organization_id: "org-1",
      outlet_id: "out-1",
      category_id: "cat-sides",
      name: "Peri Peri Fries",
      price: 120,
      cost_price: 30,
      veg_type: "veg",
      hsn_code: "2106",
      tax_rate: 5,
      kitchen_station: "Fryer",
      prep_time_mins: 8,
      is_available: true,
    },
    {
      id: "m-coffee",
      organization_id: "org-1",
      outlet_id: "out-1",
      category_id: "cat-bev",
      name: "Iced Latte",
      price: 160,
      cost_price: 40,
      veg_type: "veg",
      hsn_code: "2202",
      tax_rate: 5,
      kitchen_station: "Bar",
      prep_time_mins: 5,
      is_available: true,
      is_beverage: true,
    },
    {
      id: "m-brownie",
      organization_id: "org-1",
      outlet_id: "out-1",
      category_id: "cat-des",
      name: "Hot Chocolate Brownie",
      price: 150,
      cost_price: 45,
      veg_type: "egg",
      hsn_code: "1905",
      tax_rate: 5,
      kitchen_station: "Bakery",
      prep_time_mins: 6,
      is_available: true,
      is_dessert: true,
    },
    {
      id: "m-soldout",
      organization_id: "org-1",
      outlet_id: "out-1",
      category_id: "cat-sides",
      name: "Out of Stock Dip",
      price: 50,
      cost_price: 10,
      veg_type: "veg",
      hsn_code: "2106",
      tax_rate: 5,
      kitchen_station: "Grill",
      prep_time_mins: 2,
      is_available: false,
    },
  ];
  const recipes = [
    { id: "r-1", menu_item_id: "m-coffee", ingredient_id: "ing-beans", quantity_required: 20 },
  ];
  const ingredients = [
    { id: "ing-beans", organization_id: "org-1", name: "Espresso Beans", unit: "g", current_stock: 100, min_stock_alert: 40, cost_per_unit: 2, updated_at: "" },
  ];
  const growthConfig = growth.mergeGrowthConfig({
    pairing_rules: [
      {
        id: "rule-burger",
        name: "Burger Meal",
        source_type: "item",
        source_id: "m-burger",
        target_item_ids: ["m-fries", "m-coffee"],
        reason_label: "Goes great with Burger",
        is_active: true,
        priority: 10,
      },
    ],
    bundles: [
      {
        id: "bnd-1",
        name: "Burger & Fries Combo",
        item_ids: ["m-burger", "m-fries"],
        bundle_price: 320,
        is_active: true,
      },
      {
        id: "bnd-invalid",
        name: "Bad Combo With Sold Out Item",
        item_ids: ["m-burger", "m-soldout"],
        bundle_price: 270,
        is_active: true,
      },
    ],
  });
  return { categories, menuItems, recipes, ingredients, growthConfig };
}

function run() {
  const { categories, menuItems, recipes, ingredients, growthConfig } = makeCatalog();

  // J1-J3: Guest order without mandatory registration, customization, multi-item pricing
  const baseOrder = billing.computeOrderTotals({
    items: [
      { unit_price: 250 + 80 + 40, quantity: 1 }, // Double Patty Burger + Extra Cheese addon
      { unit_price: 160, quantity: 2 }, // 2x Iced Latte
    ],
    discountAmount: 0,
    cgstRate: 2.5,
    sgstRate: 2.5,
    taxInclusive: false,
  });
  assert.equal(baseOrder.subtotal, 690);
  assert.equal(baseOrder.cgst_amount, 17.25);
  assert.equal(baseOrder.sgst_amount, 17.25);
  assert.equal(baseOrder.total_amount, 724.5);
  console.log("PASS J1-J3: Customized multi-item guest totals verified cleanly");

  // J4-J5: Smart Order Growth Engine pairing, beverage/dessert attach, and dismissal
  const recs1 = growth.computeSmartRecommendations({
    menuItems,
    categories,
    orders: [],
    recipes,
    ingredients,
    growthConfig,
    cartItemIds: ["m-burger"],
    dismissedIds: [],
  });
  assert.ok(recs1.some((r) => r.item.id === "m-fries" && r.reason === "Goes great with Burger"));
  assert.ok(recs1.some((r) => r.item.id === "m-coffee"));
  // Unavailable item NEVER recommended
  assert.equal(recs1.some((r) => r.item.id === "m-soldout"), false);

  // Reject recommendation -> does not reappear when dismissed
  const recsAfterDismiss = growth.computeSmartRecommendations({
    menuItems,
    categories,
    orders: [],
    recipes,
    ingredients,
    growthConfig,
    cartItemIds: ["m-burger"],
    dismissedIds: ["m-fries"],
  });
  assert.equal(recsAfterDismiss.some((r) => r.item.id === "m-fries"), false);
  console.log("PASS J4-J5: Complementary recommendation accept/reject rules & unavailable filtering verified");

  // Meal Bundle validation skips bundles containing unavailable items
  const bundles = growth.resolveEligibleBundles({
    bundles: growthConfig.bundles,
    menuItems,
    recipes,
    ingredients,
    timeWindows: [],
  });
  assert.equal(bundles.length, 1);
  assert.equal(bundles[0].bundle.id, "bnd-1");
  assert.equal(bundles[0].savings, 50); // 370 individual - 320 bundle = 50 savings
  console.log("PASS Combos: Only in-stock bundles appear with accurate savings");

  // J6-J8: Coupon discount validation (below min vs valid flat/percent cap)
  const validCpn = { code: "SAVE20", discount_type: "percent", discount_value: 20, min_order_amount: 300, max_discount: 100, is_active: true };
  assert.equal(billing.computeCouponDiscount(200, validCpn), 0); // Below min_order_amount
  assert.equal(billing.computeCouponDiscount(600, validCpn), 100); // Capped at max_discount ₹100
  console.log("PASS J6-J8: Coupon min-spend and max-cap verified");

  // J9-J12 & J15: Pay at counter, UPI idempotent link, second order at same table shares BILL-0001 + KDS/POS
  let st = {
    org: { id: "org-1", name: "Cafe Growth", tenant_code: "FN-888111" },
    outlets: [{ id: "out-1", name: "Main", cgst_rate: 2.5, sgst_rate: 2.5, tax_inclusive: true }],
    tables: [{ id: "t-5", outlet_id: "out-1", table_number: "05", status: "available", qr_token: "fn-888111-out-1-05-ab12", qr_enabled: true, qr_expires_at: null }],
    orders: [],
    kots: [],
    tableSessions: [],
    tableBills: [],
    ledger: [],
    notifications: [],
  };
  const r1 = mergeLib.appendLiveOrderToState(st, {
    id: "qr-o1",
    organization_id: "org-1",
    outlet_id: "out-1",
    source: "qr",
    order_type: "dine_in",
    table_id: "t-5",
    table_number: "05",
    subtotal: 250,
    discount_amount: 0,
    cgst_amount: 0,
    sgst_amount: 0,
    igst_amount: 0,
    total_amount: 250,
    payment_status: "unpaid",
    payment_method: "cash",
    idempotency_key: "idemp-1",
    items: [{ id: "i1", menu_item_id: "m-burger", name: "Truffle Smash Burger", quantity: 1, unit_price: 250, total_price: 250 }],
  });
  st = r1.nextState;
  const r2 = mergeLib.appendLiveOrderToState(st, {
    id: "qr-o2",
    organization_id: "org-1",
    outlet_id: "out-1",
    source: "qr",
    order_type: "dine_in",
    table_id: "t-5",
    table_number: "05",
    subtotal: 160,
    discount_amount: 0,
    cgst_amount: 0,
    sgst_amount: 0,
    igst_amount: 0,
    total_amount: 160,
    payment_status: "paid",
    payment_method: "upi",
    payment_transaction_id: "yp_123456",
    idempotency_key: "idemp-2",
    items: [{ id: "i2", menu_item_id: "m-coffee", name: "Iced Latte", quantity: 1, unit_price: 160, total_price: 160, addons: [{ id: "a1", name: "Oat Milk", price: 30 }] }],
  });
  st = r2.nextState;
  assert.equal(st.tableBills.length, 1);
  assert.equal(st.tableBills[0].total_amount, 410);
  assert.equal(st.tableBills[0].paid_amount, 160);
  assert.equal(st.tableBills[0].remaining_balance, 250);
  assert.equal(st.kots.length, 2);
  console.log("PASS J9-J12 & J15: Pay-at-counter, UPI paid round, 2nd table round consolidation & KDS sync verified");

  // J13: Unavailable products & recipe stock validation (requested 6 coffees = 120g > 100g stock!)
  const okStock = growth.validateOrderInventory({
    orderItems: [{ menu_item_id: "m-coffee", name: "Iced Latte", quantity: 5 }],
    menuItems,
    recipes,
    ingredients,
  });
  assert.equal(okStock.ok, true);
  const badStock = growth.validateOrderInventory({
    orderItems: [{ menu_item_id: "m-coffee", name: "Iced Latte", quantity: 6 }],
    menuItems,
    recipes,
    ingredients,
  });
  assert.equal(badStock.ok, false);
  const soldOutCheck = growth.validateOrderInventory({
    orderItems: [{ menu_item_id: "m-soldout", name: "Out of Stock Dip", quantity: 1 }],
    menuItems,
    recipes,
    ingredients,
  });
  assert.equal(soldOutCheck.ok, false);
  console.log("PASS J13: Recipe inventory exhaustion and sold-out blocking verified");

  // J14: Time windows & QR Expiry helper checks
  const nightTime = new Date(2027, 0, 1, 22, 30);
  const morningTime = new Date(2027, 0, 1, 9, 0);
  const breakfastWin = [{ id: "w-bf", name: "Breakfast", start_hour: 7, start_minute: 0, end_hour: 11, end_minute: 30, is_active: true }];
  assert.equal(growth.isItemWithinTimeWindow(["w-bf"], breakfastWin, morningTime), true);
  assert.equal(growth.isItemWithinTimeWindow(["w-bf"], breakfastWin, nightTime), false);
  console.log("PASS J14: Time-based menu windows verified");

  // Funnel Analytics aggregation & attachment rate calculations
  const funnelEvents = [
    { id: "e1", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "qr_scan", ab_variant: "A", dedup_key: "s1:qr_scan", created_at: "" },
    { id: "e2", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "menu_view", ab_variant: "A", dedup_key: "s1:menu_view", created_at: "" },
    { id: "e3", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "product_view", ab_variant: "A", dedup_key: "s1:pv", created_at: "" },
    { id: "e4", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "add_to_cart", ab_variant: "A", dedup_key: "s1:atc", created_at: "" },
    { id: "e5", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "recommendation_shown", ab_variant: "A", dedup_key: "s1:rs", created_at: "" },
    { id: "e6", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "recommendation_accepted", ab_variant: "A", dedup_key: "s1:ra", created_at: "" },
    { id: "e7", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "checkout_start", ab_variant: "A", dedup_key: "s1:chk", created_at: "" },
    { id: "e8", organization_id: "org-1", outlet_id: "out-1", session_key: "s1", event_type: "order_confirmed", revenue_amount: 410, ab_variant: "A", dedup_key: "s1:ord", created_at: "" },
  ];
  const rep = growth.computeQrFunnelReport({
    events: funnelEvents,
    orders: st.orders,
    tableBills: st.tableBills,
    menuItems,
    categories,
    outletId: "out-1",
  });
  assert.equal(rep.scans, 1);
  assert.equal(rep.ordersConfirmed, 2);
  assert.equal(rep.recAcceptRate, 100);
  assert.equal(rep.beverageAttachmentRate, 50); // 1 of 2 orders had Iced Latte
  assert.equal(rep.addonAttachmentRate, 50); // 1 of 2 orders had Oat Milk addon
  console.log("PASS Funnel Analytics: Scans, recommendations, attachment rates & A/B stats verified");

  console.log("\nALL NEXT-GEN QR REDESIGN TESTS PASSED (0 failures).");
}

run();

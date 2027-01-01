import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { listAdminTenantsDb, type AdminTenantRecord } from "@/lib/tenantAdminStore";
import { listAccountsDb } from "@/lib/authStore";
import { readLocalTenantStates } from "@/lib/tenantStateStore";
import { readAllPaymentConfigs, type PaymentIntegrationConfig } from "@/app/api/payments/config/route";
import { readAllYoupiTx, type YoupiTransaction } from "@/app/api/payments/youpi/route";
import {
  getPlatformSettingsDb,
  listAdminNotificationsDb,
  listApplicationsDb,
  listBillingAdjustmentsDb,
  listCampaignsDb,
  listFeatureEventsDb,
  listSmsLogsDb,
  listSupportTicketsDb,
  listSystemEventsDb,
} from "@/lib/adminStore";
import { listAuditLogsDb } from "@/lib/adminAuth";
import type { PlatformSettings } from "@/lib/adminTypes";
import { getCached, setCached, singleFlight } from "@/lib/fastCache";

export interface RawTenantState {
  org?: {
    id?: string;
    name?: string;
    tenant_code?: string;
    email?: string;
    phone?: string;
    gstin?: string;
    fssai_license?: string;
    business_category?: string;
    google_business_name?: string;
    google_place_id?: string;
    google_review_url?: string;
    logo_url?: string;
    created_at?: string;
  };
  outlets?: {
    id: string;
    name: string;
    address?: string;
    city?: string;
    phone?: string;
    gstin?: string;
    cgst_rate?: number;
    sgst_rate?: number;
    upi_id?: string;
    printer_width?: string;
    is_active?: boolean;
  }[];
  categories?: { id: string; name?: string }[];
  menuItems?: { id: string; name?: string; price?: number; is_available?: boolean }[];
  ingredients?: {
    id: string;
    outlet_id?: string;
    name?: string;
    unit?: string;
    current_stock?: number;
    min_stock_alert?: number;
    cost_per_unit?: number;
    updated_at?: string;
  }[];
  recipes?: { id: string; menu_item_id?: string; ingredient_id?: string; quantity_required?: number }[];
  suppliers?: { id: string; name?: string }[];
  purchaseOrders?: { id: string; status?: string; total_amount?: number; created_at?: string }[];
  tables?: {
    id: string;
    outlet_id?: string;
    table_number?: string;
    floor_name?: string;
    capacity?: number;
    status?: string;
    qr_token?: string;
  }[];
  customers?: {
    id: string;
    name?: string;
    phone?: string;
    email?: string;
    loyalty_points?: number;
    total_spent?: number;
    visit_count?: number;
    tags?: string[];
    created_at?: string;
  }[];
  coupons?: {
    id: string;
    code?: string;
    discount_type?: string;
    discount_value?: number;
    used_count?: number;
    is_active?: boolean;
  }[];
  staff?: {
    id: string;
    name?: string;
    email?: string;
    phone?: string;
    role?: string;
    is_active?: boolean;
    created_at?: string;
  }[];
  orders?: {
    id: string;
    organization_id?: string;
    outlet_id?: string;
    order_number?: string;
    invoice_number?: string;
    source?: string;
    order_type?: string;
    table_number?: string | null;
    customer_id?: string | null;
    customer_name?: string | null;
    status?: string;
    subtotal?: number;
    discount_amount?: number;
    coupon_code?: string | null;
    cgst_amount?: number;
    sgst_amount?: number;
    igst_amount?: number;
    total_amount?: number;
    payment_status?: string;
    payment_method?: string;
    is_held?: boolean;
    is_test?: boolean;
    items?: { name?: string; quantity?: number; unit_price?: number; total_price?: number }[];
    completed_at?: string | null;
    created_at?: string;
    updated_at?: string;
  }[];
  kots?: {
    id: string;
    outlet_id?: string;
    order_id?: string;
    order_number?: string;
    kot_number?: string;
    table_number?: string | null;
    station?: string;
    status?: string;
    items?: unknown[];
    created_at?: string;
  }[];
  ledger?: {
    id: string;
    organization_id?: string;
    outlet_id?: string;
    order_id?: string;
    order_number?: string;
    fee_amount?: number;
    status?: string;
    idempotency_key?: string;
    billed_at?: string;
    settled_at?: string | null;
  }[];
  reviews?: {
    id: string;
    customer_name?: string;
    rating?: number;
    comment?: string;
    reply?: string | null;
    created_at?: string;
  }[];
  notificationRecipients?: { id: string; name?: string; phone?: string; role?: string; is_active?: boolean }[];
  notifications?: { id: string; title?: string; message?: string; type?: string; target_role?: string; created_at?: string }[];
}

export interface SnapshotOrder {
  id: string;
  tenant_id: string;
  tenant_code: string;
  restaurant_name: string;
  outlet_id: string;
  outlet_name: string;
  city: string;
  order_number: string;
  invoice_number: string;
  source: string;
  order_type: string;
  table_number: string | null;
  customer_name: string;
  status: string;
  payment_status: string;
  payment_method: string;
  subtotal: number;
  discount_amount: number;
  coupon_code: string | null;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_amount: number;
  items_count: number;
  items: { name?: string; quantity?: number; unit_price?: number; total_price?: number }[];
  is_billable: boolean;
  is_test: boolean;
  platform_fee: number;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  prep_minutes: number | null;
}

export interface SnapshotOutlet {
  id: string;
  tenant_id: string;
  tenant_code: string;
  restaurant_name: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  gstin: string;
  is_active: boolean;
  orders_count: number;
  billable_orders_count: number;
  restaurant_sales: number;
  platform_revenue: number;
  avg_order_value: number;
  tables_count: number;
  kds_tickets: number;
  upi_connected: boolean;
  printer_width: string;
  last_sync_at: string;
  is_demo: boolean;
}

export interface SnapshotLedgerEntry {
  id: string;
  idempotency_key: string;
  tenant_id: string;
  tenant_code: string;
  restaurant_name: string;
  outlet_id: string;
  order_id: string;
  order_number: string;
  city: string;
  state_name: string;
  billable_amount: number;
  billing_date: string;
  payment_status: "charged" | "settled" | "credited" | "reversed";
  reconciliation_status: "reconciled" | "pending" | "adjusted";
  adjustments_count: number;
  is_demo: boolean;
}

export interface EnrichedRestaurant extends AdminTenantRecord {
  state_name: string;
  account_status: "active" | "inactive" | "suspended" | "pending";
  is_verified: boolean;
  acquisition_channel: string;
  business_category: string;
  outlets_count: number;
  tables_count: number;
  menu_items_count: number;
  categories_count: number;
  customers_count: number;
  staff_count: number;
  coupons_count: number;
  reviews_count: number;
  ingredients_count: number;
  recipes_count: number;
  live_orders_count: number;
  billable_orders_count: number;
  restaurant_sales: number;
  platform_revenue: number;
  outstanding_fees: number;
  collected_fees: number;
  upi_enabled: boolean;
  upi_vpa: string;
  google_connected: boolean;
  gstin: string;
  is_demo: boolean;
  last_order_at: string | null;
  features_used: string[];
}

export interface PlatformSnapshot {
  generated_at: string;
  settings: PlatformSettings;
  db_healthy: boolean;
  db_latency_ms: number;
  restaurants: EnrichedRestaurant[];
  statesByCode: Record<string, RawTenantState>;
  outlets: SnapshotOutlet[];
  orders: SnapshotOrder[];
  ledger: SnapshotLedgerEntry[];
  payments: (YoupiTransaction & { is_demo?: boolean })[];
  paymentConfigs: (Omit<PaymentIntegrationConfig, "youpi_api_key" | "youpi_webhook_secret"> & {
    has_api_key: boolean;
    has_webhook_secret: boolean;
  })[];
  tickets_count: number;
  pending_apps_count: number;
  qr_registered_customers: number;
  qr_reviewed_count: number;
  qr_review_sent_count: number;
}

export function isOrderBillable(
  order: {
    status?: string;
    is_held?: boolean;
    is_test?: boolean;
    order_number?: string;
    items?: unknown[];
  },
  settings: PlatformSettings
): boolean {
  if (!order || order.is_held) return false;
  const items = Array.isArray(order.items) ? order.items : [];
  if (items.length === 0) return false;
  const status = String(order.status || "").toLowerCase();
  if (status === "failed") return false;
  if (settings.exclude_cancelled && status === "cancelled") return false;
  if (settings.exclude_refunded && status === "refunded") return false;
  const isTest =
    Boolean(order.is_test) ||
    /^test[-_]/i.test(String(order.order_number || ""));
  if (settings.exclude_test_orders && isTest) return false;
  const eligible = Array.isArray(settings.eligible_order_statuses)
    ? settings.eligible_order_statuses.map((s) => s.toLowerCase())
    : ["completed", "served"];
  return eligible.includes(status);
}

export function detectTenantFeatures(
  st: RawTenantState,
  payCfg?: PaymentIntegrationConfig | null
): string[] {
  const used: string[] = [];
  const orders = Array.isArray(st.orders) ? st.orders : [];
  const kots = Array.isArray(st.kots) ? st.kots : [];
  const tables = Array.isArray(st.tables) ? st.tables : [];
  const ingredients = Array.isArray(st.ingredients) ? st.ingredients : [];
  const recipes = Array.isArray(st.recipes) ? st.recipes : [];
  const outlets = Array.isArray(st.outlets) ? st.outlets : [];
  const staff = Array.isArray(st.staff) ? st.staff : [];
  const customers = Array.isArray(st.customers) ? st.customers : [];
  const coupons = Array.isArray(st.coupons) ? st.coupons : [];
  const reviews = Array.isArray(st.reviews) ? st.reviews : [];
  const notifs = Array.isArray(st.notificationRecipients) ? st.notificationRecipients : [];

  if (orders.some((o) => o.source === "pos" || !o.source)) used.push("pos");
  if (orders.some((o) => o.source === "qr")) used.push("qr_ordering");
  if (tables.length > 0) used.push("table_management");
  if (kots.length > 0) used.push("kds");
  if (ingredients.length > 0) used.push("inventory");
  if (recipes.length > 0) used.push("recipe_management");
  if (outlets.length > 1) used.push("multi_outlet");
  if (staff.some((s) => s.role === "waiter")) used.push("waiter_app");
  if (notifs.some((n) => n.is_active && n.phone)) used.push("sms_notifications");
  if (orders.some((o) => Number(o.cgst_amount || 0) + Number(o.sgst_amount || 0) > 0 || o.invoice_number)) {
    used.push("gst_billing");
  }
  if (outlets.some((o) => o.printer_width)) used.push("thermal_printing");
  if (payCfg?.enabled && payCfg?.upi_vpa) used.push("upi_payments");
  if (customers.some((c) => Number(c.loyalty_points || 0) > 0)) used.push("loyalty");
  if (coupons.length > 0) used.push("coupons");
  if (reviews.length > 0 || st.org?.google_review_url || st.org?.google_place_id) {
    used.push("google_reviews");
  }
  return used;
}

export const ALL_FEATURE_DEFINITIONS: { key: string; label: string; category: string }[] = [
  { key: "pos", label: "POS Billing", category: "Orders" },
  { key: "qr_ordering", label: "QR Ordering", category: "Orders" },
  { key: "table_management", label: "Table Management", category: "Operations" },
  { key: "kds", label: "Kitchen Display System", category: "Operations" },
  { key: "inventory", label: "Inventory", category: "Back Office" },
  { key: "recipe_management", label: "Recipe Management", category: "Back Office" },
  { key: "multi_outlet", label: "Multi-Outlet", category: "Scale" },
  { key: "waiter_app", label: "Waiter App", category: "Operations" },
  { key: "sms_notifications", label: "SMS Notifications", category: "Comms" },
  { key: "gst_billing", label: "GST Billing", category: "Finance" },
  { key: "thermal_printing", label: "Thermal Printing", category: "Hardware" },
  { key: "upi_payments", label: "UPI Payments (YouPI-PG)", category: "Finance" },
  { key: "loyalty", label: "Loyalty", category: "Growth" },
  { key: "coupons", label: "Coupons", category: "Growth" },
  { key: "google_reviews", label: "Google Review Growth", category: "Growth" },
];

export async function buildPlatformSnapshot(
  opts?: { forceRefresh?: boolean }
): Promise<PlatformSnapshot> {
  const cacheKey = "admin:platform-snapshot";
  if (!opts?.forceRefresh) {
    const cached = getCached<PlatformSnapshot>(cacheKey);
    if (cached) return cached.value;
  }

  return singleFlight(`sf:${cacheKey}`, async () => {
    const pingStart = Date.now();
    let dbHealthy = false;
    let dbLatencyMs = 0;

    const sb = getSupabaseAdmin();
    let statesByCode: Record<string, RawTenantState> = {};
    const stateUpdatedAt: Record<string, string> = {};
    const payConfigsMap: Record<string, PaymentIntegrationConfig> = {
      ...readAllPaymentConfigs(),
    };
    let paymentTxList: (YoupiTransaction & { is_demo?: boolean })[] = readAllYoupiTx();
    let qrRegisteredCustomers = 0;
    let qrReviewedCount = 0;
    let qrReviewSentCount = 0;

    const localStates = readLocalTenantStates() as Record<string, RawTenantState>;
    statesByCode = { ...localStates };

    if (sb) {
      try {
        const [stRes, payCfgRes, payTxRes, qrRes] = await Promise.all([
          sb.from("findine_tenant_states").select("tenant_code, state, updated_at"),
          sb.from("findine_payment_configs").select("*"),
          sb
            .from("findine_payment_tx")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(1000),
          sb
            .from("findine_ip_sessions")
            .select("role")
            .like("ip", "qrphone:%"),
        ]);
        dbLatencyMs = Date.now() - pingStart;
        dbHealthy = !stRes.error;

        if (Array.isArray(stRes.data)) {
          for (const row of stRes.data) {
            const code = String(row.tenant_code || "").toUpperCase();
            if (code && row.state && typeof row.state === "object") {
              statesByCode[code] = row.state as RawTenantState;
              stateUpdatedAt[code] = String(row.updated_at || "");
            }
          }
        }
        if (Array.isArray(payCfgRes.data)) {
          for (const p of payCfgRes.data) {
            if (p.org_id) payConfigsMap[String(p.org_id)] = p as PaymentIntegrationConfig;
          }
        }
        if (Array.isArray(payTxRes.data) && payTxRes.data.length > 0) {
          paymentTxList = payTxRes.data.map((t) => ({
            ...(t as YoupiTransaction),
            amount: Number(t.amount || 0),
          }));
        }
        if (Array.isArray(qrRes.data)) {
          qrRegisteredCustomers = qrRes.data.length;
          for (const r of qrRes.data) {
            const roleStr = String(r.role || "");
            if (roleStr.includes("reviewed")) qrReviewedCount++;
            if (roleStr.includes("sent")) qrReviewSentCount++;
          }
        }
      } catch {
        dbHealthy = false;
        dbLatencyMs = Date.now() - pingStart;
      }
    }

    const [settings, tenantsRaw, accounts, adjustments, tickets, apps] = await Promise.all([
      getPlatformSettingsDb(),
      listAdminTenantsDb(),
      listAccountsDb(),
      listBillingAdjustmentsDb(1000),
      listSupportTicketsDb(),
      listApplicationsDb(),
    ]);

    // Merge verified accounts into tenant list view without mutating DB
    const tenantMap = new Map<string, AdminTenantRecord & Record<string, unknown>>();
    for (const t of tenantsRaw) {
      tenantMap.set(t.tenant_code.toUpperCase(), { ...t });
    }
    for (const a of accounts) {
      if (!a.verified || !a.tenant_code) continue;
      const code = a.tenant_code.toUpperCase();
      if (!tenantMap.has(code)) {
        tenantMap.set(code, {
          id: a.org_id || `org-${code.toLowerCase()}`,
          tenant_code: code,
          restaurant_name: a.restName || "Restaurant",
          owner_name: a.ownerName || "Owner",
          email: a.email,
          phone: a.phone || "",
          city: a.city || "",
          blocked: false,
          total_orders: 0,
          settled_income: 0,
          pending_payment: 0,
          created_at: a.createdAt || new Date().toISOString(),
          last_active_at: a.createdAt || new Date().toISOString(),
        });
      }
    }

    const feeRate = Number(settings.fee_per_order_inr ?? 1);
    const nowMs = Date.now();
    const inactivityMs = (settings.inactivity_days_threshold || 14) * 86_400_000;

    // Group adjustments by order_id and tenant_code (keep account-level vs order-level separate to prevent double-counting!)
    const adjByOrder = new Map<string, typeof adjustments>();
    const acctSettledByTenant = new Map<string, number>();
    const reversedByTenant = new Map<string, number>();
    const manualAdjByTenant = new Map<string, number>();
    for (const adj of adjustments) {
      if (adj.order_id) {
        const list = adjByOrder.get(adj.order_id) || [];
        list.push(adj);
        adjByOrder.set(adj.order_id, list);
      }
      const tc = adj.tenant_code.toUpperCase();
      if (adj.entry_type === "settlement" && !adj.order_id) {
        acctSettledByTenant.set(tc, (acctSettledByTenant.get(tc) || 0) + Number(adj.amount || 0));
      } else if (adj.entry_type === "refund" || adj.entry_type === "reversal") {
        reversedByTenant.set(tc, (reversedByTenant.get(tc) || 0) + Number(adj.amount || 0));
      } else if (adj.entry_type === "adjustment") {
        manualAdjByTenant.set(tc, (manualAdjByTenant.get(tc) || 0) + Number(adj.amount || 0));
      }
    }

    const allRestaurants: EnrichedRestaurant[] = [];
    const allOutlets: SnapshotOutlet[] = [];
    const allOrders: SnapshotOrder[] = [];
    const allLedger: SnapshotLedgerEntry[] = [];
    const seenLedgerKeys = new Set<string>();

    for (const t of tenantMap.values()) {
      const code = t.tenant_code.toUpperCase();
      if (code === "FN-000000") continue;
      const st = statesByCode[code] || {};
      const isDemo = Boolean(t.is_demo);
      const payCfg =
        payConfigsMap[t.id] ||
        Object.values(payConfigsMap).find(
          (p) => p.tenant_code?.toUpperCase() === code
        ) ||
        null;

      const rawOutlets = Array.isArray(st.outlets) && st.outlets.length > 0
        ? st.outlets
        : [
            {
              id: `outlet-${code.toLowerCase()}-1`,
              name: `${t.restaurant_name} — Main`,
              city: t.city || "",
              phone: t.phone || "",
              is_active: true,
              printer_width: "80mm",
            },
          ];
      const outletById = new Map(rawOutlets.map((o) => [o.id, o]));
      const rawOrders = Array.isArray(st.orders) ? st.orders : [];
      const rawTables = Array.isArray(st.tables) ? st.tables : [];
      const rawKots = Array.isArray(st.kots) ? st.kots : [];
      const ledgerByOrder = new Map(
        (Array.isArray(st.ledger) ? st.ledger : []).map((l) => [String(l.order_id || ""), l])
      );

      let restSales = 0;
      let billableCount = 0;
      let settledFee = 0;
      let chargedFee = 0;
      let lastOrderAt: string | null = null;
      const outletStats = new Map<
        string,
        { orders: number; billable: number; sales: number; revenue: number }
      >();

      for (const o of rawOrders) {
        if (!o?.id) continue;
        const outlet = (o.outlet_id && outletById.get(o.outlet_id)) || rawOutlets[0];
        const oid = outlet?.id || `outlet-${code.toLowerCase()}-1`;
        const billable = isOrderBillable(o, settings);
        const isTest =
          Boolean(o.is_test) || /^test[-_]/i.test(String(o.order_number || ""));
        const totalAmt = Number(o.total_amount || 0);
        const createdIso = o.created_at || t.created_at;
        const completedIso = o.completed_at || null;
        if (!lastOrderAt || Date.parse(createdIso) > Date.parse(lastOrderAt)) {
          lastOrderAt = createdIso;
        }
        let prepMins: number | null = null;
        if (completedIso && createdIso) {
          const diff = (Date.parse(completedIso) - Date.parse(createdIso)) / 60_000;
          if (Number.isFinite(diff) && diff >= 0 && diff <= 240) {
            prepMins = Number(diff.toFixed(1));
          }
        }

        const stEntry = outletStats.get(oid) || {
          orders: 0,
          billable: 0,
          sales: 0,
          revenue: 0,
        };
        stEntry.orders += 1;
        if (o.status !== "cancelled" && o.status !== "refunded") {
          stEntry.sales += totalAmt;
          restSales += totalAmt;
        }
        const feeForOrder = billable ? feeRate : 0;
        if (billable) {
          stEntry.billable += 1;
          stEntry.revenue += feeForOrder;
          billableCount += 1;

          // Scope ledger idempotency key by tenant_code + order_id to avoid cross-tenant ID collisions
          const idempKey = `order_fee_${code}_${o.id}`;
          if (!seenLedgerKeys.has(idempKey)) {
            seenLedgerKeys.add(idempKey);
            const rawLed = ledgerByOrder.get(o.id);
            const orderAdjs = adjByOrder.get(o.id) || [];
            const hasReversal = orderAdjs.some(
              (a) => a.entry_type === "reversal" || a.entry_type === "refund"
            );
            const hasSettlement =
              rawLed?.status === "settled" ||
              orderAdjs.some((a) => a.entry_type === "settlement");
            const payStatus: SnapshotLedgerEntry["payment_status"] = hasReversal
              ? "reversed"
              : hasSettlement
              ? "settled"
              : "charged";

            if (payStatus === "settled") settledFee += feeForOrder;
            else if (payStatus === "charged") chargedFee += feeForOrder;

            allLedger.push({
              id: rawLed?.id || `fee-${o.id}`,
              idempotency_key: idempKey,
              tenant_id: t.id,
              tenant_code: code,
              restaurant_name: t.restaurant_name,
              outlet_id: oid,
              order_id: o.id,
              order_number: o.order_number || "ORD",
              city: outlet?.city || t.city || "Unspecified",
              state_name: String(t.state_name || ""),
              billable_amount: feeForOrder,
              billing_date: rawLed?.billed_at || completedIso || createdIso,
              payment_status: payStatus,
              reconciliation_status:
                orderAdjs.length > 0
                  ? "adjusted"
                  : payStatus === "settled"
                  ? "reconciled"
                  : "pending",
              adjustments_count: orderAdjs.length,
              is_demo: isDemo,
            });
          }
        }
        outletStats.set(oid, stEntry);

        allOrders.push({
          id: o.id,
          tenant_id: t.id,
          tenant_code: code,
          restaurant_name: t.restaurant_name,
          outlet_id: oid,
          outlet_name: outlet?.name || "Main",
          city: outlet?.city || t.city || "Unspecified",
          order_number: o.order_number || o.id,
          invoice_number: o.invoice_number || "",
          source: o.source || "pos",
          order_type: o.order_type || "dine_in",
          table_number: o.table_number ?? null,
          customer_name: o.customer_name || "Guest",
          status: o.status || "new",
          payment_status: o.payment_status || "unpaid",
          payment_method: o.payment_method || "cash",
          subtotal: Number(o.subtotal || 0),
          discount_amount: Number(o.discount_amount || 0),
          coupon_code: o.coupon_code ?? null,
          cgst_amount: Number(o.cgst_amount || 0),
          sgst_amount: Number(o.sgst_amount || 0),
          igst_amount: Number(o.igst_amount || 0),
          total_amount: totalAmt,
          items_count: Array.isArray(o.items) ? o.items.length : 0,
          items: Array.isArray(o.items) ? o.items : [],
          is_billable: billable,
          is_test: isTest,
          platform_fee: feeForOrder,
          is_demo: isDemo,
          created_at: createdIso,
          updated_at: o.updated_at || createdIso,
          completed_at: completedIso,
          prep_minutes: prepMins,
        });
      }

      const adjSettled = acctSettledByTenant.get(code) || 0;
      const adjReversed = reversedByTenant.get(code) || 0;
      const adjManual = manualAdjByTenant.get(code) || 0;
      const totalCollected = Math.max(
        Number(t.settled_income || 0),
        Number((settledFee + adjSettled).toFixed(2))
      );
      const grossPlatformRev = Math.max(
        0,
        Number((billableCount * feeRate - adjReversed + adjManual).toFixed(2))
      );
      const outstanding = Math.max(
        0,
        Number(Math.max(chargedFee - adjSettled - adjReversed + adjManual, grossPlatformRev - totalCollected).toFixed(2))
      );

      for (const o of rawOutlets) {
        const s = outletStats.get(o.id) || { orders: 0, billable: 0, sales: 0, revenue: 0 };
        allOutlets.push({
          id: o.id,
          tenant_id: t.id,
          tenant_code: code,
          restaurant_name: t.restaurant_name,
          name: o.name || "Main Branch",
          address: o.address || "",
          city: o.city || t.city || "Unspecified",
          phone: o.phone || t.phone || "",
          gstin: o.gstin || st.org?.gstin || "",
          is_active: o.is_active !== false,
          orders_count: s.orders,
          billable_orders_count: s.billable,
          restaurant_sales: Number(s.sales.toFixed(2)),
          platform_revenue: Number(s.revenue.toFixed(2)),
          avg_order_value: s.orders > 0 ? Number((s.sales / s.orders).toFixed(2)) : 0,
          tables_count: rawTables.filter((tb) => !tb.outlet_id || tb.outlet_id === o.id).length,
          kds_tickets: rawKots.filter((k) => !k.outlet_id || k.outlet_id === o.id).length,
          upi_connected: Boolean(o.upi_id || (payCfg?.enabled && payCfg?.upi_vpa)),
          printer_width: o.printer_width || "80mm",
          last_sync_at: stateUpdatedAt[code] || t.last_active_at,
          is_demo: isDemo,
        });
      }

      const lastActiveMs = Math.max(
        Date.parse(t.last_active_at || "") || 0,
        Date.parse(lastOrderAt || "") || 0,
        Date.parse(stateUpdatedAt[code] || "") || 0
      );
      const rawStatus = String(t.account_status || "");
      const derivedStatus: EnrichedRestaurant["account_status"] = t.blocked
        ? "suspended"
        : rawStatus === "pending"
        ? "pending"
        : lastActiveMs > 0 && nowMs - lastActiveMs <= inactivityMs
        ? "active"
        : rawOrders.length > 0
        ? "inactive"
        : "active";

      allRestaurants.push({
        ...t,
        state_name: String(t.state_name || ""),
        account_status: derivedStatus,
        is_verified: Boolean(t.is_verified),
        acquisition_channel: String(t.acquisition_channel || "organic"),
        business_category: st.org?.business_category || "Cafe & Bistro",
        outlets_count: rawOutlets.length,
        tables_count: rawTables.length,
        menu_items_count: Array.isArray(st.menuItems) ? st.menuItems.length : 0,
        categories_count: Array.isArray(st.categories) ? st.categories.length : 0,
        customers_count: Array.isArray(st.customers) ? st.customers.length : 0,
        staff_count: Array.isArray(st.staff) ? st.staff.length : 0,
        coupons_count: Array.isArray(st.coupons) ? st.coupons.length : 0,
        reviews_count: Array.isArray(st.reviews) ? st.reviews.length : 0,
        ingredients_count: Array.isArray(st.ingredients) ? st.ingredients.length : 0,
        recipes_count: Array.isArray(st.recipes) ? st.recipes.length : 0,
        live_orders_count: rawOrders.length,
        billable_orders_count: billableCount,
        restaurant_sales: Number(restSales.toFixed(2)),
        platform_revenue: grossPlatformRev,
        outstanding_fees: outstanding,
        collected_fees: Number(totalCollected.toFixed(2)),
        upi_enabled: Boolean(payCfg?.enabled && payCfg?.upi_vpa),
        upi_vpa: payCfg?.upi_vpa || "",
        google_connected: Boolean(st.org?.google_review_url || st.org?.google_place_id),
        gstin: st.org?.gstin || rawOutlets[0]?.gstin || "",
        is_demo: isDemo,
        last_order_at: lastOrderAt,
        features_used: detectTenantFeatures(st, payCfg),
      });
    }

    const sanitizedConfigs = Object.values(payConfigsMap).map((c) => {
      const { youpi_api_key, youpi_webhook_secret, ...safe } = c;
      return {
        ...safe,
        has_api_key: Boolean(youpi_api_key),
        has_webhook_secret: Boolean(youpi_webhook_secret),
      };
    });

    allOrders.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    allLedger.sort((a, b) => Date.parse(b.billing_date) - Date.parse(a.billing_date));

    const snapshot: PlatformSnapshot = {
      generated_at: new Date().toISOString(),
      settings,
      db_healthy: dbHealthy,
      db_latency_ms: dbLatencyMs,
      restaurants: allRestaurants,
      statesByCode,
      outlets: allOutlets,
      orders: allOrders,
      ledger: allLedger,
      payments: paymentTxList,
      paymentConfigs: sanitizedConfigs,
      tickets_count: tickets.length,
      pending_apps_count: apps.filter(
        (a) => a.status === "pending" || a.status === "under_review"
      ).length,
      qr_registered_customers: qrRegisteredCustomers,
      qr_reviewed_count: qrReviewedCount,
      qr_review_sent_count: qrReviewSentCount,
    };

    setCached(cacheKey, snapshot, 4000);
    return snapshot;
  });
}

export async function buildLiveActivityFeed(limit = 80) {
  const [snap, audits, smsLogs, sysEvents, notifs] = await Promise.all([
    buildPlatformSnapshot(),
    listAuditLogsDb(40),
    listSmsLogsDb(40),
    listSystemEventsDb(40),
    listAdminNotificationsDb(20),
  ]);

  interface ActivityItem {
    id: string;
    kind: "order" | "payment" | "signup" | "sms" | "audit" | "system" | "notification";
    severity: "info" | "success" | "warning" | "critical";
    title: string;
    subtitle: string;
    tenant_code?: string;
    amount?: number;
    timestamp: string;
  }

  const events: ActivityItem[] = [];

  for (const o of snap.orders.slice(0, 40)) {
    events.push({
      id: `act-ord-${o.id}`,
      kind: "order",
      severity: o.status === "cancelled" ? "warning" : o.is_billable ? "success" : "info",
      title: `${o.order_number} · ${o.restaurant_name}`,
      subtitle: `${o.source.toUpperCase()} · ${o.status.toUpperCase()}${o.is_billable ? " · ₹1 billable" : ""}`,
      tenant_code: o.tenant_code,
      amount: o.total_amount,
      timestamp: o.created_at,
    });
  }
  for (const p of snap.payments.slice(0, 20)) {
    events.push({
      id: `act-pay-${p.id}`,
      kind: "payment",
      severity:
        p.status === "FAILED" ? "critical" : p.status === "VERIFIED" ? "success" : "warning",
      title: `UPI ${p.status} · ${p.order_ref}`,
      subtitle: `${p.merchant_name} (${p.upi_vpa})${p.utr ? ` · UTR ${p.utr}` : ""}`,
      tenant_code: p.tenant_code,
      amount: p.amount,
      timestamp: p.updated_at || p.created_at,
    });
  }
  for (const r of snap.restaurants.slice(0, 20)) {
    events.push({
      id: `act-reg-${r.id}`,
      kind: "signup",
      severity: r.blocked ? "critical" : "info",
      title: `Restaurant: ${r.restaurant_name}`,
      subtitle: `Owner: ${r.owner_name} · ${r.city || "India"} · ${r.tenant_code}`,
      tenant_code: r.tenant_code,
      timestamp: r.created_at,
    });
  }
  for (const s of smsLogs.slice(0, 20)) {
    events.push({
      id: `act-sms-${s.id}`,
      kind: "sms",
      severity: s.status === "failed" ? "critical" : "info",
      title: `SMS ${s.status.toUpperCase()} · ${s.recipient_role}`,
      subtitle: `${s.provider} → ${s.phone_masked}${s.restaurant_name ? ` (${s.restaurant_name})` : ""}`,
      tenant_code: s.tenant_code || undefined,
      timestamp: s.created_at,
    });
  }
  for (const a of audits.slice(0, 25)) {
    events.push({
      id: `act-aud-${a.id}`,
      kind: "audit",
      severity: a.result === "denied" || a.result === "failure" ? "warning" : "info",
      title: `Admin: ${a.action}`,
      subtitle: `${a.admin_email} (${a.admin_role}) → ${a.target_entity}${a.target_id ? ` #${a.target_id}` : ""}`,
      timestamp: a.created_at,
    });
  }
  for (const e of sysEvents.slice(0, 20)) {
    events.push({
      id: `act-sys-${e.id}`,
      kind: "system",
      severity: e.severity === "critical" ? "critical" : e.severity === "high" ? "warning" : "info",
      title: `${e.service} · ${e.event_type}`,
      subtitle: e.message,
      timestamp: e.created_at,
    });
  }
  for (const n of notifs.slice(0, 10)) {
    events.push({
      id: `act-not-${n.id}`,
      kind: "notification",
      severity: n.severity,
      title: n.title,
      subtitle: n.message,
      timestamp: n.created_at,
    });
  }

  events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return { events: events.slice(0, limit), db_healthy: snap.db_healthy, generated_at: snap.generated_at };
}

export {
  listAuditLogsDb,
  listBillingAdjustmentsDb,
  listCampaignsDb,
  listFeatureEventsDb,
  listSmsLogsDb,
  listSupportTicketsDb,
  listSystemEventsDb,
  listApplicationsDb,
  listAdminNotificationsDb,
};

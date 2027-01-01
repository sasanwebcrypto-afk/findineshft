import {
  applyPaymentToBill,
  deriveBillStatus,
  fromPaise,
  isSessionActive,
  recalculateConsolidatedBill,
  toPaise,
} from "@/lib/billingEngine";
import type {
  InventoryTransaction,
  Order,
  Outlet,
  PaymentMethod,
  TableBill,
  TableSession,
} from "@/types/dineos";

export interface LooseOrder {
  id?: string;
  organization_id?: string;
  outlet_id?: string;
  order_number?: string;
  invoice_number?: string;
  table_session_id?: string | null;
  bill_id?: string | null;
  bill_number?: string | null;
  submission_number?: number;
  idempotency_key?: string | null;
  source?: string;
  order_type?: string;
  table_id?: string | null;
  table_number?: string | null;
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
  items?: unknown[];
  completed_at?: string | null;
  created_at?: string;
  updated_at?: string;
  [k: string]: unknown;
}

export interface LooseKot {
  id?: string;
  organization_id?: string;
  outlet_id?: string;
  order_id?: string;
  order_number?: string;
  bill_id?: string | null;
  table_session_id?: string | null;
  submission_number?: number;
  table_number?: string | null;
  kot_number?: string;
  station?: string;
  items?: unknown[];
  status?: string;
  print_count?: number;
  created_at?: string;
  [k: string]: unknown;
}

export interface LooseLedgerEntry {
  id?: string;
  organization_id?: string;
  outlet_id?: string;
  order_id?: string;
  order_number?: string;
  fee_amount?: number;
  status?: string;
  idempotency_key?: string;
  billed_at?: string;
  settled_at?: string | null;
  [k: string]: unknown;
}

export interface LooseNotification {
  id?: string;
  title?: string;
  message?: string;
  target_role?: string;
  phone?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  [k: string]: unknown;
}

export interface LooseTable {
  id?: string;
  status?: string;
  [k: string]: unknown;
}

export interface LooseEntity {
  id?: string;
  created_at?: string;
  reply?: string | null;
  [k: string]: unknown;
}

export type TenantStateBlob = Record<string, unknown>;

const ORDER_STATUS_RANK: Record<string, number> = {
  new: 1,
  accepted: 2,
  preparing: 3,
  ready: 4,
  served: 5,
  completed: 6,
  cancelled: 7,
  refunded: 8,
};

const PAYMENT_STATUS_RANK: Record<string, number> = {
  unpaid: 0,
  partial: 1,
  paid: 2,
  refunded: 3,
};

const KOT_STATUS_RANK: Record<string, number> = {
  new: 1,
  preparing: 2,
  ready: 3,
};

const LEDGER_STATUS_RANK: Record<string, number> = {
  charged: 1,
  credited: 2,
  settled: 3,
};

const SESSION_STATUS_RANK: Record<string, number> = {
  open: 1,
  payment_pending: 2,
  partially_paid: 3,
  paid: 4,
  closed: 5,
  cancelled: 6,
};

function mergeTableSessions(srv: unknown, cli: unknown): TableSession[] {
  const map = new Map<string, TableSession>();
  for (const list of [srv, cli]) {
    if (!Array.isArray(list)) continue;
    for (const s of list as TableSession[]) {
      if (!s?.id) continue;
      const prev = map.get(s.id);
      if (!prev) {
        map.set(s.id, s);
        continue;
      }
      const pRank = SESSION_STATUS_RANK[prev.status] || 1;
      const cRank = SESSION_STATUS_RANK[s.status] || 1;
      map.set(s.id, {
        ...prev,
        ...s,
        status: cRank >= pRank ? s.status : prev.status,
        closed_at: s.closed_at || prev.closed_at || null,
        updated_at: toMs(s.updated_at) >= toMs(prev.updated_at) ? s.updated_at : prev.updated_at,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => toMs(b.opened_at) - toMs(a.opened_at));
}

function mergeTableBills(srv: unknown, cli: unknown, mergedOrders: LooseOrder[], outlets: Outlet[]): TableBill[] {
  const map = new Map<string, TableBill>();
  for (const list of [srv, cli]) {
    if (!Array.isArray(list)) continue;
    for (const b of list as TableBill[]) {
      if (!b?.id) continue;
      const prev = map.get(b.id);
      if (!prev) {
        map.set(b.id, b);
        continue;
      }
      const payMap = new Map<string, TableBill["payments"][number]>();
      for (const p of [...(prev.payments || []), ...(b.payments || [])]) {
        if (p?.idempotency_key || p?.id) payMap.set(p.idempotency_key || p.id, p);
      }
      const adjMap = new Map<string, TableBill["adjustments"][number]>();
      for (const a of [...(prev.adjustments || []), ...(b.adjustments || [])]) {
        if (a?.id) adjMap.set(a.id, a);
      }
      const pRank = SESSION_STATUS_RANK[prev.status] || 1;
      const cRank = SESSION_STATUS_RANK[b.status] || 1;
      map.set(b.id, {
        ...prev,
        ...b,
        order_ids: Array.from(new Set([...(prev.order_ids || []), ...(b.order_ids || [])])),
        payments: Array.from(payMap.values()),
        adjustments: Array.from(adjMap.values()),
        status: cRank >= pRank ? b.status : prev.status,
        closed_at: b.closed_at || prev.closed_at || null,
      });
    }
  }

  return Array.from(map.values())
    .map((b) => {
      const linked = mergedOrders.filter(
        (o) => o?.bill_id === b.id || (b.order_ids || []).includes(String(o?.id || ""))
      ) as Order[];
      if (linked.length === 0) return b;
      const outlet = outlets.find((ol) => ol.id === b.outlet_id) || outlets[0];
      return recalculateConsolidatedBill({ bill: b, linkedOrders: linked, outlet });
    })
    .sort((a, b) => toMs(b.created_at) - toMs(a.created_at));
}

function toMs(iso?: string | null): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function buildInvoiceNumber(order: LooseOrder): string {
  if (order.invoice_number) return String(order.invoice_number);
  const datePart = new Date(toMs(order.created_at) || Date.now())
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");
  const suffix =
    String(order.order_number || order.id || "100")
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(-6) || "100";
  return `INV-${datePart}-${suffix}`;
}

function mergeOrderPair(a: LooseOrder, b: LooseOrder): LooseOrder {
  const aTime = toMs(a.updated_at || a.created_at);
  const bTime = toMs(b.updated_at || b.created_at);
  const aRank = ORDER_STATUS_RANK[String(a.status || "")] || 0;
  const bRank = ORDER_STATUS_RANK[String(b.status || "")] || 0;
  const aPayRank = PAYMENT_STATUS_RANK[String(a.payment_status || "unpaid")] || 0;
  const bPayRank = PAYMENT_STATUS_RANK[String(b.payment_status || "unpaid")] || 0;

  const primary = bTime > aTime ? b : aTime > bTime ? a : bRank >= aRank ? b : a;
  const bestStatus = bRank > aRank ? b.status : a.status;
  const bestPaymentStatus = bPayRank > aPayRank ? b.payment_status : a.payment_status;

  return {
    ...primary,
    status: primary === b && bTime > aTime && bRank === aRank ? b.status : bestStatus,
    payment_status: bestPaymentStatus,
    invoice_number: a.invoice_number || b.invoice_number || buildInvoiceNumber(primary),
    completed_at: a.completed_at || b.completed_at || null,
  };
}

function ensureLedgerIntegrity(
  orders: LooseOrder[],
  existingLedger: LooseLedgerEntry[]
): LooseLedgerEntry[] {
  const byKey = new Map<string, LooseLedgerEntry>();
  for (const entry of existingLedger) {
    if (!entry) continue;
    const key = String(entry.idempotency_key || entry.id || "");
    if (!key) continue;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, entry);
      continue;
    }
    const prevRank = LEDGER_STATUS_RANK[String(prev.status || "charged")] || 1;
    const curRank = LEDGER_STATUS_RANK[String(entry.status || "charged")] || 1;
    if (curRank >= prevRank) {
      byKey.set(key, {
        ...prev,
        ...entry,
        status: curRank >= prevRank ? entry.status : prev.status,
        settled_at: entry.settled_at || prev.settled_at || null,
      });
    }
  }

  for (const ord of orders) {
    if (!ord?.id || ord.is_held) continue;
    const status = String(ord.status || "").toLowerCase();
    const isTest =
      Boolean((ord as Record<string, unknown>).is_test) ||
      /^test[-_]/i.test(String(ord.order_number || ""));
    if (status === "cancelled" || status === "refunded" || status === "failed" || isTest) {
      continue;
    }
    const items = Array.isArray(ord.items) ? ord.items : [];
    if (items.length === 0) continue;
    const idempKey = `order_fee_${ord.id}`;
    if (!byKey.has(idempKey)) {
      byKey.set(idempKey, {
        id: `fee-${ord.id}`,
        organization_id: ord.organization_id || "",
        outlet_id: ord.outlet_id || "",
        order_id: ord.id,
        order_number: ord.order_number || "ORD",
        fee_amount: 1,
        status: "charged",
        idempotency_key: idempKey,
        billed_at: ord.created_at || new Date().toISOString(),
      });
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => toMs(b.billed_at) - toMs(a.billed_at)
  );
}

/**
 * Merges a dashboard state write on top of the latest server state so
 * concurrent QR/POS orders, KOTs, notifications, and ₹1 ledger fees
 * written milliseconds earlier are NEVER overwritten.
 */
export function mergeTenantStateForDashboardWrite(
  serverState: TenantStateBlob | null,
  clientState: TenantStateBlob
): TenantStateBlob {
  if (!serverState || typeof serverState !== "object") {
    const clientOrders = Array.isArray(clientState.orders)
      ? (clientState.orders as LooseOrder[])
      : [];
    const clientLedger = Array.isArray(clientState.ledger)
      ? (clientState.ledger as LooseLedgerEntry[])
      : [];
    return {
      ...clientState,
      ledger: ensureLedgerIntegrity(clientOrders, clientLedger),
    };
  }

  const serverOrders = Array.isArray(serverState.orders)
    ? (serverState.orders as LooseOrder[])
    : [];
  const clientOrders = Array.isArray(clientState.orders)
    ? (clientState.orders as LooseOrder[])
    : [];
  const srvDelObj =
    serverState.deletedIds && typeof serverState.deletedIds === "object"
      ? (serverState.deletedIds as Record<string, string[]>)
      : {};
  const cliDelObj =
    clientState.deletedIds && typeof clientState.deletedIds === "object"
      ? (clientState.deletedIds as Record<string, string[]>)
      : {};
  const deletedOrdersSet = new Set<string>([
    ...(Array.isArray(srvDelObj.orders) ? srvDelObj.orders : []),
    ...(Array.isArray(cliDelObj.orders) ? cliDelObj.orders : []),
  ]);
  const activeOrgId =
    (clientState.org as { id?: string } | undefined)?.id ||
    (serverState.org as { id?: string } | undefined)?.id ||
    "";

  const clientOrderIds = new Set(
    clientOrders.map((o) => String(o?.id || "")).filter(Boolean)
  );
  const orderMap = new Map<string, LooseOrder>();
  for (const o of serverOrders) {
    if (!o?.id || deletedOrdersSet.has(String(o.id))) continue;
    if (activeOrgId && o.organization_id && o.organization_id !== activeOrgId) continue;
    orderMap.set(o.id, o);
  }
  for (const o of clientOrders) {
    if (!o?.id || deletedOrdersSet.has(String(o.id))) continue;
    if (activeOrgId && o.organization_id && o.organization_id !== activeOrgId) continue;
    const prev = orderMap.get(o.id);
    orderMap.set(o.id, prev ? mergeOrderPair(prev, o) : o);
  }
  const mergedOrders = Array.from(orderMap.values()).sort(
    (a, b) => toMs(b.created_at) - toMs(a.created_at)
  );

  // Merge KOTs monotonically (respecting deleted orders & deleted KOTs)
  const deletedKotsSet = new Set<string>([
    ...(Array.isArray(srvDelObj.kots) ? srvDelObj.kots : []),
    ...(Array.isArray(cliDelObj.kots) ? cliDelObj.kots : []),
  ]);
  const serverKots = Array.isArray(serverState.kots)
    ? (serverState.kots as LooseKot[])
    : [];
  const clientKots = Array.isArray(clientState.kots)
    ? (clientState.kots as LooseKot[])
    : [];
  const kotMap = new Map<string, LooseKot>();
  for (const k of [...serverKots, ...clientKots]) {
    if (!k?.id && !k?.order_id) continue;
    if (k.id && deletedKotsSet.has(String(k.id))) continue;
    if (k.order_id && deletedOrdersSet.has(String(k.order_id))) continue;
    const key = String(k.order_id || k.id);
    const prev = kotMap.get(key);
    if (!prev) {
      kotMap.set(key, k);
    } else {
      const prevRank = KOT_STATUS_RANK[String(prev.status || "new")] || 1;
      const curRank = KOT_STATUS_RANK[String(k.status || "new")] || 1;
      kotMap.set(key, curRank >= prevRank ? { ...prev, ...k } : prev);
    }
  }
  const mergedKots = Array.from(kotMap.values()).sort(
    (a, b) => toMs(b.created_at) - toMs(a.created_at)
  );

  // Merge Ledger monotonically and guarantee 100% ₹1/order integrity
  const serverLedger = Array.isArray(serverState.ledger)
    ? (serverState.ledger as LooseLedgerEntry[])
    : [];
  const clientLedger = Array.isArray(clientState.ledger)
    ? (clientState.ledger as LooseLedgerEntry[])
    : [];
  const mergedLedger = ensureLedgerIntegrity(mergedOrders, [
    ...serverLedger,
    ...clientLedger,
  ]);

  // Merge Notifications monotonically (keep read sticky, cap to 200 recent)
  const serverNotifs = Array.isArray(serverState.notifications)
    ? (serverState.notifications as LooseNotification[])
    : [];
  const clientNotifs = Array.isArray(clientState.notifications)
    ? (clientState.notifications as LooseNotification[])
    : [];
  const notifMap = new Map<string, LooseNotification>();
  for (const n of [...serverNotifs, ...clientNotifs]) {
    if (!n?.id) continue;
    const prev = notifMap.get(n.id);
    notifMap.set(
      n.id,
      prev
        ? { ...prev, ...n, is_read: Boolean(prev.is_read || n.is_read) }
        : n
    );
  }
  const mergedNotifs = Array.from(notifMap.values())
    .sort((a, b) => toMs(b.created_at) - toMs(a.created_at))
    .slice(0, 200);

  // Preserve occupied table status for brand-new server-only live orders
  const newServerOccupiedTableIds = new Set<string>();
  for (const o of serverOrders) {
    if (
      o?.id &&
      !clientOrderIds.has(o.id) &&
      o.table_id &&
      o.status !== "completed" &&
      o.status !== "cancelled" &&
      o.status !== "refunded"
    ) {
      newServerOccupiedTableIds.add(String(o.table_id));
    }
  }
  const baseTables = Array.isArray(clientState.tables)
    ? (clientState.tables as LooseTable[])
    : Array.isArray(serverState.tables)
    ? (serverState.tables as LooseTable[])
    : [];
  const mergedTables =
    newServerOccupiedTableIds.size > 0
      ? baseTables.map((t) =>
          t?.id && newServerOccupiedTableIds.has(String(t.id))
            ? { ...t, status: "occupied" }
            : t
        )
      : baseTables;

  // Union customers & reviews by id so concurrent QR customer registrations/reviews never vanish
  const deletedMap =
    (clientState.deletedIds && typeof clientState.deletedIds === "object"
      ? (clientState.deletedIds as Record<string, string[]>)
      : null) ||
    (serverState.deletedIds && typeof serverState.deletedIds === "object"
      ? (serverState.deletedIds as Record<string, string[]>)
      : null) ||
    {};

  const serverDeletedMap =
    serverState.deletedIds && typeof serverState.deletedIds === "object"
      ? (serverState.deletedIds as Record<string, string[]>)
      : {};
  const clientDeletedMap =
    clientState.deletedIds && typeof clientState.deletedIds === "object"
      ? (clientState.deletedIds as Record<string, string[]>)
      : {};

  const mergeDeletedKey = (key: string): string[] => {
    const set = new Set<string>([
      ...(Array.isArray(serverDeletedMap[key]) ? serverDeletedMap[key] : []),
      ...(Array.isArray(clientDeletedMap[key]) ? clientDeletedMap[key] : []),
    ]);
    return Array.from(set).slice(-300);
  };

  const mergedDeletedIds: Record<string, string[]> = {
    categories: mergeDeletedKey("categories"),
    menuItems: mergeDeletedKey("menuItems"),
    ingredients: mergeDeletedKey("ingredients"),
    staff: mergeDeletedKey("staff"),
    orders: mergeDeletedKey("orders"),
    kots: mergeDeletedKey("kots"),
    tables: mergeDeletedKey("tables"),
    recipes: mergeDeletedKey("recipes"),
    coupons: mergeDeletedKey("coupons"),
    addons: mergeDeletedKey("addons"),
    suppliers: mergeDeletedKey("suppliers"),
    purchaseOrders: mergeDeletedKey("purchaseOrders"),
    notificationRecipients: mergeDeletedKey("notificationRecipients"),
  };

  const mergeById = (srv: unknown, cli: unknown, deleteKey?: string): LooseEntity[] => {
    const deletedSet = new Set<string>(
      deleteKey
        ? [
            ...(Array.isArray(deletedMap[deleteKey]) ? deletedMap[deleteKey] : []),
            ...(Array.isArray(mergedDeletedIds[deleteKey]) ? mergedDeletedIds[deleteKey] : []),
          ]
        : []
    );
    const map = new Map<string, LooseEntity>();
    if (Array.isArray(srv)) {
      for (const item of srv as LooseEntity[]) {
        if (item?.id && !deletedSet.has(String(item.id))) {
          map.set(item.id, item);
        }
      }
    }
    if (Array.isArray(cli)) {
      for (const item of cli as LooseEntity[]) {
        if (!item?.id || deletedSet.has(String(item.id))) continue;
        const prev = map.get(item.id);
        map.set(item.id, prev ? { ...prev, ...item } : item);
      }
    }
    return Array.from(map.values());
  };

  // Merge tables by id (respecting deleted tombstones) so tables added on another device are never lost
  const deletedTablesSet = new Set<string>(mergedDeletedIds.tables);
  const tableMap = new Map<string, LooseTable>();
  if (Array.isArray(serverState.tables)) {
    for (const t of serverState.tables as LooseTable[]) {
      if (t?.id && !deletedTablesSet.has(String(t.id))) tableMap.set(t.id, t);
    }
  }
  for (const t of mergedTables) {
    if (!t?.id || deletedTablesSet.has(String(t.id))) continue;
    const prev = tableMap.get(t.id);
    tableMap.set(t.id, prev ? { ...prev, ...t } : t);
  }
  const finalTables = Array.from(tableMap.values()).map((t) =>
    t?.id && newServerOccupiedTableIds.has(String(t.id))
      ? { ...t, status: "occupied" }
      : t
  );

  const mergedOutlets = mergeById(serverState.outlets, clientState.outlets) as unknown as Outlet[];
  const mergedSessions = mergeTableSessions(serverState.tableSessions, clientState.tableSessions);
  const mergedBills = mergeTableBills(
    serverState.tableBills,
    clientState.tableBills,
    mergedOrders,
    mergedOutlets
  );

  // Also ensure any table with an open, unpaid active session remains 'occupied'
  const activeSessionTableIds = new Set(
    mergedSessions.filter((s) => isSessionActive(s.status)).map((s) => s.table_id)
  );
  const tablesWithActiveSessions = finalTables.map((t) =>
    t?.id && activeSessionTableIds.has(String(t.id))
      ? { ...t, status: "occupied" }
      : t
  );

  return {
    ...clientState,
    deletedIds: mergedDeletedIds,
    outlets: mergedOutlets,
    categories: mergeById(serverState.categories, clientState.categories, "categories"),
    addons: mergeById(serverState.addons, clientState.addons, "addons"),
    menuItems: mergeById(serverState.menuItems, clientState.menuItems, "menuItems"),
    ingredients: mergeById(serverState.ingredients, clientState.ingredients, "ingredients"),
    recipes: mergeById(serverState.recipes, clientState.recipes, "recipes"),
    suppliers: mergeById(serverState.suppliers, clientState.suppliers, "suppliers"),
    purchaseOrders: mergeById(serverState.purchaseOrders, clientState.purchaseOrders, "purchaseOrders"),
    coupons: mergeById(serverState.coupons, clientState.coupons, "coupons"),
    staff: mergeById(serverState.staff, clientState.staff, "staff"),
    notificationRecipients: mergeById(
      serverState.notificationRecipients,
      clientState.notificationRecipients,
      "notificationRecipients"
    ),
    orders: mergedOrders,
    kots: mergedKots,
    tableSessions: mergedSessions,
    tableBills: mergedBills,
    inventoryTransactions: mergeById(
      serverState.inventoryTransactions,
      clientState.inventoryTransactions
    ) as unknown as InventoryTransaction[],
    ledger: mergedLedger,
    notifications: mergedNotifs,
    tables: tablesWithActiveSessions,
    customers: mergeById(serverState.customers, clientState.customers),
    reviews: mergeById(serverState.reviews, clientState.reviews),
    growthConfig: clientState.growthConfig || serverState.growthConfig,
    qrFunnelEvents: mergeById(serverState.qrFunnelEvents, clientState.qrFunnelEvents).slice(-1500),
  };
}

/**
 * Idempotently appends an incoming live order + associates/creates ONE active
 * persistent TableSession + consolidated TableBill + incremental KOT + ₹1 ledger entry.
 */
export function appendLiveOrderToState(
  currentState: TenantStateBlob,
  order: LooseOrder,
  kot?: LooseKot | null,
  expectedBillId?: string | null
): {
  nextState: TenantStateBlob;
  kotNumber: string;
  order: LooseOrder;
  session: TableSession | null;
  bill: TableBill | null;
  duplicate?: boolean;
  error?: string;
} {
  const prevOrders = Array.isArray(currentState.orders)
    ? (currentState.orders as LooseOrder[])
    : [];
  const prevKots = Array.isArray(currentState.kots)
    ? (currentState.kots as LooseKot[])
    : [];
  const prevTables = Array.isArray(currentState.tables)
    ? (currentState.tables as LooseTable[])
    : [];
  const prevNotifs = Array.isArray(currentState.notifications)
    ? (currentState.notifications as LooseNotification[])
    : [];
  const prevLedger = Array.isArray(currentState.ledger)
    ? (currentState.ledger as LooseLedgerEntry[])
    : [];
  const prevSessions = Array.isArray(currentState.tableSessions)
    ? (currentState.tableSessions as TableSession[])
    : [];
  const prevBills = Array.isArray(currentState.tableBills)
    ? (currentState.tableBills as TableBill[])
    : [];
  const prevOutlets = Array.isArray(currentState.outlets)
    ? (currentState.outlets as Outlet[])
    : [];

  // 1. Idempotent duplicate retry check (by order.id or order.idempotency_key)
  const dupOrder = prevOrders.find(
    (o) =>
      (order.id && o?.id === order.id) ||
      (order.idempotency_key && o?.idempotency_key === order.idempotency_key)
  );
  if (dupOrder) {
    const existingKot = prevKots.find((k) => k?.order_id === dupOrder.id);
    const existingSession =
      prevSessions.find((s) => s.id === dupOrder.table_session_id) || null;
    const existingBill =
      prevBills.find((b) => b.id === dupOrder.bill_id) || null;
    return {
      nextState: currentState,
      kotNumber: String(existingKot?.kot_number || "KOT"),
      order: dupOrder,
      session: existingSession,
      bill: existingBill,
      duplicate: true,
    };
  }

  // 2. Reject appending to a closed or cancelled bill if expectedBillId was specified
  if (expectedBillId) {
    const targetBill = prevBills.find((b) => b.id === expectedBillId);
    if (targetBill && (targetBill.status === "closed" || targetBill.status === "cancelled")) {
      return {
        nextState: currentState,
        kotNumber: "",
        order,
        session: null,
        bill: targetBill,
        error: `BILL_CLOSED: Table bill ${targetBill.bill_number} is already ${targetBill.status}. Start a new table session.`,
      };
    }
  }

  const stateOrgId = String((currentState.org as { id?: string } | undefined)?.id || "");
  const stateOutletId = currentState.activeOutletId
    ? String(currentState.activeOutletId)
    : undefined;
  const matchedTable = order.table_id
    ? (prevTables.find((t) => t?.id === order.table_id) as
        | { id?: string; outlet_id?: string; table_number?: string; qr_token?: string }
        | undefined)
    : undefined;

  const resolvedOutletId =
    matchedTable?.outlet_id || order.outlet_id || stateOutletId || prevOutlets[0]?.id || "";
  const resolvedOutlet =
    prevOutlets.find((ol) => ol.id === resolvedOutletId) || prevOutlets[0] || null;
  const now = order.created_at || new Date().toISOString();

  // 3. Allocate sequential order number
  const prefix = String(order.source || "").toLowerCase() === "qr" ? "QR" : "ORD";
  const usedNums = new Set(prevOrders.map((o) => String(o?.order_number || "").toUpperCase()));
  let resolvedOrderNumber = String(order.order_number || "");
  if (!resolvedOrderNumber || resolvedOrderNumber === "AUTO" || usedNums.has(resolvedOrderNumber.toUpperCase())) {
    let maxSeq = 0;
    for (const o of prevOrders) {
      const m = String(o?.order_number || "").match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n < 100000 && n > maxSeq) maxSeq = n;
      }
    }
    resolvedOrderNumber = `${prefix}-${String(maxSeq + 1).padStart(4, "0")}`;
  }

  // 4. Resolve or atomically create TableSession + consolidated TableBill
  let activeSession: TableSession | null = null;
  let activeBill: TableBill | null = null;
  let nextSessions = prevSessions;
  let nextBills = prevBills;

  const isDineInTable = Boolean(order.table_id && order.order_type !== "takeaway" && !order.is_held);
  if (isDineInTable && order.table_id) {
    activeSession =
      prevSessions.find((s) => s.table_id === order.table_id && isSessionActive(s.status)) || null;

    if (activeSession) {
      activeBill = prevBills.find((b) => b.id === activeSession!.bill_id) || null;
      if (activeBill && (activeBill.status === "closed" || activeBill.status === "cancelled")) {
        activeSession = null;
        activeBill = null;
      }
    }

    if (!activeSession || !activeBill) {
      // Create ONE persistent dining session + consolidated bill for this occupancy
      const sesSeq = prevSessions.length + 1;
      const billSeq = prevBills.length + 1;
      const sesId = `ses-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const billId = `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const tblNum = String(order.table_number || matchedTable?.table_number || "1");
      const billNum = `BILL-${String(billSeq).padStart(4, "0")}`;

      activeSession = {
        id: sesId,
        organization_id: stateOrgId || String(order.organization_id || ""),
        outlet_id: resolvedOutletId,
        table_id: String(order.table_id),
        table_number: tblNum,
        qr_token: String(matchedTable?.qr_token || ""),
        session_number: `SES-${String(sesSeq).padStart(4, "0")}`,
        bill_id: billId,
        bill_number: billNum,
        status: "open",
        guest_count: 1,
        opened_at: now,
        closed_at: null,
        updated_at: now,
      };
      activeBill = {
        id: billId,
        organization_id: stateOrgId || String(order.organization_id || ""),
        outlet_id: resolvedOutletId,
        table_id: String(order.table_id),
        table_number: tblNum,
        session_id: sesId,
        bill_number: billNum,
        order_ids: [],
        submission_count: 0,
        status: "open",
        subtotal: 0,
        discount_amount: 0,
        service_charge: 0,
        tip_amount: 0,
        cgst_amount: 0,
        sgst_amount: 0,
        igst_amount: 0,
        total_amount: 0,
        paid_amount: 0,
        remaining_balance: 0,
        payments: [],
        adjustments: [],
        created_at: now,
        updated_at: now,
      };
      nextSessions = [activeSession, ...prevSessions];
      nextBills = [activeBill, ...prevBills];
    }
  } else if (!order.is_held) {
    // Takeaway / Delivery / Walk-in POS still gets a 1:1 Bill record for unified billing & split payments
    const billSeq = prevBills.length + 1;
    const billId = `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    activeBill = {
      id: billId,
      organization_id: stateOrgId || String(order.organization_id || ""),
      outlet_id: resolvedOutletId,
      table_id: null,
      table_number: null,
      session_id: null,
      bill_number: `BILL-${String(billSeq).padStart(4, "0")}`,
      order_ids: [],
      submission_count: 0,
      status: "open",
      subtotal: 0,
      discount_amount: 0,
      service_charge: 0,
      tip_amount: 0,
      cgst_amount: 0,
      sgst_amount: 0,
      igst_amount: 0,
      total_amount: 0,
      paid_amount: 0,
      remaining_balance: 0,
      payments: [],
      adjustments: [],
      created_at: now,
      updated_at: now,
    };
    nextBills = [activeBill, ...prevBills];
  }

  const prevBillOrders = activeBill
    ? prevOrders.filter((o) => o?.bill_id === activeBill!.id)
    : [];
  const submissionNum = prevBillOrders.length + 1;

  const enrichedOrder: LooseOrder = {
    ...order,
    order_number: resolvedOrderNumber,
    organization_id: stateOrgId || order.organization_id || "",
    outlet_id: resolvedOutletId,
    table_number: order.table_number ?? matchedTable?.table_number ?? null,
    table_session_id: activeSession?.id || null,
    bill_id: activeBill?.id || null,
    bill_number: activeBill?.bill_number || null,
    submission_number: submissionNum,
    invoice_number: buildInvoiceNumber({ ...order, order_number: resolvedOrderNumber }),
  };

  const nextOrders = [enrichedOrder, ...prevOrders];

  // Recompute consolidated bill in integer paise across all submissions in this bill
  if (activeBill) {
    const linkedOrders = nextOrders.filter(
      (o) => o?.bill_id === activeBill!.id
    ) as Order[];
    activeBill = recalculateConsolidatedBill({
      bill: activeBill,
      linkedOrders,
      outlet: resolvedOutlet,
    });
    if (enrichedOrder.payment_status === "paid" && activeBill.remaining_balance > 0) {
      const paidRes = applyPaymentToBill({
        bill: activeBill,
        amount: enrichedOrder.total_amount || activeBill.remaining_balance,
        method: (enrichedOrder.payment_method as PaymentMethod) || "cash",
        payerLabel: "Immediate Payment",
        idempotencyKey: `pay_${enrichedOrder.id}`,
      });
      if (paidRes.ok) activeBill = paidRes.bill;
    }
    nextBills = nextBills.map((b) => (b.id === activeBill!.id ? activeBill! : b));
    if (activeSession) {
      activeSession = {
        ...activeSession,
        status: deriveBillStatus({
          totalAmount: activeBill.total_amount,
          paidAmount: activeBill.paid_amount,
          currentStatus: activeBill.status,
          closedAt: activeBill.closed_at,
        }),
        updated_at: now,
      };
      nextSessions = nextSessions.map((s) =>
        s.id === activeSession!.id ? activeSession! : s
      );
    }
  }

  // Sequential incremental KOT containing ONLY newly submitted items
  let maxKotSeq = 0;
  for (const k of prevKots) {
    const m = String(k?.kot_number || "").match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n < 100000 && n > maxKotSeq) maxKotSeq = n;
    }
  }
  const nextKotNumber = `KOT-${String(maxKotSeq + 1).padStart(3, "0")}`;
  const kotTicket: LooseKot = kot
    ? {
        ...kot,
        organization_id: enrichedOrder.organization_id || kot.organization_id || "",
        outlet_id: enrichedOrder.outlet_id || kot.outlet_id || "",
        order_number: enrichedOrder.order_number || kot.order_number || "ORD",
        bill_id: activeBill?.id || null,
        table_session_id: activeSession?.id || null,
        submission_number: submissionNum,
        kot_number:
          kot.kot_number && !prevKots.some((k) => k?.kot_number === kot.kot_number)
            ? kot.kot_number
            : nextKotNumber,
      }
    : {
        id: `kot-${enrichedOrder.id}`,
        organization_id: enrichedOrder.organization_id || "",
        outlet_id: enrichedOrder.outlet_id || "",
        order_id: enrichedOrder.id,
        order_number: enrichedOrder.order_number || "ORD",
        bill_id: activeBill?.id || null,
        table_session_id: activeSession?.id || null,
        submission_number: submissionNum,
        table_number: enrichedOrder.table_number || null,
        kot_number: nextKotNumber,
        station: "Main Kitchen",
        items: Array.isArray(enrichedOrder.items)
          ? (
              enrichedOrder.items as {
                name: string;
                quantity: number;
                variant_name?: string;
                special_instructions?: string;
              }[]
            ).map((i) => ({
              name: i.name,
              quantity: i.quantity,
              variant_name: i.variant_name,
              special_instructions: i.special_instructions,
            }))
          : [],
        status: "new",
        print_count: 0,
        created_at: now,
      };

  const nextKots = [kotTicket, ...prevKots];
  const nextLedger = ensureLedgerIntegrity(nextOrders, prevLedger);
  const nextTables = enrichedOrder.table_id
    ? prevTables.map((t) =>
        t?.id === enrichedOrder.table_id ? { ...t, status: "occupied" } : t
      )
    : prevTables;

  const billLabel = activeBill ? ` • ${activeBill.bill_number}` : "";
  const subLabel = submissionNum > 1 ? ` (Round #${submissionNum})` : "";
  const notif: LooseNotification = {
    id: `notif-live-${enrichedOrder.id}`,
    title: `New ${String(enrichedOrder.source || "QR").toUpperCase()} Order${subLabel}`,
    message: `${enrichedOrder.order_number}${billLabel} (${
      enrichedOrder.table_number
        ? `Table ${enrichedOrder.table_number}`
        : enrichedOrder.order_type || "Dine-In"
    }) — ₹${enrichedOrder.total_amount ?? 0}`,
    target_role: "all",
    type: "info",
    created_at: now,
    is_read: false,
  };
  const nextNotifs = [notif, ...prevNotifs].slice(0, 200);

  return {
    nextState: {
      ...currentState,
      orders: nextOrders,
      kots: nextKots,
      tables: nextTables,
      tableSessions: nextSessions,
      tableBills: nextBills,
      notifications: nextNotifs,
      ledger: nextLedger,
    },
    kotNumber: String(kotTicket.kot_number || "KOT"),
    order: enrichedOrder,
    session: activeSession,
    bill: activeBill,
  };
}

/**
 * Atomic server-side table session & bill lifecycle mutations:
 * - record_payment: partial, split, or full payment (strict paise balance check)
 * - close_session: closes occupancy & clears table (guards against unpaid bill unless forceClose)
 * - transfer_table: transfers open session/bill + active orders to another available table
 * - apply_adjustment: adds bill discount / service charge / tip and recomputes bill
 */
export function mutateTableSessionAction(
  currentState: TenantStateBlob,
  action: {
    type: "record_payment" | "close_session" | "transfer_table" | "apply_adjustment";
    bill_id?: string;
    session_id?: string;
    table_id?: string;
    to_table_id?: string;
    amount?: number;
    method?: PaymentMethod;
    reference_no?: string;
    payer_label?: string;
    idempotency_key?: string;
    adjustment_type?: "discount" | "service_charge" | "tip" | "refund";
    reason?: string;
    force_close?: boolean;
    next_table_status?: "available" | "cleaning";
    actor?: string;
  }
): { ok: true; nextState: TenantStateBlob; session: TableSession | null; bill: TableBill | null; duplicate?: boolean } | { ok: false; error: string } {
  const prevSessions = Array.isArray(currentState.tableSessions)
    ? (currentState.tableSessions as TableSession[])
    : [];
  const prevBills = Array.isArray(currentState.tableBills)
    ? (currentState.tableBills as TableBill[])
    : [];
  const prevOrders = Array.isArray(currentState.orders)
    ? (currentState.orders as LooseOrder[])
    : [];
  const prevTables = Array.isArray(currentState.tables)
    ? (currentState.tables as LooseTable[])
    : [];
  const prevKots = Array.isArray(currentState.kots)
    ? (currentState.kots as LooseKot[])
    : [];
  const prevOutlets = Array.isArray(currentState.outlets)
    ? (currentState.outlets as Outlet[])
    : [];
  const now = new Date().toISOString();

  const targetSession =
    (action.session_id ? prevSessions.find((s) => s.id === action.session_id) : undefined) ||
    (action.table_id ? prevSessions.find((s) => s.table_id === action.table_id && isSessionActive(s.status)) : undefined) ||
    (action.bill_id ? prevSessions.find((s) => s.bill_id === action.bill_id) : undefined) ||
    null;

  const targetBill =
    (action.bill_id ? prevBills.find((b) => b.id === action.bill_id) : undefined) ||
    (targetSession ? prevBills.find((b) => b.id === targetSession.bill_id) : undefined) ||
    (action.table_id ? prevBills.find((b) => b.table_id === action.table_id && b.status !== "closed" && b.status !== "cancelled") : undefined) ||
    null;

  if (action.type === "record_payment") {
    if (!targetBill) return { ok: false, error: "Active bill not found." };
    const payRes = applyPaymentToBill({
      bill: targetBill,
      amount: Number(action.amount || 0),
      method: action.method || "cash",
      referenceNo: action.reference_no,
      payerLabel: action.payer_label,
      recordedBy: action.actor || "staff",
      idempotencyKey: action.idempotency_key || `pay_${targetBill.id}_${Date.now()}`,
    });
    if (!payRes.ok) return payRes;
    if (payRes.duplicate) {
      return { ok: true, nextState: currentState, session: targetSession, bill: payRes.bill, duplicate: true };
    }
    const nextBills = prevBills.map((b) => (b.id === payRes.bill.id ? payRes.bill : b));
    const nextSessions = targetSession
      ? prevSessions.map((s) =>
          s.id === targetSession.id
            ? { ...s, status: payRes.bill.status, updated_at: now }
            : s
        )
      : prevSessions;
    // Sync linked orders' payment_status accurately (partial vs paid!)
    const ordPayStatus =
      payRes.bill.status === "paid" || payRes.bill.status === "closed"
        ? "paid"
        : toPaise(payRes.bill.paid_amount) > 0
        ? "partial"
        : "unpaid";
    const nextOrders = prevOrders.map((o) =>
      o.bill_id === payRes.bill.id
        ? {
            ...o,
            payment_status: ordPayStatus,
            payment_method: action.method || o.payment_method,
            updated_at: now,
          }
        : o
    );
    const updatedSession = nextSessions.find((s) => s.id === targetSession?.id) || null;
    return {
      ok: true,
      nextState: {
        ...currentState,
        tableBills: nextBills,
        tableSessions: nextSessions,
        orders: nextOrders,
      },
      session: updatedSession,
      bill: payRes.bill,
    };
  }

  if (action.type === "apply_adjustment") {
    if (!targetBill) return { ok: false, error: "Bill not found." };
    if (targetBill.status === "closed" || targetBill.status === "cancelled") {
      return { ok: false, error: "Cannot modify a closed or cancelled bill." };
    }
    const amt = Number(action.amount || 0);
    if (!Number.isFinite(amt) || amt < 0) {
      return { ok: false, error: "Adjustment amount must be zero or positive." };
    }
    const adj = {
      id: `adj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      bill_id: targetBill.id,
      type: action.adjustment_type || "discount",
      amount: Number(amt.toFixed(2)),
      reason: action.reason?.trim() || "Staff adjustment",
      recorded_by: action.actor || "staff",
      recorded_at: now,
    };
    const linkedOrders = prevOrders.filter((o) => o?.bill_id === targetBill.id) as Order[];
    const outlet = prevOutlets.find((ol) => ol.id === targetBill.outlet_id) || prevOutlets[0];
    const nextBill = recalculateConsolidatedBill({
      bill: {
        ...targetBill,
        adjustments: [...(targetBill.adjustments || []), adj],
      },
      linkedOrders,
      outlet,
    });
    const nextBills = prevBills.map((b) => (b.id === nextBill.id ? nextBill : b));
    const nextSessions = targetSession
      ? prevSessions.map((s) =>
          s.id === targetSession.id ? { ...s, status: nextBill.status, updated_at: now } : s
        )
      : prevSessions;
    return {
      ok: true,
      nextState: { ...currentState, tableBills: nextBills, tableSessions: nextSessions },
      session: nextSessions.find((s) => s.id === targetSession?.id) || null,
      bill: nextBill,
    };
  }

  if (action.type === "close_session") {
    if (!targetSession && !targetBill) {
      return { ok: false, error: "No active table session found to close." };
    }
    const remP = targetBill ? toPaise(targetBill.remaining_balance) : 0;
    if (remP > 0 && !action.force_close) {
      return {
        ok: false,
        error: `Cannot close table session while ₹${fromPaise(remP)} remains unpaid. Collect payment first or choose Force Close.`,
      };
    }
    const closedBill: TableBill | null = targetBill
      ? {
          ...targetBill,
          status: remP === 0 ? "closed" : targetBill.status === "partially_paid" ? "partially_paid" : "closed",
          closed_at: now,
          updated_at: now,
        }
      : null;
    const closedSession: TableSession | null = targetSession
      ? {
          ...targetSession,
          status: "closed",
          closed_at: now,
          closed_by: action.actor || "staff",
          updated_at: now,
        }
      : null;
    const nextBills = closedBill
      ? prevBills.map((b) => (b.id === closedBill.id ? closedBill : b))
      : prevBills;
    const nextSessions = closedSession
      ? prevSessions.map((s) => (s.id === closedSession.id ? closedSession : s))
      : prevSessions;
    const targetTblId = closedSession?.table_id || closedBill?.table_id || action.table_id;
    const nextTables = targetTblId
      ? prevTables.map((t) =>
          t?.id === targetTblId
            ? { ...t, status: action.next_table_status || "available" }
            : t
        )
      : prevTables;
    const nextOrders = prevOrders.map((o) => {
      if (
        (closedBill && o.bill_id === closedBill.id) ||
        (closedSession && o.table_session_id === closedSession.id)
      ) {
        if (o.status !== "cancelled" && o.status !== "refunded") {
          return {
            ...o,
            status: "completed",
            completed_at: o.completed_at || now,
            updated_at: now,
          };
        }
      }
      return o;
    });
    return {
      ok: true,
      nextState: {
        ...currentState,
        tableBills: nextBills,
        tableSessions: nextSessions,
        tables: nextTables,
        orders: nextOrders,
      },
      session: closedSession,
      bill: closedBill,
    };
  }

  if (action.type === "transfer_table") {
    if (!targetSession) return { ok: false, error: "Active table session not found." };
    const toTable = prevTables.find((t) => t?.id === action.to_table_id) as
      | { id?: string; table_number?: string; outlet_id?: string }
      | undefined;
    if (!toTable?.id) return { ok: false, error: "Target table not found." };
    const busy = prevSessions.some(
      (s) => s.table_id === toTable.id && isSessionActive(s.status)
    );
    if (busy) return { ok: false, error: `Table ${toTable.table_number} already has an active session.` };

    const fromTableId = targetSession.table_id;
    const nextSes: TableSession = {
      ...targetSession,
      table_id: toTable.id,
      table_number: String(toTable.table_number || targetSession.table_number),
      updated_at: now,
    };
    const nextBill: TableBill | null = targetBill
      ? {
          ...targetBill,
          table_id: toTable.id,
          table_number: String(toTable.table_number || targetBill.table_number || ""),
          updated_at: now,
        }
      : null;
    const nextSessions = prevSessions.map((s) => (s.id === nextSes.id ? nextSes : s));
    const nextBills = nextBill
      ? prevBills.map((b) => (b.id === nextBill.id ? nextBill : b))
      : prevBills;
    const nextTables = prevTables.map((t) =>
      t?.id === fromTableId
        ? { ...t, status: "available" }
        : t?.id === toTable.id
        ? { ...t, status: "occupied" }
        : t
    );
    const nextOrders = prevOrders.map((o) =>
      o.table_session_id === nextSes.id
        ? { ...o, table_id: toTable.id, table_number: toTable.table_number || null, updated_at: now }
        : o
    );
    const nextKots = prevKots.map((k) =>
      k.table_session_id === nextSes.id
        ? { ...k, table_number: toTable.table_number || null }
        : k
    );
    return {
      ok: true,
      nextState: {
        ...currentState,
        tableSessions: nextSessions,
        tableBills: nextBills,
        tables: nextTables,
        orders: nextOrders,
        kots: nextKots,
      },
      session: nextSes,
      bill: nextBill,
    };
  }

  return { ok: false, error: "Unsupported table session action." };
}

export function appendCustomerToState(
  currentState: TenantStateBlob,
  customer: {
    name: string;
    phone: string;
    email?: string;
    tags?: string[];
  }
): TenantStateBlob {
  const prevCustomers = Array.isArray(currentState.customers)
    ? (currentState.customers as {
        id?: string;
        organization_id?: string;
        name?: string;
        phone?: string;
        email?: string;
        loyalty_points?: number;
        total_spent?: number;
        visit_count?: number;
        tags?: string[];
        created_at?: string;
      }[])
    : [];

  const normPhone = customer.phone.replace(/\D/g, "").slice(-10);
  const existingIdx = prevCustomers.findIndex(
    (c) => normPhone && String(c?.phone || "").replace(/\D/g, "").slice(-10) === normPhone
  );
  const stateOrgId = String(
    (currentState.org as { id?: string } | undefined)?.id || ""
  );

  let nextCustomers = prevCustomers;
  if (existingIdx >= 0) {
    const ex = prevCustomers[existingIdx];
    nextCustomers = prevCustomers.map((c, idx) =>
      idx === existingIdx
        ? {
            ...ex,
            name: customer.name || ex.name,
            email: customer.email || ex.email,
          }
        : c
    );
  } else {
    const created = {
      id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organization_id: stateOrgId,
      name: customer.name,
      phone: customer.phone,
      email: customer.email || "",
      loyalty_points: 50,
      total_spent: 0,
      visit_count: 0,
      tags: customer.tags || ["QR Registered"],
      created_at: new Date().toISOString(),
    };
    nextCustomers = [created, ...prevCustomers];
  }

  return {
    ...currentState,
    customers: nextCustomers,
  };
}

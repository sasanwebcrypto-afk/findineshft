export interface LooseOrder {
  id?: string;
  organization_id?: string;
  outlet_id?: string;
  order_number?: string;
  invoice_number?: string;
  source?: string;
  order_type?: string;
  table_id?: string | null;
  table_number?: string | null;
  status?: string;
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
  table_number?: string | null;
  kot_number?: string;
  station?: string;
  items?: unknown[];
  status?: string;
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

  return {
    ...clientState,
    deletedIds: mergedDeletedIds,
    outlets: mergeById(serverState.outlets, clientState.outlets),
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
    ledger: mergedLedger,
    notifications: mergedNotifs,
    tables: finalTables,
    customers: mergeById(serverState.customers, clientState.customers),
    reviews: mergeById(serverState.reviews, clientState.reviews),
  };
}

/**
 * Idempotently appends an incoming live order + KOT + table occupancy + notification
 * + ₹1 ledger entry onto the current tenant state without overwriting concurrent orders.
 */
export function appendLiveOrderToState(
  currentState: TenantStateBlob,
  order: LooseOrder,
  kot?: LooseKot | null
): {
  nextState: TenantStateBlob;
  kotNumber: string;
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

  const stateOrgId = (currentState.org as { id?: string } | undefined)?.id;
  const stateOutletId = currentState.activeOutletId
    ? String(currentState.activeOutletId)
    : undefined;
  const matchedTable = order.table_id
    ? (prevTables.find((t) => t?.id === order.table_id) as
        | { id?: string; outlet_id?: string; table_number?: string }
        | undefined)
    : undefined;

  // Preserve the order's actual outlet (from its scanned table) instead of overriding with owner's viewed branch!
  const resolvedOutletId =
    matchedTable?.outlet_id || order.outlet_id || stateOutletId || "";

  // Authoritative sequential order numbering (fixes QR-0001 collisions across phones)
  const existingOrderIdx = prevOrders.findIndex((o) => o?.id === order.id);
  let resolvedOrderNumber = String(order.order_number || "");
  if (existingOrderIdx < 0) {
    const prefix = String(order.source || "").toLowerCase() === "qr" ? "QR" : "ORD";
    const usedNums = new Set(prevOrders.map((o) => String(o?.order_number || "").toUpperCase()));
    const shouldAllocate =
      !resolvedOrderNumber ||
      resolvedOrderNumber === "AUTO" ||
      usedNums.has(resolvedOrderNumber.toUpperCase());
    if (shouldAllocate) {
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
  }

  const enrichedOrder: LooseOrder = {
    ...order,
    order_number: resolvedOrderNumber || order.order_number || "ORD-0001",
    organization_id: stateOrgId || order.organization_id || "",
    outlet_id: resolvedOutletId,
    table_number: order.table_number ?? matchedTable?.table_number ?? null,
    invoice_number:
      existingOrderIdx >= 0
        ? prevOrders[existingOrderIdx].invoice_number || buildInvoiceNumber(order)
        : buildInvoiceNumber({ ...order, order_number: resolvedOrderNumber }),
  };

  const nextOrders =
    existingOrderIdx >= 0
      ? prevOrders.map((o, idx) =>
          idx === existingOrderIdx ? mergeOrderPair(o, enrichedOrder) : o
        )
      : [enrichedOrder, ...prevOrders];

  // Sequential KOT numbering consistent with dashboard (`KOT-001`)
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
        created_at: enrichedOrder.created_at || new Date().toISOString(),
      };

  const kotExists = prevKots.some(
    (k) => k?.id === kotTicket.id || (enrichedOrder.id && k?.order_id === enrichedOrder.id)
  );
  const nextKots = kotExists ? prevKots : [kotTicket, ...prevKots];

  const nextLedger = ensureLedgerIntegrity(nextOrders, prevLedger);

  const nextTables = enrichedOrder.table_id
    ? prevTables.map((t) =>
        t?.id === enrichedOrder.table_id ? { ...t, status: "occupied" } : t
      )
    : prevTables;

  const notif: LooseNotification = {
    id: `notif-live-${enrichedOrder.id}`,
    title: `New ${String(enrichedOrder.source || "QR").toUpperCase()} Order`,
    message: `${enrichedOrder.order_number || "Order"} (${
      enrichedOrder.table_number
        ? `Table ${enrichedOrder.table_number}`
        : enrichedOrder.order_type || "Dine-In"
    }) — ₹${enrichedOrder.total_amount ?? 0}`,
    target_role: "all",
    type: "info",
    created_at: enrichedOrder.created_at || new Date().toISOString(),
    is_read: false,
  };
  const notifExists = prevNotifs.some((n) => n?.id === notif.id);
  const nextNotifs = notifExists ? prevNotifs : [notif, ...prevNotifs].slice(0, 200);

  return {
    nextState: {
      ...currentState,
      orders: nextOrders,
      kots: nextKots,
      tables: nextTables,
      notifications: nextNotifs,
      ledger: nextLedger,
    },
    kotNumber: String(kotTicket.kot_number || "KOT"),
  };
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

"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from "react";
import type {
  AppNotification,
  Coupon,
  Customer,
  DiningTable,
  Ingredient,
  InventoryTransaction,
  KotTicket,
  MenuCategory,
  MenuItem,
  NotificationRecipient,
  Order,
  OrderItem,
  OrderSource,
  OrderStatus,
  OrderType,
  Organization,
  Outlet,
  PaymentMethod,
  PlatformFeeEntry,
  ProductAddon,
  PurchaseOrder,
  QrFunnelEvent,
  QrGrowthConfig,
  RecipeItem,
  Review,
  StaffMember,
  Supplier,
  TableBill,
  TableSession,
  TableStatus,
} from "@/types/dineos";
import { DEFAULT_QR_GROWTH_CONFIG, mergeGrowthConfig } from "@/lib/qrGrowthEngine";
import {
  applyPaymentToBill,
  canTransitionOrderStatus,
  computeOrderTotals,
  deriveBillStatus,
  isSessionActive,
  nextKotToOrderStatus,
  recalculateConsolidatedBill,
  toPaise,
} from "@/lib/billingEngine";
import { appendLiveOrderToState, mutateTableSessionAction, type LooseKot, type LooseOrder } from "@/lib/tenantStateMerge";
import { realtimeManager } from "@/lib/realtimeClient";
import {
  SEED_ORG,
  SEED_OUTLETS,
} from "@/lib/seed-data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface CreateOrderInput {
  source: OrderSource;
  order_type: OrderType;
  organization_id?: string;
  outlet_id?: string;
  cgst_rate?: number;
  sgst_rate?: number;
  tax_inclusive?: boolean;
  table_id?: string | null;
  table_number?: string | null;
  customer_id?: string | null;
  customer_name?: string | null;
  items: Omit<OrderItem, "id" | "order_id">[];
  discount_amount?: number;
  coupon_code?: string | null;
  payment_method?: PaymentMethod;
  mark_paid?: boolean;
  special_instructions?: string;
  is_held?: boolean;
}

interface DineosState {
  org: Organization;
  outlets: Outlet[];
  activeOutletId: string;
  categories: MenuCategory[];
  addons: ProductAddon[];
  menuItems: MenuItem[];
  ingredients: Ingredient[];
  recipes: RecipeItem[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  tables: DiningTable[];
  customers: Customer[];
  coupons: Coupon[];
  staff: StaffMember[];
  orders: Order[];
  kots: KotTicket[];
  tableSessions: TableSession[];
  tableBills: TableBill[];
  inventoryTransactions: InventoryTransaction[];
  ledger: PlatformFeeEntry[];
  reviews: Review[];
  notificationRecipients: NotificationRecipient[];
  notifications: AppNotification[];
  growthConfig: QrGrowthConfig;
  qrFunnelEvents: QrFunnelEvent[];
  deletedIds?: {
    categories?: string[];
    menuItems?: string[];
    ingredients?: string[];
    staff?: string[];
    orders?: string[];
    kots?: string[];
    tables?: string[];
    notificationRecipients?: string[];
  };
  billingCycleStart?: string;
}

function mergeByIdClient<T extends { id?: string }>(
  remoteArr: T[] | undefined,
  localArr: T[] | undefined,
  deleted?: string[]
): T[] {
  const deletedSet = new Set(deleted || []);
  const map = new Map<string, T>();
  if (Array.isArray(remoteArr)) {
    for (const item of remoteArr) {
      if (item?.id && !deletedSet.has(item.id)) map.set(item.id, item);
    }
  }
  if (Array.isArray(localArr)) {
    for (const item of localArr) {
      if (!item?.id || deletedSet.has(item.id)) continue;
      const prev = map.get(item.id);
      map.set(item.id, prev ? { ...prev, ...item } : item);
    }
  }
  return Array.from(map.values());
}

function mergeClientAndRemoteState(local: DineosState, remote: DineosState): DineosState {
  const delCat = Array.from(
    new Set([...(remote.deletedIds?.categories || []), ...(local.deletedIds?.categories || [])])
  ).slice(-300);
  const delMenu = Array.from(
    new Set([...(remote.deletedIds?.menuItems || []), ...(local.deletedIds?.menuItems || [])])
  ).slice(-300);
  const delIng = Array.from(
    new Set([...(remote.deletedIds?.ingredients || []), ...(local.deletedIds?.ingredients || [])])
  ).slice(-300);
  const delStaff = Array.from(
    new Set([...(remote.deletedIds?.staff || []), ...(local.deletedIds?.staff || [])])
  ).slice(-300);
  const delOrders = Array.from(
    new Set([...(remote.deletedIds?.orders || []), ...(local.deletedIds?.orders || [])])
  ).slice(-500);
  const delNotifRec = Array.from(
    new Set([
      ...(remote.deletedIds?.notificationRecipients || []),
      ...(local.deletedIds?.notificationRecipients || []),
    ])
  ).slice(-300);
  const delTables = Array.from(
    new Set([...(remote.deletedIds?.tables || []), ...(local.deletedIds?.tables || [])])
  ).slice(-300);
  const delKots = Array.from(
    new Set([...(remote.deletedIds?.kots || []), ...(local.deletedIds?.kots || [])])
  ).slice(-500);
  const activeOrgId = remote.org?.id || local.org?.id;

  const nextOrders = mergeByIdClient(remote.orders, local.orders, delOrders).filter(
    (o) => !activeOrgId || !o.organization_id || o.organization_id === activeOrgId
  );
  const nextKots = mergeByIdClient(remote.kots, local.kots, delKots).filter(
    (k) => !delOrders.includes(k.order_id)
  );
  const nextSessions = mergeByIdClient(remote.tableSessions, local.tableSessions);
  const nextBillsRaw = mergeByIdClient(remote.tableBills, local.tableBills);
  const nextOutletsList = mergeByIdClient(remote.outlets, local.outlets);
  const nextBills = nextBillsRaw.map((b) => {
    const linked = nextOrders.filter(
      (o) => o.bill_id === b.id || (b.order_ids || []).includes(o.id)
    );
    if (linked.length === 0) return b;
    const outlet = nextOutletsList.find((ol) => ol.id === b.outlet_id) || nextOutletsList[0];
    return recalculateConsolidatedBill({ bill: b, linkedOrders: linked, outlet });
  });

  const keepActiveOutlet = nextOutletsList.some((o) => o.id === local.activeOutletId)
    ? local.activeOutletId
    : nextOutletsList.some((o) => o.id === remote.activeOutletId)
    ? remote.activeOutletId
    : nextOutletsList[0]?.id || local.activeOutletId;

  return {
    ...remote,
    org: remote.org?.id ? remote.org : local.org,
    outlets: nextOutletsList.length > 0 ? nextOutletsList : local.outlets,
    activeOutletId: keepActiveOutlet,
    categories: mergeByIdClient(remote.categories, local.categories, delCat),
    addons: mergeByIdClient(remote.addons, local.addons),
    menuItems: mergeByIdClient(remote.menuItems, local.menuItems, delMenu),
    ingredients: mergeByIdClient(remote.ingredients, local.ingredients, delIng),
    recipes: mergeByIdClient(remote.recipes, local.recipes),
    suppliers: mergeByIdClient(remote.suppliers, local.suppliers),
    purchaseOrders: mergeByIdClient(remote.purchaseOrders, local.purchaseOrders),
    coupons: mergeByIdClient(remote.coupons, local.coupons),
    staff: mergeByIdClient(remote.staff, local.staff, delStaff),
    tables: mergeByIdClient(remote.tables, local.tables, delTables),
    customers: mergeByIdClient(remote.customers, local.customers),
    reviews: mergeByIdClient(remote.reviews, local.reviews),
    notificationRecipients: mergeByIdClient(
      remote.notificationRecipients,
      local.notificationRecipients,
      delNotifRec
    ),
    orders: nextOrders,
    kots: nextKots,
    tableSessions: nextSessions,
    tableBills: nextBills,
    inventoryTransactions: mergeByIdClient(
      remote.inventoryTransactions,
      local.inventoryTransactions
    ),
    growthConfig: mergeGrowthConfig(
      (local.growthConfig || remote.growthConfig) as Partial<QrGrowthConfig>
    ),
    qrFunnelEvents: mergeByIdClient(remote.qrFunnelEvents, local.qrFunnelEvents).slice(-1500),
    deletedIds: {
      categories: delCat,
      menuItems: delMenu,
      ingredients: delIng,
      staff: delStaff,
      orders: delOrders,
      kots: delKots,
      tables: delTables,
      notificationRecipients: delNotifRec,
    },
  };
}

interface DineosContextValue extends DineosState {
  hydrated: boolean;
  activeOutlet: Outlet;
  outstandingPlatformFee: number;
  daysSinceBillingCycle: number;
  isBillingOverdue: boolean;
  supabaseConnected: boolean;
  syncNow: () => void;
  // Branch-scoped slices (keep org-wide ledger for ₹1 billing integrity)
  branchCategories: MenuCategory[];
  branchMenuItems: MenuItem[];
  branchIngredients: Ingredient[];
  branchTables: DiningTable[];
  branchOrders: Order[];
  branchKots: KotTicket[];
  branchTableSessions: TableSession[];
  branchTableBills: TableBill[];
  branchInventoryTransactions: InventoryTransaction[];
  branchLedger: PlatformFeeEntry[];
  setActiveOutletId: (id: string) => void;
  updateOrg: (patch: Partial<Organization>) => void;
  updateOutlet: (id: string, patch: Partial<Outlet>) => void;
  addOutlet: (outlet: Omit<Outlet, "id" | "organization_id">) => Outlet;
  // Menu
  addCategory: (name: string, description?: string) => MenuCategory;
  updateCategory: (id: string, patch: Partial<MenuCategory>) => void;
  deleteCategory: (id: string) => void;
  addMenuItem: (item: Omit<MenuItem, "id" | "organization_id">) => MenuItem;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  addAddon: (name: string, price: number) => void;
  // Inventory & Recipes
  addIngredient: (ing: Omit<Ingredient, "id" | "organization_id" | "updated_at">) => Ingredient;
  updateIngredient: (id: string, patch: Partial<Ingredient>) => void;
  deleteIngredient: (id: string) => void;
  adjustIngredientStock: (id: string, delta: number) => void;
  linkRecipe: (menu_item_id: string, ingredient_id: string, quantity_required: number) => void;
  unlinkRecipe: (menu_item_id: string, ingredient_id: string) => void;
  addSupplier: (sup: Omit<Supplier, "id" | "organization_id">) => void;
  createPurchaseOrder: (po: Omit<PurchaseOrder, "id" | "organization_id" | "po_number" | "created_at">) => void;
  receivePurchaseOrder: (id: string) => void;
  // Tables
  addTable: (table_number: string, floor_name: string, capacity: number) => void;
  updateTableStatus: (id: string, status: TableStatus) => void;
  updateTableMeta: (id: string, patch: Partial<DiningTable>) => void;
  updateGrowthConfig: (patch: Partial<QrGrowthConfig>) => void;
  // Orders, KDS & Billing
  createOrder: (input: CreateOrderInput) => Order;
  updateOrder: (orderId: string, patch: Partial<Order>) => void;
  deleteOrder: (orderId: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  markOrderPaid: (orderId: string, method: PaymentMethod) => void;
  resumeHeldOrder: (orderId: string) => void;
  updateKotStatus: (kotId: string, status: "new" | "preparing" | "ready") => void;
  markAllKotsReady: () => void;
  incrementKotPrint: (kotId: string) => void;
  recordBillPayment: (
    billId: string,
    opts: {
      amount: number;
      method: PaymentMethod;
      referenceNo?: string;
      payerLabel?: string;
      idempotencyKey?: string;
    }
  ) => Promise<{ ok: boolean; error?: string; bill?: TableBill | null }>;
  closeTableSession: (opts: {
    sessionId?: string;
    billId?: string;
    tableId?: string;
    forceClose?: boolean;
    nextTableStatus?: "available" | "cleaning";
  }) => Promise<{ ok: boolean; error?: string }>;
  transferTableSession: (sessionId: string, toTableId: string) => Promise<{ ok: boolean; error?: string }>;
  applyBillAdjustment: (
    billId: string,
    opts: { type: "discount" | "service_charge" | "tip" | "refund"; amount: number; reason: string }
  ) => Promise<{ ok: boolean; error?: string; bill?: TableBill | null }>;
  settlePlatformFees: () => void;
  // CRM, Coupons, Staff, Reviews
  addCustomer: (c: Omit<Customer, "id" | "organization_id" | "loyalty_points" | "total_spent" | "visit_count" | "created_at">) => Customer;
  addCoupon: (c: Omit<Coupon, "id" | "organization_id" | "used_count">) => void;
  toggleCoupon: (id: string) => void;
  addStaff: (s: Omit<StaffMember, "id" | "organization_id" | "created_at">) => void;
  updateStaff: (id: string, patch: Partial<StaffMember>) => void;
  removeStaff: (id: string) => void;
  replyReview: (id: string, reply: string) => void;
  addNotificationRecipient: (r: Omit<NotificationRecipient, "id" | "created_at">) => void;
  removeNotificationRecipient: (id: string) => void;
  pushNotification: (n: Omit<AppNotification, "id" | "created_at" | "is_read">) => void;
  sendDailyOwnerReport: () => void;
  markNotificationsRead: () => void;
  registerOrganization: (name: string, email: string) => Organization;
  switchWorkspace: (info: {
    org_id?: string;
    tenant_code: string;
    name?: string;
    email?: string;
    phone?: string;
    city?: string;
    logo_url?: string | null;
    isNew?: boolean;
  }) => Promise<void>;
  resetDemoData: () => void;
}

function dispatchSmsApi(
  to: string,
  message: string,
  role: string,
  email?: string,
  restaurantName?: string
) {
  if (typeof window === "undefined") return;
  fetch("/api/notifications/sms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, message, role, email, restaurantName }),
  }).catch(() => {});
}

function collectWaiterRecipients(
  s: DineosState
): { id: string; name: string; phone: string; email?: string }[] {
  const seen = new Set<string>();
  const list: { id: string; name: string; phone: string; email?: string }[] = [];

  for (const st of s.staff) {
    if (st.role === "waiter" && st.is_active && st.phone?.trim()) {
      const key = st.phone.replace(/\D/g, "").slice(-10);
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push({ id: st.id, name: st.name, phone: st.phone.trim(), email: st.email });
      }
    }
  }
  for (const r of s.notificationRecipients) {
    if (r.role === "waiter" && r.is_active && r.phone?.trim()) {
      const key = r.phone.replace(/\D/g, "").slice(-10);
      if (key && !seen.has(key)) {
        seen.add(key);
        const matchingStaff = s.staff.find(
          (st) => st.phone?.replace(/\D/g, "").slice(-10) === key
        );
        list.push({
          id: r.id,
          name: r.name,
          phone: r.phone.trim(),
          email: matchingStaff?.email,
        });
      }
    }
  }
  return list;
}

function createRecipeLowStockAlerts(
  ingredients: Ingredient[],
  recipes: RecipeItem[],
  menuItems: MenuItem[],
  recipients: NotificationRecipient[],
  now: string
): AppNotification[] {
  const owners = recipients.filter((r) => r.role === "owner" && r.is_active);
  const alerts: AppNotification[] = [];

  for (const ing of ingredients) {
    const linked = recipes.filter((r) => r.ingredient_id === ing.id);
    if (linked.length === 0) continue;

    const maxReq = Math.max(...linked.map((r) => r.quantity_required));
    if (maxReq <= 0) continue;

    const servingsLeft = Math.floor(ing.current_stock / maxReq);
    if (servingsLeft < 3) {
      const affected = linked
        .map((r) => menuItems.find((m) => m.id === r.menu_item_id)?.name)
        .filter(Boolean)
        .join(", ");
      const msg =
        ing.current_stock <= 0
          ? `UNAVAILABLE: ${ing.name} is out of stock (0 ${ing.unit}). Dishes affected: ${affected || "Menu items"}.`
          : `LOW STOCK (<3 SERVINGS): ${ing.name} has ${servingsLeft} serving(s) left (${ing.current_stock} ${ing.unit}). Dishes affected: ${affected || "Menu items"}.`;

      if (owners.length === 0) {
        alerts.push({
          id: `notif-inv-${ing.id}-${Date.now()}`,
          title: ing.current_stock <= 0 ? "Ingredient Unavailable" : "Low Stock (<3 Servings)",
          message: msg,
          target_role: "owner",
          type: "inventory",
          is_read: false,
          created_at: now,
        });
      } else {
        for (const owner of owners) {
          dispatchSmsApi(owner.phone, msg, "owner");
          alerts.push({
            id: `notif-inv-${ing.id}-${owner.id}-${Date.now()}`,
            title: `Owner SMS • ${ing.current_stock <= 0 ? "Unavailable" : "<3 Servings"}`,
            message: `To ${owner.name} (${owner.phone}): ${msg}`,
            target_role: "owner",
            phone: owner.phone,
            type: "inventory",
            is_read: false,
            created_at: now,
          });
        }
      }
    }
  }
  return alerts;
}

const ACTIVE_TENANT_KEY = "findine_active_tenant_code";
const stateKeyFor = (code: string) => `findine_state_${code.toUpperCase()}`;

export function createEmptyWorkspaceState(info?: {
  org_id?: string;
  tenant_code?: string;
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  logo_url?: string | null;
}): DineosState {
  const num = Math.floor(100000 + Math.random() * 900000);
  const tenantCode = (info?.tenant_code || `FN-${num}`).toUpperCase();
  const orgId = info?.org_id || `org-${tenantCode.toLowerCase()}`;
  const name = info?.name?.trim() || "My Restaurant";
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${tenantCode.toLowerCase()}`;
  const mainOutletId = `outlet-${tenantCode.toLowerCase()}-1`;

  return {
    org: {
      ...SEED_ORG,
      id: orgId,
      name,
      slug,
      tenant_code: tenantCode,
      logo_url: info?.logo_url || null,
      email: info?.email?.trim().toLowerCase() || "",
      phone: info?.phone?.trim() || "",
      onboarding_step: 1,
      onboarding_completed: true,
      created_at: new Date().toISOString(),
    },
    outlets: [
      {
        ...SEED_OUTLETS[0],
        id: mainOutletId,
        organization_id: orgId,
        name: `${name} — Main Branch`,
        city: info?.city?.trim() || "",
        phone: info?.phone?.trim() || "",
        is_active: true,
      },
    ],
    activeOutletId: mainOutletId,
    categories: [],
    addons: [],
    menuItems: [],
    ingredients: [],
    recipes: [],
    suppliers: [],
    purchaseOrders: [],
    tables: [],
    customers: [],
    coupons: [],
    staff: [],
    orders: [],
    kots: [],
    tableSessions: [],
    tableBills: [],
    inventoryTransactions: [],
    ledger: [],
    reviews: [],
    notificationRecipients: [],
    notifications: [],
    growthConfig: mergeGrowthConfig(null),
    qrFunnelEvents: [],
    billingCycleStart: new Date().toISOString(),
  };
}

function getInitialState(): DineosState {
  return {
    org: SEED_ORG,
    outlets: SEED_OUTLETS,
    activeOutletId: SEED_OUTLETS[0].id,
    categories: [],
    addons: [],
    menuItems: [],
    ingredients: [],
    recipes: [],
    suppliers: [],
    purchaseOrders: [],
    tables: [],
    customers: [],
    coupons: [],
    staff: [],
    orders: [],
    kots: [],
    tableSessions: [],
    tableBills: [],
    inventoryTransactions: [],
    ledger: [],
    reviews: [],
    notificationRecipients: [],
    notifications: [],
    growthConfig: mergeGrowthConfig(null),
    qrFunnelEvents: [],
  };
}

const DineosContext = createContext<DineosContextValue | null>(null);

export function DineosProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DineosState>(getInitialState);
  const stateRef = useRef<DineosState>(state);
  const lastRemoteStateRef = useRef<DineosState | null>(null);
  const remoteEtagRef = useRef<string>("");
  const dirtyVersionRef = useRef<number>(0);
  const savedVersionRef = useRef<number>(0);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let cancelled = false;
    let activeCode = "";
    let localParsed: DineosState | null = null;
    try {
      const params = new URLSearchParams(window.location.search);
      const impCode = params.get("impersonate") || "";
      const isAdminSession = localStorage.getItem("findine_admin_authenticated") === "1";
      const safeUrlCode = impCode && isAdminSession ? impCode : "";
      activeCode = (safeUrlCode || localStorage.getItem(ACTIVE_TENANT_KEY) || "")
        .trim()
        .toUpperCase();
      if (activeCode) {
        localStorage.setItem(ACTIVE_TENANT_KEY, activeCode);
        const raw = localStorage.getItem(stateKeyFor(activeCode));
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<DineosState>;
          if (parsed?.org?.id) {
            const base = createEmptyWorkspaceState({
              org_id: parsed.org.id,
              tenant_code: parsed.org.tenant_code || activeCode,
              name: parsed.org.name,
              email: parsed.org.email ?? undefined,
            });
            localParsed = { ...base, ...parsed };
          }
        }
      }
    } catch {
      // ignore storage errors
    }

    const hydrateRemote = (codeToLoad: string) => {
      if (!codeToLoad || codeToLoad === "FN-000000") return;
      fetch(`/api/tenant-state?tenant_code=${encodeURIComponent(codeToLoad)}`, {
        cache: "no-store",
      })
        .then(async (r) => {
          if (!r.ok) {
            if ((r.status === 402 || r.status === 403) && typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("findine:access_restricted", { detail: { status: r.status } })
              );
            }
            return null;
          }
          const et = r.headers.get("etag");
          if (et) remoteEtagRef.current = et;
          return r.json().catch(() => null);
        })
        .then((d) => {
          if (!cancelled && d?.found && d?.state?.org?.id) {
            const remoteState = d.state as DineosState;
            setState((prev) => {
              const merged =
                prev.org?.tenant_code === remoteState.org?.tenant_code &&
                prev.org?.tenant_code !== "FN-000000"
                  ? mergeClientAndRemoteState(prev, remoteState)
                  : remoteState;
              lastRemoteStateRef.current = merged;
              return merged;
            });
          }
        })
        .catch(() => {});
    };

    Promise.resolve().then(() => {
      if (cancelled) return;
      if (localParsed) {
        setState(localParsed);
      }
      setHydrated(true);

      if (activeCode && activeCode !== "FN-000000") {
        hydrateRemote(activeCode);
      } else if (
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/dashboard")
      ) {
        // Recover active workspace from signed session cookie when localStorage was cleared
        fetch("/api/auth/login", { cache: "no-store" })
          .then((r) => (r.ok ? r.json().catch(() => null) : null))
          .then((d) => {
            if (cancelled) return;
            const sCode = d?.session?.tenant_code?.trim().toUpperCase() || "";
            if (d?.authenticated && sCode && sCode !== "FN-000000") {
              try {
                localStorage.setItem(ACTIVE_TENANT_KEY, sCode);
              } catch {
                // ignore
              }
              hydrateRemote(sCode);
            }
          })
          .catch(() => {});
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const code = state.org?.tenant_code;
    if (!code || code === "FN-000000") return;
    const isRemoteSynced = state === lastRemoteStateRef.current;
    try {
      localStorage.setItem(ACTIVE_TENANT_KEY, code);
      localStorage.setItem(stateKeyFor(code), JSON.stringify(state));
      if (!isRemoteSynced) {
        const ch = new BroadcastChannel("dineos_realtime");
        ch.postMessage({ type: "SYNC", payload: state });
        ch.close();
      }
    } catch {
      // ignore
    }
    if (isRemoteSynced) return;
    dirtyVersionRef.current += 1;
    const myVersion = dirtyVersionRef.current;

    const flushSave = (keepalive = false) => {
      const payload = stateRef.current;
      if (!payload?.org?.tenant_code || payload.org.tenant_code === "FN-000000") return;
      fetch("/api/tenant-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenant_code: payload.org.tenant_code, state: payload }),
        keepalive,
      })
        .then((r) => {
          const et = r.headers.get("etag");
          if (et) remoteEtagRef.current = et;
          if (r.ok) {
            if (myVersion > savedVersionRef.current) {
              savedVersionRef.current = myVersion;
            }
          } else if (r.status === 401 || r.status === 402 || r.status === 403) {
            // Unauthenticated viewer or billing/admin restricted workspaces stop saving & trigger gate
            savedVersionRef.current = Math.max(savedVersionRef.current, myVersion);
            if ((r.status === 402 || r.status === 403) && typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("findine:access_restricted", { detail: { status: r.status } })
              );
            }
          } else if (!keepalive && dirtyVersionRef.current >= myVersion) {
            setTimeout(() => flushSave(false), 2000);
          }
        })
        .catch(() => {
          if (!keepalive && dirtyVersionRef.current >= myVersion) {
            setTimeout(() => flushSave(false), 2500);
          }
        });
    };

    const timer = setTimeout(() => flushSave(false), 120);
    const onUnload = () => {
      if (dirtyVersionRef.current > savedVersionRef.current) {
        flushSave(true);
      }
    };
    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [state, hydrated]);

  // Real-time event-driven state synchronization (zero recurring polling loops)
  const syncInFlightRef = useRef(false);
  const syncDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const performStateSync = useCallback((codeToSync: string) => {
    if (!codeToSync || codeToSync === "FN-000000") return;
    if (syncInFlightRef.current) return;
    if (dirtyVersionRef.current > savedVersionRef.current) return;

    syncInFlightRef.current = true;
    fetch(`/api/tenant-state?tenant_code=${encodeURIComponent(codeToSync)}`, {
      cache: "no-store",
      headers: remoteEtagRef.current
        ? { "If-None-Match": remoteEtagRef.current }
        : undefined,
    })
      .then(async (r) => {
        if (r.status === 304) return null;
        const et = r.headers.get("etag");
        if (et) remoteEtagRef.current = et;
        if (!r.ok) {
          if ((r.status === 402 || r.status === 403) && typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("findine:access_restricted", { detail: { status: r.status } })
            );
          }
          return null;
        }
        return r.json().catch(() => null);
      })
      .then((d) => {
        if (!d?.found || !d?.state?.org?.id) return;
        if (dirtyVersionRef.current > savedVersionRef.current) return;
        const remote = d.state as DineosState;
        setState((prev) => {
          if (prev.org?.tenant_code !== remote.org?.tenant_code) return prev;
          const syncedState = mergeClientAndRemoteState(prev, remote);
          lastRemoteStateRef.current = syncedState;
          return syncedState;
        });
      })
      .catch(() => {})
      .finally(() => {
        syncInFlightRef.current = false;
      });
  }, []);

  const syncNow = useCallback(() => {
    const code = stateRef.current.org?.tenant_code;
    if (code) performStateSync(code);
  }, [performStateSync]);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const code = state.org?.tenant_code;
    if (!code || code === "FN-000000") return;
    const p = window.location.pathname;
    if (!p.startsWith("/dashboard") && !p.startsWith("/mobile")) return;

    const scheduleSync = () => {
      if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
      syncDebounceRef.current = setTimeout(() => {
        syncDebounceRef.current = null;
        performStateSync(code);
      }, 60);
    };

    const unsubscribe = realtimeManager.subscribe({
      authScope: "restaurant",
      tenantCode: code,
      outletId: state.activeOutletId,
      onEvent: (ev) => {
        if (ev.event_type === "order_created") {
          window.dispatchEvent(
            new CustomEvent("findine:realtime_new_order", { detail: ev })
          );
        }
        if (
          ev.event_type === "billing_updated" ||
          ev.event_type === "invoice_generated" ||
          ev.event_type === "access_status_changed" ||
          ev.event_type === "account_blocked" ||
          ev.event_type === "account_unblocked" ||
          ev.event_type === "temp_access_updated" ||
          ev.event_type === "payment_confirmed" ||
          ev.event_type === "payment_failed"
        ) {
          window.dispatchEvent(
            new CustomEvent("findine:billing_realtime", { detail: ev })
          );
        }
        scheduleSync();
      },
      onReconcile: () => {
        scheduleSync();
      },
      onRestricted: () => {
        window.dispatchEvent(
          new CustomEvent("findine:access_restricted", { detail: { status: 403 } })
        );
      },
    });

    return () => {
      unsubscribe();
      if (syncDebounceRef.current) {
        clearTimeout(syncDebounceRef.current);
        syncDebounceRef.current = null;
      }
    };
  }, [hydrated, state.org?.tenant_code, state.activeOutletId, performStateSync]);

  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("dineos_realtime");
      ch.onmessage = (e) => {
        if (e.data?.type === "SYNC" && e.data?.payload) {
          const synced = e.data.payload as DineosState;
          const curCode = stateRef.current.org?.tenant_code;
          if (!curCode || synced.org?.tenant_code !== curCode) return;
          const localOutlet = stateRef.current.activeOutletId;
          const keepOutlet = synced.outlets?.some((o) => o.id === localOutlet)
            ? localOutlet
            : synced.activeOutletId;
          const next = { ...synced, activeOutletId: keepOutlet };
          lastRemoteStateRef.current = next;
          setState(next);
        }
      };
    } catch {
      // BroadcastChannel unsupported
    }
    return () => {
      ch?.close();
    };
  }, []);

  // Optional Supabase Realtime subscription when configured
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const channel = supabase
      .channel("dineos-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        // Real-time hook ready for live Supabase sync
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const activeOutlet =
    state.outlets.find((o) => o.id === state.activeOutletId) || state.outlets[0];

  const outstandingPlatformFee = state.ledger
    .filter((l) => l.status === "charged")
    .reduce((sum, l) => sum + l.fee_amount, 0);

  const [nowTs, setNowTs] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setNowTs(Date.now());
    });
    const timer = setInterval(() => {
      setNowTs(Date.now());
    }, 60 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const billingCycleStart = state.billingCycleStart || "";
  const daysSinceBillingCycle =
    nowTs > 0 && billingCycleStart
      ? Math.max(
          0,
          Math.floor(
            (nowTs - new Date(billingCycleStart).getTime()) / (1000 * 60 * 60 * 24)
          )
        )
      : 0;
  const isBillingOverdue = daysSinceBillingCycle >= 30 && outstandingPlatformFee > 0;

  const setActiveOutletId = useCallback((id: string) => {
    setState((s) => ({ ...s, activeOutletId: id }));
  }, []);

  const updateOrg = useCallback((patch: Partial<Organization>) => {
    setState((s) => {
      const next: DineosState = { ...s, org: { ...s.org, ...patch } };
      if (next.org?.id && next.org.tenant_code !== "FN-000000") {
        fetch("/api/menu", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            org_id: next.org.id,
            org_name: next.org.name,
            tenant_code: next.org.tenant_code,
            qr_tokens: next.tables.map((t) => t.qr_token),
            categories: next.categories,
            menuItems: next.menuItems,
            addons: next.addons,
          }),
        }).catch(() => {});
      }
      return next;
    });
  }, []);

  const updateOutlet = useCallback((id: string, patch: Partial<Outlet>) => {
    setState((s) => ({
      ...s,
      outlets: s.outlets.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  }, []);

  const addOutlet = useCallback((outlet: Omit<Outlet, "id" | "organization_id">): Outlet => {
    const created: Outlet = {
      ...outlet,
      id: `outlet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organization_id: stateRef.current.org.id,
    };
    setState((s) => ({
      ...s,
      outlets: [...s.outlets, { ...created, organization_id: s.org.id }],
    }));
    return created;
  }, []);

  const syncMenuSnapshot = useCallback((next: DineosState) => {
    if (!next.org?.id) return;
    fetch("/api/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        org_id: next.org.id,
        org_name: next.org.name,
        tenant_code: next.org.tenant_code,
        qr_tokens: next.tables.map((t) => t.qr_token),
        categories: next.categories,
        menuItems: next.menuItems,
        addons: next.addons,
      }),
    }).catch(() => {});
  }, []);

  const addCategory = useCallback((name: string, description = ""): MenuCategory => {
    const snap = stateRef.current;
    const created: MenuCategory = {
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organization_id: snap.org.id,
      outlet_id: snap.activeOutletId,
      name,
      description,
      sort_order: snap.categories.length + 1,
      is_active: true,
    };
    setState((s) => {
      const next: DineosState = {
        ...s,
        categories: [...s.categories, { ...created, organization_id: s.org.id, outlet_id: s.activeOutletId }],
      };
      syncMenuSnapshot(next);
      return next;
    });
    return created;
  }, [syncMenuSnapshot]);

  const updateCategory = useCallback((id: string, patch: Partial<MenuCategory>) => {
    setState((s) => {
      const next: DineosState = {
        ...s,
        categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      };
      syncMenuSnapshot(next);
      return next;
    });
  }, [syncMenuSnapshot]);

  const deleteCategory = useCallback((id: string) => {
    setState((s) => {
      const next: DineosState = {
        ...s,
        categories: s.categories.filter((c) => c.id !== id),
        deletedIds: {
          ...s.deletedIds,
          categories: Array.from(new Set([...(s.deletedIds?.categories || []), id])).slice(-300),
        },
      };
      syncMenuSnapshot(next);
      return next;
    });
  }, [syncMenuSnapshot]);

  const addMenuItem = useCallback((item: Omit<MenuItem, "id" | "organization_id">) => {
    const snap = stateRef.current;
    const created: MenuItem = {
      ...item,
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organization_id: snap.org.id,
      outlet_id: item.outlet_id || snap.activeOutletId,
    };
    setState((s) => {
      const next: DineosState = {
        ...s,
        menuItems: [created, ...s.menuItems],
      };
      syncMenuSnapshot(next);
      return next;
    });
    return created;
  }, [syncMenuSnapshot]);

  const updateMenuItem = useCallback((id: string, patch: Partial<MenuItem>) => {
    setState((s) => {
      const next: DineosState = {
        ...s,
        menuItems: s.menuItems.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      };
      syncMenuSnapshot(next);
      return next;
    });
  }, [syncMenuSnapshot]);

  const deleteMenuItem = useCallback((id: string) => {
    setState((s) => {
      const next: DineosState = {
        ...s,
        menuItems: s.menuItems.filter((m) => m.id !== id),
        deletedIds: {
          ...s.deletedIds,
          menuItems: Array.from(new Set([...(s.deletedIds?.menuItems || []), id])).slice(-300),
        },
      };
      syncMenuSnapshot(next);
      return next;
    });
  }, [syncMenuSnapshot]);

  const addAddon = useCallback((name: string, price: number) => {
    setState((s) => {
      const next: DineosState = {
        ...s,
        addons: [
          ...s.addons,
          { id: `addon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, organization_id: s.org.id, name, price, is_active: true },
        ],
      };
      syncMenuSnapshot(next);
      return next;
    });
  }, [syncMenuSnapshot]);

  const addIngredient = useCallback(
    (ing: Omit<Ingredient, "id" | "organization_id" | "updated_at">) => {
      const snap = stateRef.current;
      const created: Ingredient = {
        ...ing,
        id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        organization_id: snap.org.id,
        outlet_id: ing.outlet_id || snap.activeOutletId,
        updated_at: new Date().toISOString(),
      };
      setState((s) => ({
        ...s,
        ingredients: [created, ...s.ingredients],
      }));
      return created;
    },
    []
  );

  const updateIngredient = useCallback((id: string, patch: Partial<Ingredient>) => {
    setState((s) => ({
      ...s,
      ingredients: s.ingredients.map((i) =>
        i.id === id ? { ...i, ...patch, updated_at: new Date().toISOString() } : i
      ),
    }));
  }, []);

  const deleteIngredient = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      ingredients: s.ingredients.filter((i) => i.id !== id),
      recipes: s.recipes.filter((r) => r.ingredient_id !== id),
      deletedIds: {
        ...s.deletedIds,
        ingredients: Array.from(new Set([...(s.deletedIds?.ingredients || []), id])).slice(-300),
      },
    }));
  }, []);

  const adjustIngredientStock = useCallback((id: string, delta: number) => {
    setState((s) => {
      const now = new Date().toISOString();
      const targetIng = s.ingredients.find((i) => i.id === id);
      const prevStock = targetIng?.current_stock || 0;
      const newStock = Math.max(0, Number((prevStock + delta).toFixed(2)));
      const nextIngredients = s.ingredients.map((i) =>
        i.id === id
          ? {
              ...i,
              current_stock: newStock,
              updated_at: now,
            }
          : i
      );
      const changedIng = nextIngredients.filter((i) => i.id === id);
      const lowAlerts =
        delta < 0
          ? createRecipeLowStockAlerts(
              changedIng,
              s.recipes,
              s.menuItems,
              s.notificationRecipients,
              now
            )
          : [];
      const tx: InventoryTransaction | null = targetIng
        ? {
            id: `invtx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            organization_id: s.org.id,
            outlet_id: targetIng.outlet_id || s.activeOutletId || s.outlets[0]?.id,
            ingredient_id: id,
            ingredient_name: targetIng.name,
            type: delta >= 0 ? "manual_adjustment" : "wastage",
            quantity_delta: Number((newStock - prevStock).toFixed(2)),
            balance_after: newStock,
            unit: targetIng.unit || "unit",
            reason: delta >= 0 ? "Manual stock top-up" : "Manual stock adjustment / usage",
            idempotency_key: `manual_${id}_${Date.now()}`,
            created_at: now,
          }
        : null;
      return {
        ...s,
        ingredients: nextIngredients,
        inventoryTransactions: tx
          ? [tx, ...(s.inventoryTransactions || [])].slice(0, 500)
          : s.inventoryTransactions,
        notifications: [...lowAlerts, ...s.notifications],
      };
    });
  }, []);

  const linkRecipe = useCallback(
    (menu_item_id: string, ingredient_id: string, quantity_required: number) => {
      setState((s) => {
        const exists = s.recipes.find(
          (r) => r.menu_item_id === menu_item_id && r.ingredient_id === ingredient_id
        );
        if (exists) {
          return {
            ...s,
            recipes: s.recipes.map((r) =>
              r.id === exists.id ? { ...r, quantity_required } : r
            ),
          };
        }
        return {
          ...s,
          recipes: [
            ...s.recipes,
            {
              id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              menu_item_id,
              ingredient_id,
              quantity_required,
            },
          ],
        };
      });
    },
    []
  );

  const unlinkRecipe = useCallback(
    (menu_item_id: string, ingredient_id: string) => {
      setState((s) => ({
        ...s,
        recipes: s.recipes.filter(
          (r) => !(r.menu_item_id === menu_item_id && r.ingredient_id === ingredient_id)
        ),
      }));
    },
    []
  );

  const addSupplier = useCallback((sup: Omit<Supplier, "id" | "organization_id">) => {
    setState((s) => ({
      ...s,
      suppliers: [
        ...s.suppliers,
        { ...sup, id: `sup-${Date.now()}`, organization_id: s.org.id },
      ],
    }));
  }, []);

  const createPurchaseOrder = useCallback(
    (po: Omit<PurchaseOrder, "id" | "organization_id" | "po_number" | "created_at">) => {
      setState((s) => ({
        ...s,
        purchaseOrders: [
          {
            ...po,
            id: `po-${Date.now()}`,
            organization_id: s.org.id,
            po_number: `PO-2026-${String(s.purchaseOrders.length + 42).padStart(3, "0")}`,
            created_at: new Date().toISOString(),
          },
          ...s.purchaseOrders,
        ],
      }));
    },
    []
  );

  const receivePurchaseOrder = useCallback((id: string) => {
    setState((s) => {
      const po = s.purchaseOrders.find((p) => p.id === id);
      if (!po || po.status === "received") return s;
      const now = new Date().toISOString();
      const newTxs: InventoryTransaction[] = [];
      const updatedIngredients = s.ingredients.map((ing) => {
        const line = po.items.find((it) => it.ingredient_id === ing.id);
        if (!line) return ing;
        const newStock = Number((ing.current_stock + line.quantity).toFixed(2));
        newTxs.push({
          id: `invtx-po-${po.id}-${ing.id}`,
          organization_id: s.org.id,
          outlet_id: ing.outlet_id || s.activeOutletId || s.outlets[0]?.id,
          ingredient_id: ing.id,
          ingredient_name: ing.name,
          purchase_order_id: po.id,
          type: "po_receipt",
          quantity_delta: line.quantity,
          balance_after: newStock,
          unit: ing.unit || "unit",
          reference_id: po.po_number,
          reason: `Received Purchase Order ${po.po_number}`,
          idempotency_key: `po_recv_${po.id}_${ing.id}`,
          created_at: now,
        });
        return {
          ...ing,
          current_stock: newStock,
          updated_at: now,
        };
      });
      return {
        ...s,
        ingredients: updatedIngredients,
        inventoryTransactions: [...newTxs, ...(s.inventoryTransactions || [])].slice(0, 500),
        purchaseOrders: s.purchaseOrders.map((p) =>
          p.id === id ? { ...p, status: "received", received_at: now } : p
        ),
      };
    });
  }, []);

  const persistTenantStateNow = useCallback((next: DineosState) => {
    if (typeof window === "undefined") return;
    const code = next.org?.tenant_code;
    if (!code || code === "FN-000000") return;
    try {
      localStorage.setItem(ACTIVE_TENANT_KEY, code);
      localStorage.setItem(stateKeyFor(code), JSON.stringify(next));
    } catch {
      // ignore
    }
    fetch("/api/tenant-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenant_code: code, state: next }),
      keepalive: true,
    })
      .then((r) => {
        const et = r.headers.get("etag");
        if (et) remoteEtagRef.current = et;
        if (r.ok) {
          savedVersionRef.current = Math.max(savedVersionRef.current, dirtyVersionRef.current);
        }
      })
      .catch(() => {});
  }, []);

  const addTable = useCallback((table_number: string, floor_name: string, capacity: number) => {
    setState((s) => {
      const rand = Math.random().toString(36).slice(2, 6);
      const cleanTable = table_number.toLowerCase().replace(/[^a-z0-9]/g, "");
      const code = (s.org.tenant_code || "dn-104829").toLowerCase();
      const next: DineosState = {
        ...s,
        tables: [
          ...s.tables,
          {
            id: `tbl-${Date.now()}-${rand}`,
            organization_id: s.org.id,
            outlet_id: s.activeOutletId || s.outlets[0]?.id,
            table_number,
            floor_name,
            capacity,
            status: "available",
            qr_token: `${code}-${s.activeOutletId || s.outlets[0]?.id}-${cleanTable}-${rand}`,
          },
        ],
      };
      syncMenuSnapshot(next);
      persistTenantStateNow(next);
      return next;
    });
  }, [syncMenuSnapshot, persistTenantStateNow]);

  const updateTableStatus = useCallback((id: string, status: TableStatus) => {
    setState((s) => {
      // Never silently mark a table 'available' if it still has an active unpaid bill/session
      if (status === "available") {
        const openSession = (s.tableSessions || []).find(
          (ses) => ses.table_id === id && isSessionActive(ses.status)
        );
        if (openSession) {
          const bill = (s.tableBills || []).find((b) => b.id === openSession.bill_id);
          if (bill && bill.status !== "closed" && toPaise(bill.remaining_balance) > 0) {
            return s;
          }
        }
      }
      const next: DineosState = {
        ...s,
        tables: s.tables.map((t) => (t.id === id ? { ...t, status } : t)),
      };
      persistTenantStateNow(next);
      return next;
    });
  }, [persistTenantStateNow]);

  const updateTableMeta = useCallback(
    (id: string, patch: Partial<DiningTable>) => {
      setState((s) => {
        const next: DineosState = {
          ...s,
          tables: s.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        };
        persistTenantStateNow(next);
        return next;
      });
    },
    [persistTenantStateNow]
  );

  const updateGrowthConfig = useCallback(
    (patch: Partial<QrGrowthConfig>) => {
      setState((s) => {
        const merged = mergeGrowthConfig({
          ...(s.growthConfig || DEFAULT_QR_GROWTH_CONFIG),
          ...patch,
          theme: {
            ...(s.growthConfig?.theme || DEFAULT_QR_GROWTH_CONFIG.theme),
            ...(patch.theme || {}),
          },
          ab_test: {
            ...(s.growthConfig?.ab_test || DEFAULT_QR_GROWTH_CONFIG.ab_test),
            ...(patch.ab_test || {}),
          },
        });
        const next: DineosState = { ...s, growthConfig: merged };
        persistTenantStateNow(next);
        return next;
      });
    },
    [persistTenantStateNow]
  );

  const createOrder = useCallback((input: CreateOrderInput): Order => {
    const snap = stateRef.current;
    const uid = Math.random().toString(36).slice(2, 7);
    const ts = Date.now();
    const orderId = `ord-${ts}-${uid}`;
    const baseOutlet =
      snap.outlets.find((o) => o.id === (input.outlet_id || snap.activeOutletId)) ||
      snap.outlets[0];
    const effectiveTaxInclusive =
      input.tax_inclusive !== undefined ? input.tax_inclusive : baseOutlet.tax_inclusive;
    const effectiveCgstRate =
      input.cgst_rate !== undefined ? input.cgst_rate : baseOutlet.cgst_rate;
    const effectiveSgstRate =
      input.sgst_rate !== undefined ? input.sgst_rate : baseOutlet.sgst_rate;
    const effectiveOrgId = input.organization_id || snap.org.id;
    const effectiveOutletId = input.outlet_id || baseOutlet.id;

    const maxExistingNum = snap.orders.reduce((max, o) => {
      const m = String(o.order_number || "").match(/^(?:ORD|QR)-(\d+)$/i);
      if (!m) return max;
      const n = Number(m[1]);
      return Number.isFinite(n) ? Math.max(max, n) : max;
    }, 0);
    const nextSeq = maxExistingNum + 1;
    const orderNum =
      input.source === "qr"
        ? `QR-${String(nextSeq).padStart(4, "0")}`
        : `ORD-${String(nextSeq).padStart(4, "0")}`;
    const invoiceNum = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${
      orderNum.replace(/[^A-Za-z0-9]/g, "")
    }`;

    const totals = computeOrderTotals({
      items: input.items.map((it) => ({
        unit_price: it.unit_price,
        quantity: it.quantity,
      })),
      discountAmount: input.discount_amount || 0,
      taxInclusive: effectiveTaxInclusive,
      cgstRate: effectiveCgstRate,
      sgstRate: effectiveSgstRate,
    });
    const now = new Date().toISOString();

    const createdOrder: Order = {
      id: orderId,
      organization_id: effectiveOrgId,
      outlet_id: effectiveOutletId,
      order_number: orderNum,
      invoice_number: invoiceNum,
      source: input.source,
      order_type: input.order_type,
      table_id: input.table_id || null,
      table_number: input.table_number || null,
      customer_id: input.customer_id || null,
      customer_name: input.customer_name || null,
      status: input.is_held ? "new" : "preparing",
      subtotal: totals.subtotal,
      discount_amount: totals.discount_amount,
      coupon_code: input.coupon_code || null,
      cgst_amount: totals.cgst_amount,
      sgst_amount: totals.sgst_amount,
      igst_amount: 0,
      total_amount: totals.total_amount,
      payment_status: input.mark_paid ? "paid" : "unpaid",
      payment_method: input.payment_method || "cash",
      special_instructions: input.special_instructions,
      is_held: Boolean(input.is_held),
      idempotency_key: `ord_${orderId}`,
      items: input.items.map((it, idx) => ({
        ...it,
        id: `oi-${ts}-${uid}-${idx}`,
        order_id: orderId,
      })),
      created_at: now,
      updated_at: now,
    };

    const maxKotNum = snap.kots.reduce((max, k) => {
      const m = String(k.kot_number || "").match(/(\d+)$/);
      if (!m) return max;
      const n = Number(m[1]);
      return Number.isFinite(n) && n < 100000 ? Math.max(max, n) : max;
    }, 0);
    const createdKot: KotTicket | null = input.is_held
      ? null
      : {
          id: `kot-${ts}-${uid}`,
          organization_id: effectiveOrgId || snap.org.id,
          outlet_id: effectiveOutletId,
          order_id: orderId,
          order_number: orderNum,
          table_number: input.table_number || null,
          kot_number: `KOT-${String(maxKotNum + 1).padStart(3, "0")}`,
          station: "Main Kitchen",
          items: createdOrder.items.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            variant_name: i.variant_name,
            special_instructions: i.special_instructions,
          })),
          status: "new",
          print_count: 0,
          created_at: now,
        };

    setState((s) => {
      const updatedCoupons = input.coupon_code
        ? s.coupons.map((c) =>
            c.code === input.coupon_code ? { ...c, used_count: c.used_count + 1 } : c
          )
        : s.coupons;

      if (input.is_held) {
        return {
          ...s,
          orders: [createdOrder, ...s.orders],
          coupons: updatedCoupons,
          notifications: [
            {
              id: `notif-${ts}-${uid}`,
              title: "Held Order Saved",
              message: `${orderNum} (${input.table_number || input.order_type}) saved to Hold Bills — ₹${totals.total_amount}`,
              target_role: "all",
              type: "info",
              created_at: now,
              is_read: false,
            },
            ...s.notifications,
          ],
        };
      }

      const appended = appendLiveOrderToState(
        s as unknown as Record<string, unknown>,
        createdOrder as unknown as LooseOrder,
        createdKot as unknown as LooseKot
      );
      if (appended.error) return s;

      const ns = appended.nextState as unknown as DineosState;
      return {
        ...s,
        orders: ns.orders,
        kots: ns.kots,
        tables: ns.tables,
        tableSessions: ns.tableSessions,
        tableBills: ns.tableBills,
        coupons: updatedCoupons,
        ledger: ns.ledger,
        notifications: ns.notifications,
      };
    });

    // Side-effect OUTSIDE React state updater (prevents StrictMode double-POST; QR page handles its own awaited POST)
    if (
      input.source !== "qr" &&
      !input.is_held &&
      snap.org?.tenant_code &&
      snap.org.tenant_code !== "FN-000000" &&
      typeof window !== "undefined"
    ) {
      fetch("/api/orders/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant_code: snap.org.tenant_code,
          order: createdOrder,
          kot: createdKot,
        }),
      }).catch(() => {});
    }

    return createdOrder;
  }, []);

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setState((s) => {
      const target = s.orders.find((o) => o.id === orderId);
      if (!target) return s;
      if (!canTransitionOrderStatus(target.status, status)) return s;

      const now = new Date().toISOString();
      const transitioningToCompleted =
        status === "completed" && target.status !== "completed";

      // 1. Idempotent ₹1 per order platform fee ledger (waive unpaid fee if cancelled/refunded)
      let nextLedger = s.ledger;
      if (status === "cancelled" || status === "refunded") {
        nextLedger = s.ledger.filter(
          (l) => !(l.order_id === target.id && l.status === "charged")
        );
      } else if (transitioningToCompleted) {
        const idempKey = `order_fee_${target.id}`;
        const alreadyCharged = s.ledger.some((l) => l.idempotency_key === idempKey);
        if (!alreadyCharged) {
          nextLedger = [
            {
              id: `fee-${Date.now()}`,
              organization_id: s.org.id,
              outlet_id: target.outlet_id,
              order_id: target.id,
              order_number: target.order_number,
              fee_amount: 1,
              status: "charged",
              idempotency_key: idempKey,
              billed_at: now,
            },
            ...s.ledger,
          ];
        }
      }

      // 2. Idempotent inventory auto-deduction on completion & reversal on cancellation/refund
      let nextIngredients = s.ingredients;
      let nextInvTxs = [...(s.inventoryTransactions || [])];
      const existingTxKeys = new Set(nextInvTxs.map((t) => t.idempotency_key).filter(Boolean));

      if (transitioningToCompleted) {
        nextIngredients = nextIngredients.map((ing) => {
          let deduct = 0;
          for (const item of target.items) {
            const recipe = s.recipes.find(
              (r) => r.menu_item_id === item.menu_item_id && r.ingredient_id === ing.id
            );
            if (recipe) deduct += recipe.quantity_required * item.quantity;
          }
          const txKey = `inv_deduct_${target.id}_${ing.id}`;
          if (deduct > 0 && !existingTxKeys.has(txKey)) {
            const nextStock = Math.max(0, Number((ing.current_stock - deduct).toFixed(2)));
            const actualDelta = Number((nextStock - ing.current_stock).toFixed(2));
            existingTxKeys.add(txKey);
            nextInvTxs.unshift({
              id: `invtx-${target.id}-${ing.id}`,
              organization_id: s.org.id,
              outlet_id: target.outlet_id,
              ingredient_id: ing.id,
              ingredient_name: ing.name,
              order_id: target.id,
              type: "order_deduction",
              quantity_delta: actualDelta,
              balance_after: nextStock,
              unit: ing.unit || "unit",
              reference_id: target.order_number,
              reason: `Order ${target.order_number} completed`,
              idempotency_key: txKey,
              created_at: now,
            });
            return { ...ing, current_stock: nextStock, updated_at: now };
          }
          return ing;
        });
      } else if (status === "cancelled" || status === "refunded") {
        // Reverse any prior order deductions that haven't already been reversed
        const priorDeductions = nextInvTxs.filter(
          (t) =>
            t.type === "order_deduction" &&
            (t.order_id === target.id || t.reference_id === target.order_number)
        );
        if (priorDeductions.length > 0) {
          nextIngredients = nextIngredients.map((ing) => {
            const dTx = priorDeductions.find((t) => t.ingredient_id === ing.id);
            const revKey = `inv_reverse_${target.id}_${ing.id}`;
            if (!dTx || existingTxKeys.has(revKey)) return ing;
            const restoreQty = Math.abs(dTx.quantity_delta);
            const nextStock = Number((ing.current_stock + restoreQty).toFixed(2));
            existingTxKeys.add(revKey);
            nextInvTxs.unshift({
              id: `invtx-rev-${target.id}-${ing.id}`,
              organization_id: s.org.id,
              outlet_id: target.outlet_id,
              ingredient_id: ing.id,
              ingredient_name: ing.name,
              order_id: target.id,
              type: "cancellation_reversal",
              quantity_delta: restoreQty,
              balance_after: nextStock,
              unit: ing.unit || "unit",
              reference_id: target.order_number,
              reason: `Order ${target.order_number} ${status} stock reversal`,
              idempotency_key: revKey,
              created_at: now,
            });
            return { ...ing, current_stock: nextStock, updated_at: now };
          });
        }
      }
      nextInvTxs = nextInvTxs.slice(0, 500);

      // 3. Loyalty points earn on completion
      let nextCustomers = s.customers;
      if (transitioningToCompleted && target.customer_id) {
        const earned = Math.floor(target.total_amount / 20);
        nextCustomers = s.customers.map((c) =>
          c.id === target.customer_id
            ? {
                ...c,
                loyalty_points: c.loyalty_points + earned,
                total_spent: Number((c.total_spent + target.total_amount).toFixed(2)),
                visit_count: c.visit_count + 1,
              }
            : c
        );
      }

      const nextOrders = s.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status,
              completed_at: transitioningToCompleted ? now : o.completed_at,
              updated_at: now,
            }
          : o
      );

      // Recompute any consolidated TableBill attached to this order
      let nextBills = s.tableBills || [];
      let nextSessions = s.tableSessions || [];
      if (target.bill_id) {
        const targetOutlet = s.outlets.find((ol) => ol.id === target.outlet_id) || s.outlets[0];
        nextBills = nextBills.map((b) => {
          if (b.id !== target.bill_id) return b;
          const linked = nextOrders.filter((o) => o.bill_id === b.id);
          return recalculateConsolidatedBill({ bill: b, linkedOrders: linked, outlet: targetOutlet });
        });
        const updatedBill = nextBills.find((b) => b.id === target.bill_id);
        if (updatedBill) {
          nextSessions = nextSessions.map((ses) =>
            ses.id === target.table_session_id || ses.bill_id === updatedBill.id
              ? {
                  ...ses,
                  status: deriveBillStatus({
                    totalAmount: updatedBill.total_amount,
                    paidAmount: updatedBill.paid_amount,
                    currentStatus: updatedBill.status,
                    closedAt: updatedBill.closed_at,
                  }),
                  updated_at: now,
                }
              : ses
          );
        }
      }

      // 4. Only free table if completed/cancelled AND no unpaid/open session or active orders remain on it
      let nextTables = s.tables;
      if ((status === "completed" || status === "cancelled") && target.table_id) {
        const activeSess = target.table_session_id
          ? nextSessions.find((ses) => ses.id === target.table_session_id)
          : nextSessions.find((ses) => ses.table_id === target.table_id && isSessionActive(ses.status));
        const activeBill = activeSess ? nextBills.find((b) => b.id === activeSess.bill_id) : null;
        const hasOtherOpenOrders = nextOrders.some(
          (o) =>
            o.id !== orderId &&
            !o.is_held &&
            o.table_id === target.table_id &&
            o.status !== "completed" &&
            o.status !== "cancelled" &&
            o.status !== "refunded"
        );
        const billStillOpenUnpaid =
          activeBill && activeBill.status !== "closed" && toPaise(activeBill.remaining_balance) > 0;

        if (!hasOtherOpenOrders && !billStillOpenUnpaid) {
          nextTables = s.tables.map((t) =>
            t.id === target.table_id ? { ...t, status: "available" } : t
          );
          if (activeSess && toPaise(activeBill?.remaining_balance ?? 0) === 0 && activeBill?.submission_count === 0) {
            nextSessions = nextSessions.map((ses) =>
              ses.id === activeSess.id ? { ...ses, status: "closed", closed_at: now, updated_at: now } : ses
            );
            nextBills = nextBills.map((b) =>
              b.id === activeSess.bill_id ? { ...b, status: "closed", closed_at: now, updated_at: now } : b
            );
          }
        }
      }

      // 5. Role-based SMS & In-App Notifications
      const newAlerts: AppNotification[] = [];
      if (transitioningToCompleted) {
        newAlerts.push(
          ...createRecipeLowStockAlerts(
            nextIngredients,
            s.recipes,
            s.menuItems,
            s.notificationRecipients,
            now
          )
        );
      }
      if (status === "ready" && target.status !== "ready") {
        const waiters = collectWaiterRecipients(s);
        const msg = `ORDER READY: ${target.order_number} (${
          target.table_number ? `Table ${target.table_number}` : target.order_type
        }) is ready to serve!`;
        if (waiters.length === 0) {
          newAlerts.push({
            id: `notif-ready-${target.id}-${Date.now()}`,
            title: "Order Ready to Serve",
            message: msg,
            target_role: "waiter",
            type: "order_ready",
            is_read: false,
            created_at: now,
          });
        } else {
          for (const w of waiters) {
            dispatchSmsApi(w.phone, msg, "waiter", w.email, s.org.name);
            newAlerts.push({
              id: `notif-ready-${target.id}-${w.id}-${Date.now()}`,
              title: `Waiter SMS • Order Ready`,
              message: `To ${w.name} (${w.phone}): ${msg}`,
              target_role: "waiter",
              phone: w.phone,
              type: "order_ready",
              is_read: false,
              created_at: now,
            });
          }
        }
      }

      const nextKots =
        status === "completed" || status === "cancelled" || status === "refunded" || status === "served"
          ? s.kots.map((k) =>
              k.order_id === orderId ? { ...k, status: "ready" as const } : k
            )
          : s.kots;

      return {
        ...s,
        kots: nextKots,
        orders: nextOrders,
        tableBills: nextBills,
        tableSessions: nextSessions,
        ledger: nextLedger,
        ingredients: nextIngredients,
        inventoryTransactions: nextInvTxs,
        customers: nextCustomers,
        tables: nextTables,
        notifications: [...newAlerts, ...s.notifications],
      };
    });
  }, []);

  const markOrderPaid = useCallback((orderId: string, method: PaymentMethod) => {
    setState((s) => {
      const target = s.orders.find((o) => o.id === orderId);
      const now = new Date().toISOString();
      let nextBills = s.tableBills || [];
      let nextSessions = s.tableSessions || [];
      if (target?.bill_id) {
        const targetBill = nextBills.find((b) => b.id === target.bill_id);
        if (targetBill && targetBill.remaining_balance > 0) {
          const payRes = applyPaymentToBill({
            bill: targetBill,
            amount: Math.min(target.total_amount, targetBill.remaining_balance),
            method,
            payerLabel: `Order ${target.order_number}`,
            idempotencyKey: `ordpay_${orderId}`,
          });
          if (payRes.ok) {
            nextBills = nextBills.map((b) => (b.id === payRes.bill.id ? payRes.bill : b));
            nextSessions = nextSessions.map((ses) =>
              ses.bill_id === payRes.bill.id
                ? { ...ses, status: payRes.bill.status, updated_at: now }
                : ses
            );
          }
        }
      }
      return {
        ...s,
        orders: s.orders.map((o) =>
          o.id === orderId
            ? { ...o, payment_status: "paid", payment_method: method, updated_at: now }
            : o
        ),
        tableBills: nextBills,
        tableSessions: nextSessions,
      };
    });
  }, []);

  const updateOrder = useCallback((orderId: string, patch: Partial<Order>) => {
    setState((s) => {
      const now = new Date().toISOString();
      const target = s.orders.find((o) => o.id === orderId);
      if (!target) return s;

      const updated: Order = {
        ...target,
        ...patch,
        updated_at: now,
      };

      const nextOrders = s.orders.map((o) => (o.id === orderId ? updated : o));
      const nextKots = s.kots.map((k) => {
        if (k.order_id !== orderId) return k;
        return {
          ...k,
          table_number: updated.table_number ?? null,
          items: updated.items.map((it) => ({
            name: it.name,
            quantity: it.quantity,
            variant_name: it.variant_name,
            special_instructions: it.special_instructions,
          })),
        };
      });

      let nextBills = s.tableBills || [];
      let nextSessions = s.tableSessions || [];
      if (updated.bill_id) {
        const outlet = s.outlets.find((ol) => ol.id === updated.outlet_id) || s.outlets[0];
        nextBills = nextBills.map((b) => {
          if (b.id !== updated.bill_id) return b;
          const linked = nextOrders.filter((o) => o.bill_id === b.id);
          return recalculateConsolidatedBill({ bill: b, linkedOrders: linked, outlet });
        });
        const recomputed = nextBills.find((b) => b.id === updated.bill_id);
        if (recomputed) {
          nextSessions = nextSessions.map((ses) =>
            ses.bill_id === recomputed.id
              ? {
                  ...ses,
                  status: deriveBillStatus({
                    totalAmount: recomputed.total_amount,
                    paidAmount: recomputed.paid_amount,
                    currentStatus: recomputed.status,
                    closedAt: recomputed.closed_at,
                  }),
                  updated_at: now,
                }
              : ses
          );
        }
      }

      return {
        ...s,
        orders: nextOrders,
        kots: nextKots,
        tableBills: nextBills,
        tableSessions: nextSessions,
      };
    });
  }, []);

  const deleteOrder = useCallback((orderId: string) => {
    setState((s) => {
      const target = s.orders.find((o) => o.id === orderId);
      const nextOrders = s.orders.filter((o) => o.id !== orderId);
      let nextBills = s.tableBills || [];
      if (target?.bill_id) {
        const outlet = s.outlets.find((ol) => ol.id === target.outlet_id) || s.outlets[0];
        nextBills = nextBills.map((b) => {
          if (b.id !== target.bill_id) return b;
          return recalculateConsolidatedBill({
            bill: b,
            linkedOrders: nextOrders.filter((o) => o.bill_id === b.id),
            outlet,
          });
        });
      }
      const next: DineosState = {
        ...s,
        orders: nextOrders,
        kots: s.kots.filter((k) => k.order_id !== orderId),
        ledger: s.ledger.filter((l) => l.order_id !== orderId),
        tableBills: nextBills,
        deletedIds: {
          ...s.deletedIds,
          orders: Array.from(new Set([...(s.deletedIds?.orders || []), orderId])).slice(-500),
        },
      };
      persistTenantStateNow(next);
      return next;
    });
  }, [persistTenantStateNow]);

  const resumeHeldOrder = useCallback((orderId: string) => {
    const snap = stateRef.current;
    const target = snap.orders.find((o) => o.id === orderId && o.is_held);
    if (!target) return;
    const now = new Date().toISOString();
    const resumedOrder: Order = { ...target, is_held: false, status: "preparing", updated_at: now };
    const maxKotNum = snap.kots.reduce((max, k) => {
      const m = String(k.kot_number || "").match(/(\d+)$/);
      if (!m) return max;
      const n = Number(m[1]);
      return Number.isFinite(n) && n < 100000 ? Math.max(max, n) : max;
    }, 0);
    const createdKot: KotTicket = {
      id: `kot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organization_id: snap.org.id,
      outlet_id: resumedOrder.outlet_id,
      order_id: resumedOrder.id,
      order_number: resumedOrder.order_number,
      table_number: resumedOrder.table_number || null,
      kot_number: `KOT-${String(maxKotNum + 1).padStart(3, "0")}`,
      station: "Main Kitchen",
      items: resumedOrder.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        variant_name: i.variant_name,
        special_instructions: i.special_instructions,
      })),
      status: "new",
      print_count: 0,
      created_at: now,
    };

    setState((s) => {
      const withoutHeld: DineosState = { ...s, orders: s.orders.filter((o) => o.id !== orderId) };
      const appended = appendLiveOrderToState(
        withoutHeld as unknown as Record<string, unknown>,
        resumedOrder as unknown as LooseOrder,
        createdKot as unknown as LooseKot
      );
      if (appended.error) return s;
      const ns = appended.nextState as unknown as DineosState;
      return {
        ...s,
        orders: ns.orders,
        kots: ns.kots,
        tables: ns.tables,
        tableSessions: ns.tableSessions,
        tableBills: ns.tableBills,
        ledger: ns.ledger,
        notifications: ns.notifications,
      };
    });

    if (snap.org?.tenant_code && snap.org.tenant_code !== "FN-000000" && typeof window !== "undefined") {
      fetch("/api/orders/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant_code: snap.org.tenant_code,
          order: resumedOrder,
          kot: createdKot,
        }),
      }).catch(() => {});
    }
  }, []);

  const updateKotStatus = useCallback((kotId: string, status: "new" | "preparing" | "ready") => {
    const snap = stateRef.current;
    const now = new Date().toISOString();
    const kot = snap.kots.find((k) => k.id === kotId);
    const smsQueue: { phone: string; msg: string; email?: string }[] = [];
    const waiterAlerts: AppNotification[] = [];

    if (kot && status === "ready" && kot.status !== "ready") {
      const linkedOrder = snap.orders.find((o) => o.id === kot.order_id);
      const isTerminal =
        linkedOrder?.status === "completed" ||
        linkedOrder?.status === "cancelled" ||
        linkedOrder?.status === "refunded";
      if (!isTerminal) {
        const waiters = collectWaiterRecipients(snap);
        const msg = `ORDER READY: ${kot.order_number} (${
          kot.table_number ? `Table ${kot.table_number}` : "Takeaway"
        }) is ready to serve!`;
        if (waiters.length === 0) {
          waiterAlerts.push({
            id: `notif-kot-${kot.id}-${Date.now()}`,
            title: "Order Ready to Serve",
            message: msg,
            target_role: "waiter",
            type: "order_ready",
            is_read: false,
            created_at: now,
          });
        } else {
          for (const w of waiters) {
            smsQueue.push({ phone: w.phone, msg, email: w.email });
            waiterAlerts.push({
              id: `notif-kot-${kot.id}-${w.id}-${Date.now()}`,
              title: "Waiter SMS • Order Ready",
              message: `To ${w.name} (${w.phone}): ${msg}`,
              target_role: "waiter",
              phone: w.phone,
              type: "order_ready",
              is_read: false,
              created_at: now,
            });
          }
        }
      }
    }

    setState((s) => {
      const nextKots = s.kots.map((k) => (k.id === kotId ? { ...k, status } : k));
      const nextOrders = kot
        ? s.orders.map((o) => {
            if (o.id !== kot.order_id) return o;
            const nextStatus = nextKotToOrderStatus(o.status, status);
            return nextStatus !== o.status
              ? { ...o, status: nextStatus, updated_at: now }
              : o;
          })
        : s.orders;

      const next: DineosState = {
        ...s,
        kots: nextKots,
        orders: nextOrders,
        notifications: [...waiterAlerts, ...s.notifications],
      };
      persistTenantStateNow(next);
      return next;
    });

    for (const job of smsQueue) {
      dispatchSmsApi(job.phone, job.msg, "waiter", job.email, snap.org.name);
    }
  }, [persistTenantStateNow]);

  const markAllKotsReady = useCallback(() => {
    const snap = stateRef.current;
    const now = new Date().toISOString();
    const activeOutletId = snap.activeOutletId || snap.outlets[0]?.id;
    const primaryOutletId = snap.outlets[0]?.id;
    const isPrimary = !primaryOutletId || activeOutletId === primaryOutletId;

    const toReady = snap.kots.filter((k) => {
      if (k.status === "ready") return false;
      const ord = snap.orders.find((o) => o.id === k.order_id);
      if (
        ord?.status === "completed" ||
        ord?.status === "cancelled" ||
        ord?.status === "refunded"
      ) {
        return false;
      }
      return k.outlet_id ? k.outlet_id === activeOutletId : isPrimary;
    });
    if (toReady.length === 0) return;

    const readyKotIds = new Set(toReady.map((k) => k.id));
    const readyOrderIds = new Set(toReady.map((k) => k.order_id));
    const waiters = collectWaiterRecipients(snap);
    const waiterAlerts: AppNotification[] = [];
    const smsQueue: { phone: string; msg: string; email?: string }[] = [];
    for (const kot of toReady) {
      const msg = `ORDER READY: ${kot.order_number} (${
        kot.table_number ? `Table ${kot.table_number}` : "Takeaway"
      }) is ready to serve!`;
      if (waiters.length === 0) {
        waiterAlerts.push({
          id: `notif-kot-all-${kot.id}-${Date.now()}`,
          title: "Order Ready to Serve",
          message: msg,
          target_role: "waiter",
          type: "order_ready",
          is_read: false,
          created_at: now,
        });
      } else {
        for (const w of waiters) {
          smsQueue.push({ phone: w.phone, msg, email: w.email });
          waiterAlerts.push({
            id: `notif-kot-all-${kot.id}-${w.id}-${Date.now()}`,
            title: "Waiter SMS • Order Ready",
            message: `To ${w.name} (${w.phone}): ${msg}`,
            target_role: "waiter",
            phone: w.phone,
            type: "order_ready",
            is_read: false,
            created_at: now,
          });
        }
      }
    }

    setState((s) => {
      const nextKots = s.kots.map((k) =>
        readyKotIds.has(k.id) ? { ...k, status: "ready" as const } : k
      );
      const nextOrders = s.orders.map((o) =>
        readyOrderIds.has(o.id) &&
        o.status !== "completed" &&
        o.status !== "cancelled" &&
        o.status !== "refunded"
          ? { ...o, status: "ready" as OrderStatus, updated_at: now }
          : o
      );

      const next: DineosState = {
        ...s,
        kots: nextKots,
        orders: nextOrders,
        notifications: [...waiterAlerts, ...s.notifications],
      };
      persistTenantStateNow(next);
      return next;
    });

    for (const job of smsQueue) {
      dispatchSmsApi(job.phone, job.msg, "waiter", job.email, snap.org.name);
    }
  }, [persistTenantStateNow]);

  const incrementKotPrint = useCallback((kotId: string) => {
    setState((s) => {
      const now = new Date().toISOString();
      const next: DineosState = {
        ...s,
        kots: s.kots.map((k) =>
          k.id === kotId
            ? { ...k, print_count: (k.print_count || 0) + 1, last_printed_at: now }
            : k
        ),
      };
      persistTenantStateNow(next);
      return next;
    });
  }, [persistTenantStateNow]);

  const callPosSessionApi = useCallback(
    async (payload: Record<string, unknown>) => {
      const code = stateRef.current.org?.tenant_code;
      if (!code || code === "FN-000000" || typeof window === "undefined") return null;
      const res = await fetch("/api/pos/table-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenant_code: code, ...payload }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return { ok: false as const, error: data?.error || `HTTP ${res.status}` };
      }
      return data as { ok: true; session?: TableSession | null; bill?: TableBill | null; duplicate?: boolean };
    },
    []
  );

  const recordBillPayment = useCallback(
    async (
      billId: string,
      opts: {
        amount: number;
        method: PaymentMethod;
        referenceNo?: string;
        payerLabel?: string;
        idempotencyKey?: string;
      }
    ) => {
      const idempKey = opts.idempotencyKey || `pay_${billId}_${Date.now()}`;
      const localRes = mutateTableSessionAction(
        stateRef.current as unknown as Record<string, unknown>,
        {
          type: "record_payment",
          bill_id: billId,
          amount: opts.amount,
          method: opts.method,
          reference_no: opts.referenceNo,
          payer_label: opts.payerLabel,
          idempotency_key: idempKey,
        }
      );
      if (!localRes.ok) return { ok: false, error: localRes.error };

      setState((s) => {
        const res = mutateTableSessionAction(s as unknown as Record<string, unknown>, {
          type: "record_payment",
          bill_id: billId,
          amount: opts.amount,
          method: opts.method,
          reference_no: opts.referenceNo,
          payer_label: opts.payerLabel,
          idempotency_key: idempKey,
        });
        if (!res.ok) return s;
        return { ...s, ...(res.nextState as Partial<DineosState>) };
      });

      const remoteRes = await callPosSessionApi({
        type: "record_payment",
        bill_id: billId,
        amount: opts.amount,
        method: opts.method,
        reference_no: opts.referenceNo,
        payer_label: opts.payerLabel,
        idempotency_key: idempKey,
      });
      if (remoteRes && !remoteRes.ok) return { ok: false, error: remoteRes.error };
      return { ok: true, bill: remoteRes?.bill || localRes.bill };
    },
    [callPosSessionApi]
  );

  const closeTableSession = useCallback(
    async (opts: {
      sessionId?: string;
      billId?: string;
      tableId?: string;
      forceClose?: boolean;
      nextTableStatus?: "available" | "cleaning";
    }) => {
      const localRes = mutateTableSessionAction(
        stateRef.current as unknown as Record<string, unknown>,
        {
          type: "close_session",
          session_id: opts.sessionId,
          bill_id: opts.billId,
          table_id: opts.tableId,
          force_close: opts.forceClose,
          next_table_status: opts.nextTableStatus,
        }
      );
      if (!localRes.ok) return { ok: false, error: localRes.error };

      setState((s) => {
        const res = mutateTableSessionAction(s as unknown as Record<string, unknown>, {
          type: "close_session",
          session_id: opts.sessionId,
          bill_id: opts.billId,
          table_id: opts.tableId,
          force_close: opts.forceClose,
          next_table_status: opts.nextTableStatus,
        });
        if (!res.ok) return s;
        return { ...s, ...(res.nextState as Partial<DineosState>) };
      });

      const remoteRes = await callPosSessionApi({
        type: "close_session",
        session_id: opts.sessionId,
        bill_id: opts.billId,
        table_id: opts.tableId,
        force_close: opts.forceClose,
        next_table_status: opts.nextTableStatus,
      });
      if (remoteRes && !remoteRes.ok) return { ok: false, error: remoteRes.error };
      return { ok: true };
    },
    [callPosSessionApi]
  );

  const transferTableSession = useCallback(
    async (sessionId: string, toTableId: string) => {
      const localRes = mutateTableSessionAction(
        stateRef.current as unknown as Record<string, unknown>,
        {
          type: "transfer_table",
          session_id: sessionId,
          to_table_id: toTableId,
        }
      );
      if (!localRes.ok) return { ok: false, error: localRes.error };

      setState((s) => {
        const res = mutateTableSessionAction(s as unknown as Record<string, unknown>, {
          type: "transfer_table",
          session_id: sessionId,
          to_table_id: toTableId,
        });
        if (!res.ok) return s;
        return { ...s, ...(res.nextState as Partial<DineosState>) };
      });

      const remoteRes = await callPosSessionApi({
        type: "transfer_table",
        session_id: sessionId,
        to_table_id: toTableId,
      });
      if (remoteRes && !remoteRes.ok) return { ok: false, error: remoteRes.error };
      return { ok: true };
    },
    [callPosSessionApi]
  );

  const applyBillAdjustment = useCallback(
    async (
      billId: string,
      opts: { type: "discount" | "service_charge" | "tip" | "refund"; amount: number; reason: string }
    ) => {
      const localRes = mutateTableSessionAction(
        stateRef.current as unknown as Record<string, unknown>,
        {
          type: "apply_adjustment",
          bill_id: billId,
          adjustment_type: opts.type,
          amount: opts.amount,
          reason: opts.reason,
        }
      );
      if (!localRes.ok) return { ok: false, error: localRes.error };

      setState((s) => {
        const res = mutateTableSessionAction(s as unknown as Record<string, unknown>, {
          type: "apply_adjustment",
          bill_id: billId,
          adjustment_type: opts.type,
          amount: opts.amount,
          reason: opts.reason,
        });
        if (!res.ok) return s;
        return { ...s, ...(res.nextState as Partial<DineosState>) };
      });

      const remoteRes = await callPosSessionApi({
        type: "apply_adjustment",
        bill_id: billId,
        adjustment_type: opts.type,
        amount: opts.amount,
        reason: opts.reason,
      });
      if (remoteRes && !remoteRes.ok) return { ok: false, error: remoteRes.error };
      return { ok: true, bill: remoteRes?.bill || localRes.bill };
    },
    [callPosSessionApi]
  );

  const settlePlatformFees = useCallback(() => {
    const now = new Date().toISOString();
    setState((s) => ({
      ...s,
      billingCycleStart: now,
      ledger: s.ledger.map((l) =>
        l.status === "charged" ? { ...l, status: "settled", settled_at: now } : l
      ),
    }));
  }, []);

  const addCustomer = useCallback(
    (
      c: Omit<
        Customer,
        "id" | "organization_id" | "loyalty_points" | "total_spent" | "visit_count" | "created_at"
      >
    ) => {
      const created: Customer = {
        ...c,
        id: `cust-${Date.now()}`,
        organization_id: state.org.id,
        loyalty_points: 50,
        total_spent: 0,
        visit_count: 0,
        created_at: new Date().toISOString(),
      };
      setState((s) => ({ ...s, customers: [created, ...s.customers] }));
      return created;
    },
    [state.org.id]
  );

  const addCoupon = useCallback((c: Omit<Coupon, "id" | "organization_id" | "used_count">) => {
    setState((s) => ({
      ...s,
      coupons: [
        { ...c, id: `cpn-${Date.now()}`, organization_id: s.org.id, used_count: 0 },
        ...s.coupons,
      ],
    }));
  }, []);

  const toggleCoupon = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      coupons: s.coupons.map((c) => (c.id === id ? { ...c, is_active: !c.is_active } : c)),
    }));
  }, []);

  const addStaff = useCallback((stf: Omit<StaffMember, "id" | "organization_id" | "created_at">) => {
    setState((s) => ({
      ...s,
      staff: [
        {
          ...stf,
          id: `stf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          organization_id: s.org.id,
          created_at: new Date().toISOString(),
        },
        ...s.staff,
      ],
    }));
  }, []);

  const updateStaff = useCallback((id: string, patch: Partial<StaffMember>) => {
    setState((s) => ({
      ...s,
      staff: s.staff.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const removeStaff = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      staff: s.staff.filter((m) => m.id !== id),
      deletedIds: {
        ...s.deletedIds,
        staff: Array.from(new Set([...(s.deletedIds?.staff || []), id])).slice(-300),
      },
    }));
  }, []);

  const replyReview = useCallback((id: string, reply: string) => {
    setState((s) => ({
      ...s,
      reviews: s.reviews.map((r) => (r.id === id ? { ...r, reply } : r)),
    }));
  }, []);

  const addNotificationRecipient = useCallback(
    (r: Omit<NotificationRecipient, "id" | "created_at">) => {
      setState((s) => ({
        ...s,
        notificationRecipients: [
          {
            ...r,
            id: `recp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            created_at: new Date().toISOString(),
          },
          ...s.notificationRecipients,
        ],
      }));
    },
    []
  );

  const removeNotificationRecipient = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      notificationRecipients: s.notificationRecipients.filter((r) => r.id !== id),
      deletedIds: {
        ...s.deletedIds,
        notificationRecipients: Array.from(
          new Set([...(s.deletedIds?.notificationRecipients || []), id])
        ).slice(-300),
      },
    }));
  }, []);

  const pushNotification = useCallback(
    (n: Omit<AppNotification, "id" | "created_at" | "is_read">) => {
      setState((s) => ({
        ...s,
        notifications: [
          {
            ...n,
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            created_at: new Date().toISOString(),
            is_read: false,
          },
          ...s.notifications,
        ],
      }));
    },
    []
  );

  const sendDailyOwnerReport = useCallback(() => {
    setState((s) => {
      const now = new Date().toISOString();
      const valid = s.orders.filter(
        (o) => o.status !== "cancelled" && o.status !== "refunded"
      );
      const rev = valid.reduce((sum, o) => sum + o.total_amount, 0);
      const completed = s.orders.filter((o) => o.status === "completed").length;
      const unavailableOrLow = s.ingredients
        .filter((ing) => {
          const linked = s.recipes.filter((r) => r.ingredient_id === ing.id);
          const maxReq = linked.length
            ? Math.max(...linked.map((r) => r.quantity_required))
            : ing.min_stock_alert / 3;
          return ing.current_stock <= 0 || ing.current_stock < maxReq * 3;
        })
        .map((i) =>
          i.current_stock <= 0
            ? `${i.name} (OUT OF STOCK)`
            : `${i.name} (${i.current_stock} ${i.unit})`
        );

      const invSummary =
        unavailableOrLow.length > 0
          ? `Inventory Alerts: ${unavailableOrLow.join(", ")}.`
          : "All ingredients healthy (>=3 servings).";

      const msg = `DAILY REPORT (${s.org.name}): Revenue ₹${rev.toFixed(
        0
      )} | Orders: ${valid.length} (${completed} completed) | Platform Fee: ₹${s.ledger.length}.00. ${invSummary}`;

      const owners = s.notificationRecipients.filter(
        (r) => r.role === "owner" && r.is_active
      );
      const alerts: AppNotification[] = owners.length
        ? owners.map((o) => {
            dispatchSmsApi(o.phone, msg, "owner");
            return {
              id: `notif-rep-${o.id}-${Date.now()}`,
              title: "Owner Daily Report SMS",
              message: `To ${o.name} (${o.phone}): ${msg}`,
              target_role: "owner" as const,
              phone: o.phone,
              type: "daily_report" as const,
              is_read: false,
              created_at: now,
            };
          })
        : [
            {
              id: `notif-rep-${Date.now()}`,
              title: "Owner Daily Report",
              message: msg,
              target_role: "owner" as const,
              type: "daily_report" as const,
              is_read: false,
              created_at: now,
            },
          ];

      return {
        ...s,
        notifications: [...alerts, ...s.notifications],
      };
    });
  }, []);

  const markNotificationsRead = useCallback(() => {
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => ({ ...n, is_read: true })),
    }));
  }, []);

  const switchWorkspace = useCallback(
    async (info: {
      org_id?: string;
      tenant_code: string;
      name?: string;
      email?: string;
      phone?: string;
      city?: string;
      isNew?: boolean;
    }) => {
      const code = info.tenant_code.trim().toUpperCase();
      try {
        localStorage.setItem(ACTIVE_TENANT_KEY, code);
      } catch {
        // ignore
      }

      if (!info.isNew) {
        try {
          const res = await fetch(
            `/api/tenant-state?tenant_code=${encodeURIComponent(code)}`,
            { cache: "no-store" }
          );
          const data = await res.json();
          if (data?.found && data?.state?.org?.id) {
            setState(data.state as DineosState);
            try {
              localStorage.setItem(stateKeyFor(code), JSON.stringify(data.state));
            } catch {
              // ignore
            }
            return;
          }
        } catch {
          // fallback to localStorage
        }

        try {
          const raw = localStorage.getItem(stateKeyFor(code));
          if (raw) {
            const parsed = JSON.parse(raw) as DineosState;
            if (parsed?.org?.id) {
              setState(parsed);
              return;
            }
          }
        } catch {
          // ignore
        }
      }

      const empty = createEmptyWorkspaceState({ ...info, tenant_code: code });
      setState(empty);
      try {
        localStorage.setItem(stateKeyFor(code), JSON.stringify(empty));
      } catch {
        // ignore
      }
      fetch("/api/tenant-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenant_code: code, state: empty }),
      }).catch(() => {});
    },
    []
  );

  const registerOrganization = useCallback((name: string, email: string) => {
    const empty = createEmptyWorkspaceState({ name, email });
    setState(empty);
    try {
      localStorage.setItem(ACTIVE_TENANT_KEY, empty.org.tenant_code);
      localStorage.setItem(stateKeyFor(empty.org.tenant_code), JSON.stringify(empty));
    } catch {
      // ignore
    }
    return empty.org;
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createEmptyWorkspaceState({
      org_id: state.org.id,
      tenant_code: state.org.tenant_code,
      name: state.org.name,
      email: state.org.email ?? undefined,
      phone: state.org.phone ?? undefined,
    });
    setState(fresh);
    try {
      localStorage.setItem(stateKeyFor(fresh.org.tenant_code), JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, [state.org]);

  const primaryOutletId = state.outlets[0]?.id;
  const isPrimaryBranch = !primaryOutletId || activeOutlet.id === primaryOutletId;

  const branchCategories = useMemo(
    () =>
      state.categories.filter((c) =>
        c.outlet_id ? c.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.categories, activeOutlet.id, isPrimaryBranch]
  );

  const branchMenuItems = useMemo(
    () =>
      state.menuItems.filter((m) =>
        m.outlet_id ? m.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.menuItems, activeOutlet.id, isPrimaryBranch]
  );

  const branchIngredients = useMemo(
    () =>
      state.ingredients.filter((i) =>
        i.outlet_id ? i.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.ingredients, activeOutlet.id, isPrimaryBranch]
  );

  const branchTables = useMemo(
    () =>
      state.tables.filter((t) =>
        t.outlet_id ? t.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.tables, activeOutlet.id, isPrimaryBranch]
  );

  const branchOrders = useMemo(
    () =>
      state.orders.filter((o) => {
        if (o.organization_id && state.org.id && o.organization_id !== state.org.id) {
          return false;
        }
        return o.outlet_id ? o.outlet_id === activeOutlet.id : isPrimaryBranch;
      }),
    [state.orders, state.org.id, activeOutlet.id, isPrimaryBranch]
  );

  const branchKots = useMemo(
    () =>
      state.kots.filter((k) =>
        k.outlet_id ? k.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.kots, activeOutlet.id, isPrimaryBranch]
  );

  const branchLedger = useMemo(
    () =>
      state.ledger.filter((l) =>
        l.outlet_id ? l.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.ledger, activeOutlet.id, isPrimaryBranch]
  );

  const branchTableSessions = useMemo(
    () =>
      (state.tableSessions || []).filter((ts) =>
        ts.outlet_id ? ts.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.tableSessions, activeOutlet.id, isPrimaryBranch]
  );

  const branchTableBills = useMemo(
    () =>
      (state.tableBills || []).filter((tb) =>
        tb.outlet_id ? tb.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.tableBills, activeOutlet.id, isPrimaryBranch]
  );

  const branchInventoryTransactions = useMemo(
    () =>
      (state.inventoryTransactions || []).filter((tx) =>
        tx.outlet_id ? tx.outlet_id === activeOutlet.id : isPrimaryBranch
      ),
    [state.inventoryTransactions, activeOutlet.id, isPrimaryBranch]
  );

  const contextValue = useMemo<DineosContextValue>(
    () => ({
      ...state,
      hydrated,
      activeOutlet,
      outstandingPlatformFee,
      daysSinceBillingCycle,
      isBillingOverdue,
      supabaseConnected: isSupabaseConfigured(),
      branchCategories,
      branchMenuItems,
      branchIngredients,
      branchTables,
      branchOrders,
      branchKots,
      branchTableSessions,
      branchTableBills,
      branchInventoryTransactions,
      branchLedger,
      syncNow,
      setActiveOutletId,
      updateOrg,
      updateOutlet,
      addOutlet,
      addCategory,
      updateCategory,
      deleteCategory,
      addMenuItem,
      updateMenuItem,
      deleteMenuItem,
      addAddon,
      addIngredient,
      updateIngredient,
      deleteIngredient,
      adjustIngredientStock,
      linkRecipe,
      unlinkRecipe,
      addSupplier,
      createPurchaseOrder,
      receivePurchaseOrder,
      addTable,
      updateTableStatus,
      updateTableMeta,
      updateGrowthConfig,
      createOrder,
      updateOrder,
      deleteOrder,
      updateOrderStatus,
      markOrderPaid,
      resumeHeldOrder,
      updateKotStatus,
      markAllKotsReady,
      incrementKotPrint,
      recordBillPayment,
      closeTableSession,
      transferTableSession,
      applyBillAdjustment,
      settlePlatformFees,
      addCustomer,
      addCoupon,
      toggleCoupon,
      addStaff,
      updateStaff,
      removeStaff,
      replyReview,
      addNotificationRecipient,
      removeNotificationRecipient,
      pushNotification,
      sendDailyOwnerReport,
      markNotificationsRead,
      registerOrganization,
      switchWorkspace,
      resetDemoData,
    }),
    [
      state,
      hydrated,
      activeOutlet,
      outstandingPlatformFee,
      daysSinceBillingCycle,
      isBillingOverdue,
      branchCategories,
      branchMenuItems,
      branchIngredients,
      branchTables,
      branchOrders,
      branchKots,
      branchTableSessions,
      branchTableBills,
      branchInventoryTransactions,
      branchLedger,
      syncNow,
      setActiveOutletId,
      updateOrg,
      updateOutlet,
      addOutlet,
      addCategory,
      updateCategory,
      deleteCategory,
      addMenuItem,
      updateMenuItem,
      deleteMenuItem,
      addAddon,
      addIngredient,
      updateIngredient,
      deleteIngredient,
      adjustIngredientStock,
      linkRecipe,
      unlinkRecipe,
      addSupplier,
      createPurchaseOrder,
      receivePurchaseOrder,
      addTable,
      updateTableStatus,
      updateTableMeta,
      updateGrowthConfig,
      createOrder,
      updateOrder,
      deleteOrder,
      updateOrderStatus,
      markOrderPaid,
      resumeHeldOrder,
      updateKotStatus,
      markAllKotsReady,
      incrementKotPrint,
      recordBillPayment,
      closeTableSession,
      transferTableSession,
      applyBillAdjustment,
      settlePlatformFees,
      addCustomer,
      addCoupon,
      toggleCoupon,
      addStaff,
      updateStaff,
      removeStaff,
      replyReview,
      addNotificationRecipient,
      removeNotificationRecipient,
      pushNotification,
      sendDailyOwnerReport,
      markNotificationsRead,
      registerOrganization,
      switchWorkspace,
      resetDemoData,
    ]
  );

  return (
    <DineosContext.Provider value={contextValue}>
      {children}
    </DineosContext.Provider>
  );
}

export function useDineos() {
  const ctx = useContext(DineosContext);
  if (!ctx) throw new Error("useDineos must be used within DineosProvider");
  return ctx;
}

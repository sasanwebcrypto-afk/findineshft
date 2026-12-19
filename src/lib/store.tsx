"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import type {
  AppNotification,
  Coupon,
  Customer,
  DiningTable,
  Ingredient,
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
  RecipeItem,
  Review,
  StaffMember,
  Supplier,
  TableStatus,
} from "@/types/dineos";
import {
  SEED_ADDONS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_CUSTOMERS,
  SEED_INGREDIENTS,
  SEED_KOTS,
  SEED_LEDGER,
  SEED_MENU_ITEMS,
  SEED_ORDERS,
  SEED_ORG,
  SEED_OUTLETS,
  SEED_PURCHASE_ORDERS,
  SEED_RECIPES,
  SEED_REVIEWS,
  SEED_STAFF,
  SEED_SUPPLIERS,
  SEED_TABLES,
} from "@/lib/seed-data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface CreateOrderInput {
  source: OrderSource;
  order_type: OrderType;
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
  ledger: PlatformFeeEntry[];
  reviews: Review[];
  notificationRecipients: NotificationRecipient[];
  notifications: AppNotification[];
  billingCycleStart?: string;
}

interface DineosContextValue extends DineosState {
  activeOutlet: Outlet;
  outstandingPlatformFee: number;
  daysSinceBillingCycle: number;
  isBillingOverdue: boolean;
  supabaseConnected: boolean;
  setActiveOutletId: (id: string) => void;
  updateOrg: (patch: Partial<Organization>) => void;
  updateOutlet: (id: string, patch: Partial<Outlet>) => void;
  addOutlet: (outlet: Omit<Outlet, "id" | "organization_id">) => void;
  // Menu
  addCategory: (name: string, description?: string) => void;
  deleteCategory: (id: string) => void;
  addMenuItem: (item: Omit<MenuItem, "id" | "organization_id">) => MenuItem;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  addAddon: (name: string, price: number) => void;
  // Inventory & Recipes
  addIngredient: (ing: Omit<Ingredient, "id" | "organization_id" | "updated_at">) => Ingredient;
  adjustIngredientStock: (id: string, delta: number) => void;
  linkRecipe: (menu_item_id: string, ingredient_id: string, quantity_required: number) => void;
  addSupplier: (sup: Omit<Supplier, "id" | "organization_id">) => void;
  createPurchaseOrder: (po: Omit<PurchaseOrder, "id" | "organization_id" | "po_number" | "created_at">) => void;
  receivePurchaseOrder: (id: string) => void;
  // Tables
  addTable: (table_number: string, floor_name: string, capacity: number) => void;
  updateTableStatus: (id: string, status: TableStatus) => void;
  // Orders, KDS & Billing
  createOrder: (input: CreateOrderInput) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  markOrderPaid: (orderId: string, method: PaymentMethod) => void;
  resumeHeldOrder: (orderId: string) => void;
  updateKotStatus: (kotId: string, status: "new" | "preparing" | "ready") => void;
  settlePlatformFees: () => void;
  // CRM, Coupons, Staff, Reviews
  addCustomer: (c: Omit<Customer, "id" | "organization_id" | "loyalty_points" | "total_spent" | "visit_count" | "created_at">) => Customer;
  addCoupon: (c: Omit<Coupon, "id" | "organization_id" | "used_count">) => void;
  toggleCoupon: (id: string) => void;
  addStaff: (s: Omit<StaffMember, "id" | "organization_id" | "created_at">) => void;
  replyReview: (id: string, reply: string) => void;
  addNotificationRecipient: (r: Omit<NotificationRecipient, "id" | "created_at">) => void;
  removeNotificationRecipient: (id: string) => void;
  sendDailyOwnerReport: () => void;
  markNotificationsRead: () => void;
  registerOrganization: (name: string, email: string) => Organization;
  resetDemoData: () => void;
}

function dispatchSmsApi(to: string, message: string, role: string) {
  if (typeof window === "undefined") return;
  fetch("/api/notifications/sms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, message, role }),
  }).catch(() => {});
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

const STORAGE_KEY = "dineos_state_v1";

function getInitialState(): DineosState {
  return {
    org: SEED_ORG,
    outlets: SEED_OUTLETS,
    activeOutletId: SEED_OUTLETS[0].id,
    categories: SEED_CATEGORIES,
    addons: SEED_ADDONS,
    menuItems: SEED_MENU_ITEMS,
    ingredients: SEED_INGREDIENTS,
    recipes: SEED_RECIPES,
    suppliers: SEED_SUPPLIERS,
    purchaseOrders: SEED_PURCHASE_ORDERS,
    tables: SEED_TABLES,
    customers: SEED_CUSTOMERS,
    coupons: SEED_COUPONS,
    staff: SEED_STAFF,
    orders: SEED_ORDERS,
    kots: SEED_KOTS,
    ledger: SEED_LEDGER,
    reviews: SEED_REVIEWS,
    notificationRecipients: [
      {
        id: "recp-1",
        name: "Kabir Malhotra (Owner)",
        phone: "+91 98201 44510",
        role: "owner",
        is_active: true,
        created_at: "2026-12-01T08:00:00.000Z",
      },
      {
        id: "recp-2",
        name: "Floor Waiter",
        phone: "+91 98205 11902",
        role: "waiter",
        is_active: true,
        created_at: "2026-12-01T08:00:00.000Z",
      },
    ],
    notifications: [
      {
        id: "notif-1",
        title: "Low Stock Alert",
        message: "Hass Avocado (8 pcs) is below minimum alert threshold (12 pcs).",
        target_role: "owner",
        type: "inventory",
        created_at: "2026-12-10T07:45:00.000Z",
        is_read: false,
      },
      {
        id: "notif-2",
        title: "New QR Order",
        message: "Table T1 placed order ORD-1001 via QR menu.",
        target_role: "all",
        type: "info",
        created_at: "2026-12-10T07:50:00.000Z",
        is_read: false,
      },
    ],
  };
}

const DineosContext = createContext<DineosContextValue | null>(null);

export function DineosProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DineosState>(getInitialState);
  const stateRef = useRef<DineosState>(state);
  stateRef.current = state;
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DineosState>;
        if (parsed?.org?.id) {
          const base = getInitialState();
          setState({
            ...base,
            ...parsed,
            notificationRecipients:
              parsed.notificationRecipients || base.notificationRecipients,
          });
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const ch = new BroadcastChannel("dineos_realtime");
      ch.postMessage({ type: "SYNC", payload: state });
      ch.close();
    } catch {
      // ignore
    }
  }, [state, hydrated]);

  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("dineos_realtime");
      ch.onmessage = (e) => {
        if (e.data?.type === "SYNC" && e.data?.payload) {
          setState(e.data.payload);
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

  const billingCycleStart = state.billingCycleStart || new Date().toISOString();
  const daysSinceBillingCycle = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(billingCycleStart).getTime()) / (1000 * 60 * 60 * 24)
    )
  );
  const isBillingOverdue = daysSinceBillingCycle >= 30 && outstandingPlatformFee > 0;

  const setActiveOutletId = useCallback((id: string) => {
    setState((s) => ({ ...s, activeOutletId: id }));
  }, []);

  const updateOrg = useCallback((patch: Partial<Organization>) => {
    setState((s) => ({ ...s, org: { ...s.org, ...patch } }));
  }, []);

  const updateOutlet = useCallback((id: string, patch: Partial<Outlet>) => {
    setState((s) => ({
      ...s,
      outlets: s.outlets.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  }, []);

  const addOutlet = useCallback((outlet: Omit<Outlet, "id" | "organization_id">) => {
    setState((s) => ({
      ...s,
      outlets: [
        ...s.outlets,
        { ...outlet, id: `outlet-${Date.now()}`, organization_id: s.org.id },
      ],
    }));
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

  const addCategory = useCallback((name: string, description = "") => {
    setState((s) => {
      const next: DineosState = {
        ...s,
        categories: [
          ...s.categories,
          {
            id: `cat-${Date.now()}`,
            organization_id: s.org.id,
            outlet_id: s.activeOutletId,
            name,
            description,
            sort_order: s.categories.length + 1,
            is_active: true,
          },
        ],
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
      };
      syncMenuSnapshot(next);
      return next;
    });
  }, [syncMenuSnapshot]);

  const addMenuItem = useCallback((item: Omit<MenuItem, "id" | "organization_id">) => {
    const created: MenuItem = {
      ...item,
      id: `item-${Date.now()}`,
      organization_id: state.org.id,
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
  }, [state.org.id, syncMenuSnapshot]);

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
          { id: `addon-${Date.now()}`, organization_id: s.org.id, name, price, is_active: true },
        ],
      };
      syncMenuSnapshot(next);
      return next;
    });
  }, [syncMenuSnapshot]);

  const addIngredient = useCallback(
    (ing: Omit<Ingredient, "id" | "organization_id" | "updated_at">) => {
      const created: Ingredient = {
        ...ing,
        id: `ing-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        organization_id: state.org.id,
        updated_at: new Date().toISOString(),
      };
      setState((s) => ({
        ...s,
        ingredients: [created, ...s.ingredients],
      }));
      return created;
    },
    [state.org.id]
  );

  const adjustIngredientStock = useCallback((id: string, delta: number) => {
    setState((s) => {
      const now = new Date().toISOString();
      const nextIngredients = s.ingredients.map((i) =>
        i.id === id
          ? {
              ...i,
              current_stock: Math.max(0, Number((i.current_stock + delta).toFixed(2))),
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
      return {
        ...s,
        ingredients: nextIngredients,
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
            { id: `rec-${Date.now()}`, menu_item_id, ingredient_id, quantity_required },
          ],
        };
      });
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
      const updatedIngredients = s.ingredients.map((ing) => {
        const line = po.items.find((it) => it.ingredient_id === ing.id);
        return line
          ? {
              ...ing,
              current_stock: Number((ing.current_stock + line.quantity).toFixed(2)),
              updated_at: new Date().toISOString(),
            }
          : ing;
      });
      return {
        ...s,
        ingredients: updatedIngredients,
        purchaseOrders: s.purchaseOrders.map((p) =>
          p.id === id ? { ...p, status: "received", received_at: new Date().toISOString() } : p
        ),
      };
    });
  }, []);

  const addTable = useCallback((table_number: string, floor_name: string, capacity: number) => {
    setState((s) => {
      const rand = Math.random().toString(36).slice(2, 6);
      const cleanTable = table_number.toLowerCase().replace(/[^a-z0-9]/g, "");
      const code = (s.org.tenant_code || "dn-104829").toLowerCase();
      return {
        ...s,
        tables: [
          ...s.tables,
          {
            id: `tbl-${Date.now()}`,
            organization_id: s.org.id,
            outlet_id: s.activeOutletId,
            table_number,
            floor_name,
            capacity,
            status: "available",
            qr_token: `${code}-${s.activeOutletId}-${cleanTable}-${rand}`,
          },
        ],
      };
    });
  }, []);

  const updateTableStatus = useCallback((id: string, status: TableStatus) => {
    setState((s) => ({
      ...s,
      tables: s.tables.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
  }, []);

  const createOrder = useCallback((input: CreateOrderInput): Order => {
    const snap = stateRef.current;
    const orderId = `ord-${Date.now()}`;
    const outlet = snap.outlets.find((o) => o.id === snap.activeOutletId) || snap.outlets[0];
    const orderNum = `ORD-${1003 + snap.orders.length}`;
    const subtotal = input.items.reduce((acc, it) => acc + it.total_price, 0);
    const discount = Math.min(input.discount_amount || 0, subtotal);
    const taxable = Math.max(0, subtotal - discount);
    const cgst = outlet.tax_inclusive ? 0 : Number(((taxable * outlet.cgst_rate) / 100).toFixed(2));
    const sgst = outlet.tax_inclusive ? 0 : Number(((taxable * outlet.sgst_rate) / 100).toFixed(2));
    const total = Number((taxable + cgst + sgst).toFixed(2));
    const now = new Date().toISOString();

    const createdOrder: Order = {
      id: orderId,
      organization_id: snap.org.id,
      outlet_id: outlet.id,
      order_number: orderNum,
      source: input.source,
      order_type: input.order_type,
      table_id: input.table_id || null,
      table_number: input.table_number || null,
      customer_id: input.customer_id || null,
      customer_name: input.customer_name || null,
      status: input.is_held ? "new" : "preparing",
      subtotal,
      discount_amount: discount,
      coupon_code: input.coupon_code || null,
      cgst_amount: cgst,
      sgst_amount: sgst,
      igst_amount: 0,
      total_amount: total,
      payment_status: input.mark_paid ? "paid" : "unpaid",
      payment_method: input.payment_method || "cash",
      special_instructions: input.special_instructions,
      is_held: Boolean(input.is_held),
      items: input.items.map((it, idx) => ({
        ...it,
        id: `oi-${Date.now()}-${idx}`,
        order_id: orderId,
      })),
      created_at: now,
      updated_at: now,
    };

    setState((s) => {
      const newKot: KotTicket | null = input.is_held
        ? null
        : {
            id: `kot-${Date.now()}`,
            organization_id: s.org.id,
            outlet_id: outlet.id,
            order_id: orderId,
            order_number: orderNum,
            table_number: input.table_number || null,
            kot_number: `KOT-${101 + s.kots.length}`,
            station: "Main Kitchen",
            items: createdOrder.items.map((i) => ({
              name: i.name,
              quantity: i.quantity,
              variant_name: i.variant_name,
              special_instructions: i.special_instructions,
            })),
            status: "new",
            created_at: now,
          };

      const updatedTables = input.table_id
        ? s.tables.map((t) =>
            t.id === input.table_id ? { ...t, status: "occupied" as TableStatus } : t
          )
        : s.tables;

      const updatedCoupons = input.coupon_code
        ? s.coupons.map((c) =>
            c.code === input.coupon_code ? { ...c, used_count: c.used_count + 1 } : c
          )
        : s.coupons;

      // Immediate idempotent ₹1 per dish platform fee on confirmed order
      const dishCount = input.items.reduce((sum, it) => sum + it.quantity, 0);
      const idempKey = `order_fee_${orderId}`;
      const newLedgerEntry =
        !input.is_held && dishCount > 0
          ? {
              id: `fee-${Date.now()}`,
              organization_id: s.org.id,
              outlet_id: outlet.id,
              order_id: orderId,
              order_number: orderNum,
              fee_amount: Number(dishCount.toFixed(2)),
              status: "charged" as const,
              idempotency_key: idempKey,
              billed_at: now,
            }
          : null;

      return {
        ...s,
        orders: [createdOrder, ...s.orders],
        kots: newKot ? [newKot, ...s.kots] : s.kots,
        tables: updatedTables,
        coupons: updatedCoupons,
        ledger: newLedgerEntry ? [newLedgerEntry, ...s.ledger] : s.ledger,
        notifications: [
          {
            id: `notif-${Date.now()}`,
            title: `New ${input.source.toUpperCase()} Order`,
            message: `${orderNum} (${input.table_number || input.order_type}) — ₹${total}`,
            target_role: "all",
            type: "info",
            created_at: now,
            is_read: false,
          },
          ...s.notifications,
        ],
      };
    });

    return createdOrder;
  }, []);

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setState((s) => {
      const target = s.orders.find((o) => o.id === orderId);
      if (!target) return s;

      const now = new Date().toISOString();
      const transitioningToCompleted =
        status === "completed" && target.status !== "completed";

      // 1. Idempotent ₹1 per dish platform fee ledger (only once per completed order)
      let nextLedger = s.ledger;
      if (transitioningToCompleted) {
        const idempKey = `order_fee_${target.id}`;
        const alreadyCharged = s.ledger.some((l) => l.idempotency_key === idempKey);
        if (!alreadyCharged) {
          const dishCount = Math.max(
            1,
            target.items.reduce((sum, it) => sum + it.quantity, 0)
          );
          nextLedger = [
            {
              id: `fee-${Date.now()}`,
              organization_id: s.org.id,
              outlet_id: target.outlet_id,
              order_id: target.id,
              order_number: target.order_number,
              fee_amount: Number(dishCount.toFixed(2)),
              status: "charged",
              idempotency_key: idempKey,
              billed_at: now,
            },
            ...s.ledger,
          ];
        }
      }

      // 2. Inventory auto-deduction on completion
      let nextIngredients = s.ingredients;
      if (transitioningToCompleted) {
        nextIngredients = s.ingredients.map((ing) => {
          let deduct = 0;
          for (const item of target.items) {
            const recipe = s.recipes.find(
              (r) => r.menu_item_id === item.menu_item_id && r.ingredient_id === ing.id
            );
            if (recipe) deduct += recipe.quantity_required * item.quantity;
          }
          return deduct > 0
            ? {
                ...ing,
                current_stock: Math.max(0, Number((ing.current_stock - deduct).toFixed(2))),
                updated_at: now,
              }
            : ing;
        });
      }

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

      // 4. Free table if completed/cancelled
      let nextTables = s.tables;
      if ((status === "completed" || status === "cancelled") && target.table_id) {
        nextTables = s.tables.map((t) =>
          t.id === target.table_id ? { ...t, status: "available" } : t
        );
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
        const waiters = s.notificationRecipients.filter(
          (r) => r.role === "waiter" && r.is_active
        );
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
            dispatchSmsApi(w.phone, msg, "waiter");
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

      return {
        ...s,
        orders: s.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                completed_at: transitioningToCompleted ? now : o.completed_at,
                updated_at: now,
              }
            : o
        ),
        ledger: nextLedger,
        ingredients: nextIngredients,
        customers: nextCustomers,
        tables: nextTables,
        notifications: [...newAlerts, ...s.notifications],
      };
    });
  }, []);

  const markOrderPaid = useCallback((orderId: string, method: PaymentMethod) => {
    setState((s) => ({
      ...s,
      orders: s.orders.map((o) =>
        o.id === orderId
          ? { ...o, payment_status: "paid", payment_method: method, updated_at: new Date().toISOString() }
          : o
      ),
    }));
  }, []);

  const resumeHeldOrder = useCallback((orderId: string) => {
    setState((s) => ({
      ...s,
      orders: s.orders.map((o) =>
        o.id === orderId ? { ...o, is_held: false, status: "preparing" } : o
      ),
    }));
  }, []);

  const updateKotStatus = useCallback((kotId: string, status: "new" | "preparing" | "ready") => {
    setState((s) => {
      const now = new Date().toISOString();
      const kot = s.kots.find((k) => k.id === kotId);
      const nextKots = s.kots.map((k) => (k.id === kotId ? { ...k, status } : k));
      const nextOrders =
        kot && status === "ready"
          ? s.orders.map((o) => (o.id === kot.order_id ? { ...o, status: "ready" as OrderStatus } : o))
          : s.orders;

      const waiterAlerts: AppNotification[] = [];
      if (kot && status === "ready" && kot.status !== "ready") {
        const waiters = s.notificationRecipients.filter(
          (r) => r.role === "waiter" && r.is_active
        );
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
            dispatchSmsApi(w.phone, msg, "waiter");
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

      return {
        ...s,
        kots: nextKots,
        orders: nextOrders,
        notifications: [...waiterAlerts, ...s.notifications],
      };
    });
  }, []);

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
        { ...stf, id: `stf-${Date.now()}`, organization_id: s.org.id, created_at: new Date().toISOString() },
        ...s.staff,
      ],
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
            id: `recp-${Date.now()}`,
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
    }));
  }, []);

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

  const registerOrganization = useCallback((name: string, email: string) => {
    const num = Math.floor(100000 + Math.random() * 900000);
    const tenantCode = `DN-${num}`;
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${num}`;
    const newOrg: Organization = {
      id: `org-${Date.now()}`,
      name: name.trim(),
      slug,
      tenant_code: tenantCode,
      business_category: "Cafe & Bistro",
      email: email.trim(),
      onboarding_step: 1,
      onboarding_completed: false,
      created_at: new Date().toISOString(),
    };
    setState((s) => ({
      ...s,
      org: newOrg,
      outlets: s.outlets.map((o) => ({ ...o, organization_id: newOrg.id })),
      tables: s.tables.map((t, idx) => ({
        ...t,
        organization_id: newOrg.id,
        qr_token: `${tenantCode.toLowerCase()}-${t.outlet_id || "o1"}-t${idx + 1}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
      })),
    }));
    return newOrg;
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = getInitialState();
    setState(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  return (
    <DineosContext.Provider
      value={{
        ...state,
        activeOutlet,
        outstandingPlatformFee,
        daysSinceBillingCycle,
        isBillingOverdue,
        supabaseConnected: isSupabaseConfigured(),
        setActiveOutletId,
        updateOrg,
        updateOutlet,
        addOutlet,
        addCategory,
        deleteCategory,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        addAddon,
        addIngredient,
        adjustIngredientStock,
        linkRecipe,
        addSupplier,
        createPurchaseOrder,
        receivePurchaseOrder,
        addTable,
        updateTableStatus,
        createOrder,
        updateOrderStatus,
        markOrderPaid,
        resumeHeldOrder,
        updateKotStatus,
        settlePlatformFees,
        addCustomer,
        addCoupon,
        toggleCoupon,
        addStaff,
        replyReview,
        addNotificationRecipient,
        removeNotificationRecipient,
        sendDailyOwnerReport,
        markNotificationsRead,
        registerOrganization,
        resetDemoData,
      }}
    >
      {children}
    </DineosContext.Provider>
  );
}

export function useDineos() {
  const ctx = useContext(DineosContext);
  if (!ctx) throw new Error("useDineos must be used within DineosProvider");
  return ctx;
}

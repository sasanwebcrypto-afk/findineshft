"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { useDineos } from "@/lib/store";
import { realtimeManager } from "@/lib/realtimeClient";
import { playOrderReadyChime } from "@/lib/realtimeTypes";
import { downloadConsolidatedBill, downloadOrderInvoice } from "@/lib/invoice";
import { computeCouponDiscount, computeOrderTotals, toPaise, fromPaise } from "@/lib/billingEngine";
import {
  computeAbVariant,
  computeRealBestsellers,
  computeSmartRecommendations,
  isBeverageItem,
  isDessertItem,
  mergeGrowthConfig,
  resolveEligibleBundles,
  validateOrderInventory,
  type ResolvedMealBundle,
  type SmartRecommendation,
} from "@/lib/qrGrowthEngine";
import {
  DEFAULT_REVIEW_GREED,
  loadReviewGreedConfig,
  type ReviewGreedConfig,
} from "@/lib/reviewGreed";
import type {
  Coupon,
  Ingredient,
  MenuItem,
  Order,
  Organization,
  Outlet,
  PaymentMethod,
  DiningTable,
  QrFunnelEventType,
  QrGrowthConfig,
  RecipeItem,
  TableBill,
  TableSession,
} from "@/types/dineos";
import { QrShell } from "@/components/qr/QrShell";
import type { QrCartItem, QrCustomerProfile, QrScreen } from "@/components/qr/QrTypes";
import {
  QrRegisterScreen,
  WelcomeScreen,
  HomeMenuScreen,
  SearchScreen,
  ProductDetailScreen,
} from "@/components/qr/QrDiscoveryScreens";
import {
  CartScreen,
  OrderTypeScreen,
  CustomerInfoScreen,
  CouponsScreen,
  PaymentScreen,
  ConfirmationScreen,
} from "@/components/qr/QrCheckoutScreens";
import {
  TrackingScreen,
  OrderHistoryScreen,
  TableBillScreen,
  ProfileScreen,
  NotificationsScreen,
  RestaurantInfoScreen,
  ReviewsFeedbackScreen,
  HelpSupportScreen,
} from "@/components/qr/QrAccountScreens";

function parseTokenMeta(rawToken: string): { tenantCode: string; tableNumber: string } {
  const token = decodeURIComponent(rawToken || "").trim();
  const tcMatch = token.match(/^((?:fn|dn)-\d+)/i);
  const tenantCode = tcMatch ? tcMatch[1].toUpperCase() : "";
  // Tokens look like: fn-932217-outlet-fn-932217-1-1-ir8w -> segment before trailing 4-char random suffix
  const segMatch = token.match(/-([a-z0-9]+)-[a-z0-9]{4}$/i);
  const rawTbl = segMatch ? segMatch[1].toUpperCase() : "1";
  return { tenantCode, tableNumber: rawTbl };
}

function nextClientId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function QrOrderingPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const {
    org,
    activeOutlet,
    tables,
    categories,
    menuItems,
    addons,
    coupons,
    orders,
    reviews,
    notifications,
    recipes,
    ingredients,
    growthConfig: storeGrowthConfig,
    addCustomer,
  } = useDineos();

  const rawToken = decodeURIComponent(params?.token || "");
  const { tenantCode: tokenTenantCode, tableNumber: parsedTableNumber } = parseTokenMeta(rawToken);

  const storageKey = `dineos_qr_session_${params?.token || "default"}`;
  const enteredKey = `dineos_qr_entered_${params?.token || "default"}`;
  const navKey = `findine_qr_nav_${params?.token || "default"}`;

  const [screen, setScreen] = useState<QrScreen>("home");
  const [restoredProductId, setRestoredProductId] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<MenuItem | null>(null);
  const [editingCartLine, setEditingCartLine] = useState<QrCartItem | null>(null);
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("dine_in");
  const [cart, setCart] = useState<QrCartItem[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [customer, setCustomer] = useState<QrCustomerProfile>({
    name: "",
    phone: "",
    email: "",
    address: "",
    order_notes: "",
  });
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [localReviews, setLocalReviews] = useState(reviews);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [pendingIdempKey, setPendingIdempKey] = useState<string>("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [dismissedRecIds, setDismissedRecIds] = useState<string[]>([]);
  const [visitSessionKey, setVisitSessionKey] = useState<string>("");
  const [reviewGreed, setReviewGreed] = useState<ReviewGreedConfig>(DEFAULT_REVIEW_GREED);
  const [remoteMenu, setRemoteMenu] = useState<{
    org_id?: string;
    org_name?: string;
    tenant_code?: string;
    categories: typeof categories;
    menuItems: typeof menuItems;
    addons: typeof addons;
  } | null>(null);
  const [remoteTenant, setRemoteTenant] = useState<{
    restaurantRestricted?: boolean;
    accessStatus?: string;
    restrictionTitle?: string;
    restrictionMessage?: string;
    invalidQr?: boolean;
    qrErrorReason?: "invalid" | "expired" | "disabled" | null;
    org?: Organization;
    outlets?: Outlet[];
    tables?: DiningTable[];
    categories?: typeof categories;
    menuItems?: typeof menuItems;
    addons?: typeof addons;
    recipes?: RecipeItem[];
    ingredients?: Ingredient[];
    coupons?: Coupon[];
    growthConfig?: QrGrowthConfig;
    bestsellerIds?: string[];
    orders?: Order[];
    sessionOrders?: Order[];
    activeSession?: TableSession | null;
    activeBill?: TableBill | null;
    notifications?: typeof notifications;
  } | null>(null);

  const menuEtagRef = useRef<string>("");
  const hasMenuRef = useRef(false);
  const loggedDedupRef = useRef<Set<string>>(new Set());
  const eventSeqRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const loadMenu = (includeMenu = true) => {
      if (inFlight || cancelled) return;
      inFlight = true;
      const effectiveTc =
        tokenTenantCode ||
        remoteMenu?.tenant_code ||
        (org?.tenant_code !== "FN-000000" ? org?.tenant_code : "");
      let deviceOrderIds: string[] = [];
      try {
        const rawIds = localStorage.getItem(`findine_qr_orders_${rawToken}`);
        if (rawIds) {
          const parsed = JSON.parse(rawIds);
          if (Array.isArray(parsed)) deviceOrderIds = parsed.map(String).filter(Boolean).slice(0, 50);
        }
      } catch {
        // ignore
      }
      if (confirmedOrderId && !deviceOrderIds.includes(confirmedOrderId)) {
        deviceOrderIds.push(confirmedOrderId);
      }
      if (trackingOrderId && !deviceOrderIds.includes(trackingOrderId)) {
        deviceOrderIds.push(trackingOrderId);
      }
      const reqs: Promise<unknown>[] = [];

      if (includeMenu || !hasMenuRef.current) {
        reqs.push(
          fetch(
            `/api/menu?qr_token=${encodeURIComponent(
              rawToken
            )}&org_id=${encodeURIComponent(org?.id || "")}&tenant_code=${encodeURIComponent(
              effectiveTc || ""
            )}`,
            {
              cache: "no-store",
              headers: menuEtagRef.current
                ? { "If-None-Match": menuEtagRef.current }
                : undefined,
            }
          )
            .then(async (r) => {
              if (r.status === 304) return null;
              const et = r.headers.get("etag");
              if (et) menuEtagRef.current = et;
              return r.ok ? r.json().catch(() => null) : null;
            })
            .then((data) => {
              if (cancelled || !data?.found) return;
              hasMenuRef.current = true;
              setRemoteMenu({
                org_id: data.org_id,
                org_name: data.org_name,
                tenant_code: data.tenant_code,
                categories: Array.isArray(data.categories) ? data.categories : [],
                menuItems: Array.isArray(data.menuItems) ? data.menuItems : [],
                addons: Array.isArray(data.addons) ? data.addons : [],
              });
            })
            .catch(() => {})
        );
      }

      if (effectiveTc || rawToken) {
        const orderIdsQs =
          deviceOrderIds.length > 0
            ? `&order_ids=${encodeURIComponent(deviceOrderIds.join(","))}`
            : "";
        reqs.push(
          fetch(
            `/api/qr/public-state?qr_token=${encodeURIComponent(rawToken)}&tenant_code=${encodeURIComponent(
              effectiveTc || ""
            )}${orderIdsQs}`,
            { cache: "no-store" }
          )
            .then((r) => (r.ok ? r.json().catch(() => null) : null))
            .then((d) => {
              if (!cancelled && d?.found) {
                setRemoteTenant({
                  restaurantRestricted: Boolean(d.restaurantRestricted),
                  accessStatus: d.accessStatus || undefined,
                  restrictionTitle: d.restrictionTitle || undefined,
                  restrictionMessage: d.restrictionMessage || undefined,
                  invalidQr: Boolean(d.invalidQr),
                  qrErrorReason: d.qrErrorReason || null,
                  org: d.org,
                  outlets: d.outlet ? [d.outlet] : undefined,
                  tables: d.table ? [d.table] : undefined,
                  categories: d.categories,
                  menuItems: d.menuItems,
                  addons: d.addons,
                  recipes: Array.isArray(d.recipes) ? d.recipes : undefined,
                  ingredients: Array.isArray(d.ingredients) ? d.ingredients : undefined,
                  coupons: d.coupons,
                  growthConfig: d.growthConfig ? mergeGrowthConfig(d.growthConfig) : undefined,
                  bestsellerIds: Array.isArray(d.bestsellerIds) ? d.bestsellerIds : undefined,
                  orders: Array.isArray(d.orders) ? d.orders : undefined,
                  sessionOrders: Array.isArray(d.sessionOrders) ? d.sessionOrders : undefined,
                  activeSession: d.activeSession || null,
                  activeBill: d.activeBill || null,
                  notifications: undefined,
                });
              }
            })
            .catch(() => {})
        );
      }

      Promise.all(reqs).finally(() => {
        inFlight = false;
      });
    };

    loadMenu(true);
    let menuDebounce: ReturnType<typeof setTimeout> | null = null;
    const scheduleSync = (refreshMenuToo: boolean) => {
      if (menuDebounce) clearTimeout(menuDebounce);
      menuDebounce = setTimeout(() => {
        menuDebounce = null;
        loadMenu(refreshMenuToo);
      }, 60);
    };

    const effectiveTc =
      tokenTenantCode ||
      remoteMenu?.tenant_code ||
      (org?.tenant_code !== "FN-000000" ? org?.tenant_code : "");

    const unsubscribe =
      effectiveTc || rawToken
        ? realtimeManager.subscribe({
            authScope: "qr",
            qrToken: rawToken,
            tenantCode: effectiveTc || undefined,
            onEvent: (ev) => {
              const isMenu =
                ev.event_type === "menu_updated" ||
                ev.event_type === "product_updated" ||
                ev.event_type === "stock_updated" ||
                ev.event_type === "inventory_updated" ||
                ev.event_type === "coupon_updated";
              scheduleSync(isMenu);
            },
            onReconcile: () => scheduleSync(true),
            onRestricted: () => scheduleSync(false),
          })
        : () => {};

    return () => {
      cancelled = true;
      unsubscribe();
      if (menuDebounce) clearTimeout(menuDebounce);
    };
  }, [
    rawToken,
    tokenTenantCode,
    remoteMenu?.tenant_code,
    org?.id,
    org?.tenant_code,
    confirmedOrderId,
    trackingOrderId,
    refreshTick,
  ]);

  const effectiveOrg: Organization = remoteTenant?.org || {
    ...org,
    id: remoteMenu?.org_id || org.id,
    name: remoteMenu?.org_name || org.name,
    tenant_code: tokenTenantCode || remoteMenu?.tenant_code || org.tenant_code,
  };
  const effectiveTables = remoteTenant?.tables?.length ? remoteTenant.tables : tables;
  const matchedTable =
    effectiveTables.find(
      (t) => t.qr_token?.toLowerCase() === rawToken.toLowerCase()
    ) ||
    tables.find((t) => t.qr_token?.toLowerCase() === rawToken.toLowerCase()) ||
    effectiveTables.find(
      (t) => t.table_number?.toLowerCase() === parsedTableNumber.toLowerCase()
    );
  const effectiveOutlet: Outlet =
    (matchedTable?.outlet_id &&
      remoteTenant?.outlets?.find((o) => o.id === matchedTable.outlet_id)) ||
    remoteTenant?.outlets?.[0] ||
    activeOutlet;
  const table: DiningTable = matchedTable || {
    id: `tbl-perm-${rawToken || "1"}`,
    organization_id: effectiveOrg.id,
    outlet_id: effectiveOutlet.id,
    table_number: parsedTableNumber || "1",
    floor_name: "Main Floor",
    capacity: 4,
    status: "occupied",
    qr_token: rawToken || "table-1",
  };

  const allCategories =
    remoteMenu?.categories?.length
      ? remoteMenu.categories
      : remoteTenant?.categories?.length
      ? remoteTenant.categories
      : categories;
  const allMenuItems =
    remoteMenu?.menuItems?.length
      ? remoteMenu.menuItems
      : remoteTenant?.menuItems?.length
      ? remoteTenant.menuItems
      : menuItems;
  const primaryRemoteOutletId = remoteTenant?.outlets?.[0]?.id;
  const isTablePrimaryBranch =
    !primaryRemoteOutletId || effectiveOutlet.id === primaryRemoteOutletId;
  const effectiveCategories = allCategories.filter((c) =>
    c.outlet_id ? c.outlet_id === effectiveOutlet.id : isTablePrimaryBranch
  );
  const effectiveMenuItems = allMenuItems.filter((m) =>
    m.outlet_id ? m.outlet_id === effectiveOutlet.id : isTablePrimaryBranch
  );
  const effectiveAddons =
    remoteMenu?.addons?.length
      ? remoteMenu.addons
      : remoteTenant?.addons?.length
      ? remoteTenant.addons
      : addons;
  const baseCoupons = remoteTenant?.coupons?.length ? remoteTenant.coupons : coupons;
  const effectiveRecipes = remoteTenant?.recipes?.length ? remoteTenant.recipes : recipes;
  const effectiveIngredients = remoteTenant?.ingredients?.length
    ? remoteTenant.ingredients
    : ingredients;
  const effectiveGrowth = useMemo(
    () => mergeGrowthConfig(remoteTenant?.growthConfig || storeGrowthConfig),
    [remoteTenant?.growthConfig, storeGrowthConfig]
  );
  const effectiveNotifications = remoteTenant?.notifications?.length
    ? remoteTenant.notifications
    : notifications;

  // Guest-first entry + optional member profile hydration
  useEffect(() => {
    let cancelled = false;
    let savedPhone = "";
    let parsedLocal: {
      cart?: QrCartItem[];
      favorites?: string[];
      recentSearches?: string[];
      customer?: QrCustomerProfile;
      appliedCoupon?: string | null;
      pendingIdempKey?: string;
      dismissedRecIds?: string[];
    } | null = null;
    let alreadyReviewed = false;
    let vKey = "";

    try {
      const visitStorageKey = `findine_qr_visit_${rawToken || "default"}`;
      vKey = sessionStorage.getItem(visitStorageKey) || "";
      if (!vKey) {
        vKey = `vs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        sessionStorage.setItem(visitStorageKey, vKey);
      }
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        parsedLocal = JSON.parse(raw);
        if (parsedLocal?.customer?.phone) savedPhone = parsedLocal.customer.phone;
      }
      if (
        localStorage.getItem(`dineos_reviewed_org_${org.id}`) === "1" ||
        (savedPhone &&
          localStorage.getItem(
            `dineos_reviewed_phone_${savedPhone.replace(/\D/g, "").slice(-10)}`
          ) === "1")
      ) {
        alreadyReviewed = true;
      }
    } catch {
      // ignore
    }

    let savedNav: {
      screen?: QrScreen;
      confirmedOrderId?: string | null;
      trackingOrderId?: string | null;
      selectedProductId?: string | null;
    } | null = null;
    try {
      const rawNav = sessionStorage.getItem(navKey);
      if (rawNav) savedNav = JSON.parse(rawNav);
    } catch {
      // ignore
    }

    Promise.resolve().then(() => {
      if (cancelled) return;
      setVisitSessionKey(vKey);
      setRedirecting(false);
      setReviewGreed(loadReviewGreedConfig(org.id));
      if (parsedLocal) {
        if (Array.isArray(parsedLocal.cart)) setCart(parsedLocal.cart);
        if (Array.isArray(parsedLocal.favorites)) setFavorites(parsedLocal.favorites);
        if (Array.isArray(parsedLocal.recentSearches)) setRecentSearches(parsedLocal.recentSearches);
        if (parsedLocal.customer) setCustomer(parsedLocal.customer);
        if (parsedLocal.appliedCoupon) setAppliedCoupon(parsedLocal.appliedCoupon);
        if (parsedLocal.pendingIdempKey) setPendingIdempKey(parsedLocal.pendingIdempKey);
        if (Array.isArray(parsedLocal.dismissedRecIds)) {
          setDismissedRecIds(parsedLocal.dismissedRecIds);
        }
      }
      if (alreadyReviewed) setHasReviewed(true);
      if (savedNav?.confirmedOrderId) setConfirmedOrderId(savedNav.confirmedOrderId);
      if (savedNav?.trackingOrderId) setTrackingOrderId(savedNav.trackingOrderId);
      if (savedNav?.selectedProductId) setRestoredProductId(savedNav.selectedProductId);
      if (savedNav?.screen && savedNav.screen !== "welcome" && savedNav.screen !== "register") {
        setScreen(savedNav.screen);
      } else {
        setScreen("home");
      }
    });

    const sessionUrl = savedPhone
      ? `/api/qr/customer-session?phone=${encodeURIComponent(savedPhone)}`
      : "/api/qr/customer-session";
    fetch(sessionUrl)
      .then((r) => (r.ok ? r.json().catch(() => null) : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.registered && data?.customer) {
          setCustomer((prev) => ({
            ...prev,
            name: data.customer.name || prev.name,
            phone: data.customer.phone || prev.phone,
            email: data.customer.email || prev.email,
          }));
          if (data.customer.hasReviewed) {
            setHasReviewed(true);
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [storageKey, navKey, rawToken, org.id]);

  useEffect(() => {
    if (redirecting) return;
    try {
      sessionStorage.setItem(
        navKey,
        JSON.stringify({
          screen,
          confirmedOrderId,
          trackingOrderId,
          selectedProductId: selectedProduct?.id || restoredProductId || null,
        })
      );
    } catch {
      // ignore
    }
  }, [navKey, redirecting, screen, confirmedOrderId, trackingOrderId, selectedProduct?.id, restoredProductId]);

  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          cart,
          favorites,
          recentSearches,
          customer,
          appliedCoupon,
          pendingIdempKey,
          dismissedRecIds,
        })
      );
    } catch {
      // ignore
    }
  }, [
    storageKey,
    cart,
    favorites,
    recentSearches,
    customer,
    appliedCoupon,
    pendingIdempKey,
    dismissedRecIds,
  ]);

  const combinedOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of orders) map.set(o.id, o);
    if (remoteTenant?.orders) {
      for (const o of remoteTenant.orders) map.set(o.id, o);
    }
    if (remoteTenant?.sessionOrders) {
      for (const o of remoteTenant.sessionOrders) map.set(o.id, o);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [orders, remoteTenant]);

  const sesOrdersFromRemote = remoteTenant?.sessionOrders;
  const effOrgId = effectiveOrg.id;
  const curOrgId = org.id;
  const activeTableBill = remoteTenant?.activeBill || null;
  const activeTableSession = remoteTenant?.activeSession || null;
  const { orgOrders, tableSessionOrders } = useMemo(() => {
    const deviceIds = new Set<string>();
    if (typeof window !== "undefined") {
      try {
        const rawIds = localStorage.getItem(`findine_qr_orders_${rawToken}`);
        if (rawIds) {
          const parsed = JSON.parse(rawIds);
          if (Array.isArray(parsed)) {
            for (const x of parsed) deviceIds.add(String(x));
          }
        }
      } catch {
        // ignore
      }
    }
    if (confirmedOrderId) deviceIds.add(confirmedOrderId);
    if (trackingOrderId) deviceIds.add(trackingOrderId);
    const mine = combinedOrders.filter(
      (o) =>
        deviceIds.has(o.id) &&
        (o.organization_id === effOrgId || o.organization_id === curOrgId)
    );
    const map = new Map<string, Order>();
    for (const o of mine) map.set(o.id, o);
    if (sesOrdersFromRemote) {
      for (const o of sesOrdersFromRemote) map.set(o.id, o);
    }
    const merged = Array.from(map.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    return { orgOrders: mine, tableSessionOrders: merged };
  }, [
    rawToken,
    confirmedOrderId,
    trackingOrderId,
    combinedOrders,
    effOrgId,
    curOrgId,
    sesOrdersFromRemote,
  ]);
  const confirmedOrder =
    combinedOrders.find((o) => o.id === confirmedOrderId) || orgOrders[0];
  const trackedOrder =
    combinedOrders.find((o) => o.id === trackingOrderId) || orgOrders[0];

  const prevOrderStatusRef = useRef<Map<string, string>>(new Map());
  const readyChimedRef = useRef<Set<string>>(new Set());

  // Play phone notification sound when chef marks an active order ready / done
  useEffect(() => {
    const watched = tableSessionOrders.length > 0 ? tableSessionOrders : orgOrders;
    for (const o of watched) {
      const prev = prevOrderStatusRef.current.get(o.id);
      const isNowDone = o.status === "ready" || o.status === "served" || o.status === "completed";
      const wasInProgress = prev === "new" || prev === "accepted" || prev === "preparing";
      if (prev && wasInProgress && isNowDone && !readyChimedRef.current.has(o.id)) {
        readyChimedRef.current.add(o.id);
        playOrderReadyChime();
      }
      prevOrderStatusRef.current.set(o.id, o.status);
    }
  }, [tableSessionOrders, orgOrders]);

  const abVariant = useMemo(
    () => computeAbVariant(visitSessionKey || rawToken || "default", effectiveGrowth),
    [visitSessionKey, rawToken, effectiveGrowth]
  );

  const remoteBestsellerList = remoteTenant?.bestsellerIds;
  const effectiveBestsellerIds = useMemo(() => {
    if (Array.isArray(remoteBestsellerList) && remoteBestsellerList.length > 0) {
      return new Set(remoteBestsellerList);
    }
    return computeRealBestsellers(
      effectiveMenuItems,
      combinedOrders,
      effectiveGrowth.pinned_bestseller_ids
    ).bestsellerIds;
  }, [
    remoteBestsellerList,
    effectiveMenuItems,
    combinedOrders,
    effectiveGrowth.pinned_bestseller_ids,
  ]);

  const resolvedBundles = useMemo(
    () =>
      resolveEligibleBundles({
        bundles: effectiveGrowth.bundles,
        menuItems: effectiveMenuItems,
        recipes: effectiveRecipes,
        ingredients: effectiveIngredients,
        timeWindows: effectiveGrowth.time_windows,
      }),
    [
      effectiveGrowth.bundles,
      effectiveGrowth.time_windows,
      effectiveMenuItems,
      effectiveRecipes,
      effectiveIngredients,
    ]
  );

  const smartRecommendations = useMemo(
    () =>
      computeSmartRecommendations({
        menuItems: effectiveMenuItems,
        categories: effectiveCategories,
        orders: combinedOrders,
        recipes: effectiveRecipes,
        ingredients: effectiveIngredients,
        growthConfig: effectiveGrowth,
        cartItemIds: cart.map((c) => c.menu_item_id),
        sessionOrderIds: tableSessionOrders.flatMap((o) =>
          (o.items || []).map((it) => it.menu_item_id)
        ),
        dismissedIds: dismissedRecIds,
        abVariant,
      }),
    [
      effectiveMenuItems,
      effectiveCategories,
      combinedOrders,
      effectiveRecipes,
      effectiveIngredients,
      effectiveGrowth,
      cart,
      tableSessionOrders,
      dismissedRecIds,
      abVariant,
    ]
  );

  const activeEffectiveTc =
    tokenTenantCode || remoteMenu?.tenant_code || effectiveOrg.tenant_code || "";
  const isInvalidOrExpiredQr = Boolean(remoteTenant?.invalidQr || remoteTenant?.qrErrorReason);

  const logFunnelEvent = (
    eventType: QrFunnelEventType,
    opts?: {
      item?: MenuItem;
      bundleId?: string;
      ruleId?: string;
      orderId?: string;
      addonCount?: number;
      revenueAmount?: number;
      dedupSuffix?: string;
    }
  ) => {
    if (!visitSessionKey || isInvalidOrExpiredQr) return;
    if (!activeEffectiveTc || activeEffectiveTc === "FN-000000") return;
    const dedupKey = `${visitSessionKey}:${eventType}:${opts?.dedupSuffix || opts?.item?.id || opts?.bundleId || opts?.orderId || "once"}`;
    if (loggedDedupRef.current.has(dedupKey)) return;
    loggedDedupRef.current.add(dedupKey);

    fetch("/api/qr/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenant_code: activeEffectiveTc,
        qr_token: rawToken,
        event: {
          organization_id: effectiveOrg.id,
          outlet_id: effectiveOutlet.id,
          table_id: table.id,
          table_number: table.table_number,
          session_key: visitSessionKey,
          table_session_id: activeTableSession?.id || null,
          order_id: opts?.orderId || null,
          event_type: eventType,
          item_id: opts?.item?.id || null,
          item_name: opts?.item?.name || null,
          bundle_id: opts?.bundleId || null,
          rule_id: opts?.ruleId || null,
          is_beverage: opts?.item ? isBeverageItem(opts.item, effectiveCategories) : false,
          is_dessert: opts?.item ? isDessertItem(opts.item, effectiveCategories) : false,
          addon_count: opts?.addonCount || 0,
          revenue_amount: opts?.revenueAmount || 0,
          ab_variant: abVariant,
          dedup_key: dedupKey,
        },
      }),
    }).catch(() => {});
  };

  // Emit deduplicated qr_scan & menu_view telemetry cleanly once per visit
  useEffect(() => {
    if (redirecting || isInvalidOrExpiredQr || !visitSessionKey) return;
    if (!activeEffectiveTc || activeEffectiveTc === "FN-000000") return;
    const emitOnce = (type: QrFunnelEventType) => {
      const dk = `${visitSessionKey}:${type}:entry`;
      if (loggedDedupRef.current.has(dk)) return;
      loggedDedupRef.current.add(dk);
      fetch("/api/qr/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant_code: activeEffectiveTc,
          qr_token: rawToken,
          event: {
            organization_id: effOrgId,
            outlet_id: effectiveOutlet.id,
            table_id: table.id,
            table_number: table.table_number,
            session_key: visitSessionKey,
            ab_variant: abVariant,
            event_type: type,
            dedup_key: dk,
          },
        }),
      }).catch(() => {});
    };
    emitOnce("qr_scan");
    emitOnce("menu_view");
  }, [
    redirecting,
    isInvalidOrExpiredQr,
    visitSessionKey,
    activeEffectiveTc,
    rawToken,
    effOrgId,
    effectiveOutlet.id,
    table.id,
    table.table_number,
    abVariant,
  ]);

  // Detect real-time menu availability, stockout, and price changes against existing cart items
  // WITHOUT silently removing items from the customer's cart.
  const cartSyncIssues = useMemo(() => {
    const unavailable: { key: string; name: string; reason: string }[] = [];
    const priceChanged: {
      key: string;
      name: string;
      oldPrice: number;
      newPrice: number;
    }[] = [];

    if (!remoteMenu?.menuItems?.length && !remoteTenant?.menuItems?.length) {
      return { unavailable, priceChanged };
    }

    for (const line of cart) {
      const m = effectiveMenuItems.find((x) => x.id === line.menu_item_id);
      if (!m || !m.is_available) {
        unavailable.push({
          key: line.key,
          name: line.name,
          reason: "Item is currently unavailable",
        });
        continue;
      }
      const stockCheck = validateOrderInventory({
        orderItems: [{ menu_item_id: line.menu_item_id, name: line.name, quantity: line.quantity }],
        menuItems: effectiveMenuItems,
        recipes: effectiveRecipes,
        ingredients: effectiveIngredients,
      });
      if (!stockCheck.ok) {
        unavailable.push({
          key: line.key,
          name: line.name,
          reason: stockCheck.reason || "Out of stock",
        });
        continue;
      }
      if (!line.key.includes("_bundle_")) {
        let liveUnit = Number(m.price || 0);
        if (line.variant_name && Array.isArray(m.variants)) {
          const v = m.variants.find((vr) => vr.name === line.variant_name);
          if (v) liveUnit += Number(v.price_delta || 0);
        }
        if (Array.isArray(line.addons)) {
          for (const a of line.addons) {
            const matchedA = effectiveAddons.find((ad) => ad.id === a.id || ad.name === a.name);
            liveUnit += matchedA ? Number(matchedA.price || 0) : Number(a.price || 0);
          }
        }
        const roundedLive = Number(liveUnit.toFixed(2));
        if (Math.abs(roundedLive - line.unit_price) >= 0.01) {
          priceChanged.push({
            key: line.key,
            name: line.name,
            oldPrice: line.unit_price,
            newPrice: roundedLive,
          });
        }
      }
    }

    return { unavailable, priceChanged };
  }, [
    cart,
    effectiveMenuItems,
    effectiveAddons,
    effectiveRecipes,
    effectiveIngredients,
    remoteMenu?.menuItems,
    remoteTenant?.menuItems,
  ]);

  if (redirecting) {
    return null;
  }

  if (remoteTenant?.restaurantRestricted) {
    return (
      <div
        className="min-h-dvh w-full bg-[#F8F6F0] text-[#27332B] flex flex-col items-center justify-center p-6 text-center sm:max-w-md sm:mx-auto"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        <div className="rounded-3xl bg-white border border-[#EAE7DE] p-7 space-y-3 shadow-sm max-w-sm">
          <div className="text-lg font-bold text-[#214A35]">
            {remoteTenant.restrictionTitle || "Ordering Temporarily Paused"}
          </div>
          <p className="text-xs text-[#27332B]/70 leading-relaxed">
            {remoteTenant.restrictionMessage ||
              `Online QR ordering is currently unavailable for ${effectiveOrg.name}. Please ask our staff for assistance.`}
          </p>
          <button
            onClick={() => setRefreshTick((t) => t + 1)}
            className="w-full py-2.5 rounded-xl bg-[#214A35] text-white text-xs font-bold"
          >
            Refresh Status
          </button>
        </div>
      </div>
    );
  }

  if (isInvalidOrExpiredQr) {
    const reason = remoteTenant?.qrErrorReason;
    const title =
      reason === "expired"
        ? "Table QR Expired"
        : reason === "disabled"
        ? "Table QR Temporarily Paused"
        : "Unrecognized Table QR";
    const desc =
      reason === "expired"
        ? `This QR code for Table ${table.table_number} has expired. Please scan the updated QR card on your table or ask our staff.`
        : reason === "disabled"
        ? `Ordering on this table QR is temporarily paused at ${effectiveOrg.name}. Please speak with our team for assistance.`
        : `This table QR code could not be matched to an active dining table at ${effectiveOrg.name}. Please scan the table tent QR again or ask our staff.`;
    return (
      <div
        className="min-h-dvh w-full bg-[#F8F6F0] text-[#27332B] flex flex-col items-center justify-center p-6 text-center sm:max-w-md sm:mx-auto"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        <div className="rounded-3xl bg-white border border-[#EAE7DE] p-7 space-y-3 shadow-sm max-w-sm">
          <div className="text-lg font-bold text-[#214A35]">{title}</div>
          <p className="text-xs text-[#27332B]/70 leading-relaxed">{desc}</p>
          <button
            onClick={() => setRefreshTick((t) => t + 1)}
            className="w-full py-2.5 rounded-xl bg-[#214A35] text-white text-xs font-bold"
          >
            Retry Lookup
          </button>
        </div>
      </div>
    );
  }

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartSubtotal = cart.reduce((s, c) => s + c.unit_price * c.quantity, 0);

  const reviewRewardCoupon: Coupon | null =
    hasReviewed && reviewGreed.enabled
      ? {
          id: "review-greed-reward",
          organization_id: effectiveOrg.id,
          code: reviewGreed.coupon_code.toUpperCase(),
          discount_type: reviewGreed.discount_type,
          discount_value: reviewGreed.discount_value,
          min_order_amount: reviewGreed.min_order_amount,
          is_active: true,
          used_count: 0,
        }
      : null;

  const effectiveCoupons: Coupon[] = reviewRewardCoupon
    ? [
        reviewRewardCoupon,
        ...baseCoupons.filter(
          (c) => c.code.toUpperCase() !== reviewRewardCoupon.code.toUpperCase()
        ),
      ]
    : baseCoupons;

  const cpn = effectiveCoupons.find((c) => c.code === appliedCoupon && c.is_active);
  const discount = computeCouponDiscount(cartSubtotal, cpn);

  const handleAddOrUpdateCart = (line: QrCartItem) => {
    setCart((prev) => {
      if (editingCartLine) {
        return prev.map((c) => (c.key === editingCartLine.key ? line : c));
      }
      const existing = prev.find((c) => c.key === line.key);
      if (existing) {
        return prev.map((c) =>
          c.key === line.key ? { ...c, quantity: c.quantity + line.quantity } : c
        );
      }
      return [...prev, line];
    });
    const matchedMenu = effectiveMenuItems.find((m) => m.id === line.menu_item_id);
    eventSeqRef.current += 1;
    logFunnelEvent("add_to_cart", {
      item: matchedMenu,
      addonCount: line.addons?.length || 0,
      dedupSuffix: `${line.menu_item_id}_${eventSeqRef.current}`,
    });
    setEditingCartLine(null);
    setScreen("home");
  };

  const handleQuickAdd = (item: MenuItem) => {
    handleAddOrUpdateCart({
      key: `${item.id}_std`,
      menu_item_id: item.id,
      name: item.name,
      image_url: item.image_url,
      veg_type: item.veg_type,
      base_price: item.price,
      unit_price: item.price,
      quantity: 1,
      addons: [],
    });
  };

  const handleAddBundle = (rb: ResolvedMealBundle) => {
    const indivP = toPaise(rb.individualTotal);
    const bundleP = toPaise(rb.bundle.bundle_price);
    const ratio = indivP > 0 && bundleP > 0 ? bundleP / indivP : 1;
    let allocatedP = 0;

    setCart((prev) => {
      const next = [...prev];
      rb.items.forEach((m, idx) => {
        const isLast = idx === rb.items.length - 1;
        const unitP = isLast
          ? Math.max(0, bundleP - allocatedP)
          : Math.round(toPaise(m.price) * ratio);
        allocatedP += unitP;
        const discountedUnit = fromPaise(unitP);
        const key = `${m.id}_bundle_${rb.bundle.id}`;
        const existingIdx = next.findIndex((x) => x.key === key);
        if (existingIdx >= 0) {
          next[existingIdx] = {
            ...next[existingIdx],
            quantity: next[existingIdx].quantity + 1,
          };
        } else {
          next.push({
            key,
            menu_item_id: m.id,
            name: m.name,
            image_url: m.image_url,
            veg_type: m.veg_type,
            base_price: m.price,
            unit_price: discountedUnit,
            quantity: 1,
            variant_name: rb.bundle.name,
            addons: [],
          });
        }
      });
      return next;
    });

    eventSeqRef.current += 1;
    logFunnelEvent("bundle_accepted", {
      bundleId: rb.bundle.id,
      dedupSuffix: `${rb.bundle.id}_${eventSeqRef.current}`,
    });
    setScreen("cart");
  };

  const handlePlaceOrder = async (method: PaymentMethod = "cash", paymentTxId?: string) => {
    if (cart.length === 0 || submittingOrder) return;
    if (
      cartSyncIssues.unavailable.length > 0 ||
      cartSyncIssues.priceChanged.length > 0
    ) {
      setScreen("cart");
      return;
    }
    setSubmittingOrder(true);
    try {
      const now = new Date().toISOString();
      const idempKey = pendingIdempKey || nextClientId("qridemp");
      if (!pendingIdempKey) setPendingIdempKey(idempKey);

      const orderId = nextClientId("ord");
      const totals = computeOrderTotals({
        items: cart.map((c) => ({ unit_price: c.unit_price, quantity: c.quantity })),
        discountAmount: discount,
        taxInclusive: effectiveOutlet.tax_inclusive,
        cgstRate: effectiveOutlet.cgst_rate,
        sgstRate: effectiveOutlet.sgst_rate,
      });

      const ord: Order = {
        id: orderId,
        organization_id: effectiveOrg.id,
        outlet_id: effectiveOutlet.id,
        order_number: "AUTO",
        invoice_number: "",
        source: "qr",
        order_type: orderType,
        table_id: orderType === "dine_in" ? table.id : null,
        table_number: orderType === "dine_in" ? table.table_number : null,
        customer_id: null,
        customer_name:
          orderType === "dine_in"
            ? customer.name.trim()
              ? `Table ${table.table_number} • ${customer.name.trim()}`
              : `Table ${table.table_number}`
            : customer.name.trim() || "Takeaway Guest",
        status: "accepted",
        subtotal: totals.subtotal,
        discount_amount: totals.discount_amount,
        coupon_code: appliedCoupon,
        cgst_amount: totals.cgst_amount,
        sgst_amount: totals.sgst_amount,
        igst_amount: totals.igst_amount,
        total_amount: totals.total_amount,
        payment_status: paymentTxId && method === "upi" ? "paid" : "unpaid",
        payment_method: method,
        payment_transaction_id: paymentTxId || null,
        special_instructions: customer.order_notes || undefined,
        is_held: false,
        idempotency_key: idempKey,
        items: cart.map((c, idx) => ({
          id: `${orderId}-item-${idx}`,
          order_id: orderId,
          menu_item_id: c.menu_item_id,
          name: c.name,
          quantity: c.quantity,
          unit_price: c.unit_price,
          variant_name: c.variant_name,
          addons: c.addons,
          special_instructions: c.special_instructions,
          kot_status: "pending",
          total_price: c.unit_price * c.quantity,
        })),
        created_at: now,
        updated_at: now,
      };

      let res = await fetch("/api/orders/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qr_token: rawToken,
          tenant_code:
            tokenTenantCode ||
            remoteMenu?.tenant_code ||
            effectiveOrg.tenant_code ||
            "",
          expected_bill_id:
            orderType === "dine_in" ? remoteTenant?.activeBill?.id || null : null,
          order: ord,
        }),
      });
      if (res.status === 409) {
        // Automatically retry once without stale bill_id so a single click always succeeds
        res = await fetch("/api/orders/live", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qr_token: rawToken,
            tenant_code:
              tokenTenantCode ||
              remoteMenu?.tenant_code ||
              effectiveOrg.tenant_code ||
              "",
            expected_bill_id: null,
            order: ord,
          }),
        });
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        alert(json?.error || "Could not send order to kitchen. Please try again.");
        return;
      }
      if (json.order) {
        Object.assign(ord, json.order);
      } else {
        ord.order_number = json.order_number || "QR-0001";
        ord.invoice_number = json.invoice_number || "";
        if (typeof json.total_amount === "number") ord.total_amount = json.total_amount;
      }

      // Save this order ID on this device too
      try {
        const key = `findine_qr_orders_${rawToken}`;
        const prevIds = JSON.parse(localStorage.getItem(key) || "[]");
        const nextIds = [
          ord.id,
          ...(Array.isArray(prevIds) ? prevIds : []).filter((x: string) => x !== ord.id),
        ].slice(0, 50);
        localStorage.setItem(key, JSON.stringify(nextIds));
      } catch {
        // ignore
      }

      if (customer.name.trim() && customer.phone.trim()) {
        fetch("/api/qr/customer-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: customer.name.trim(),
            phone: customer.phone.trim(),
            email: customer.email?.trim() || undefined,
            orgId: effectiveOrg.id,
            tenantCode:
              tokenTenantCode ||
              remoteMenu?.tenant_code ||
              effectiveOrg.tenant_code ||
              "",
          }),
        }).catch(() => {});
        addCustomer({ name: customer.name.trim(), phone: customer.phone.trim(), tags: ["QR Guest"] });
      }

      setRemoteTenant((prev) =>
        prev
          ? {
              ...prev,
              activeSession: json.session !== undefined ? json.session : prev.activeSession,
              activeBill: json.bill !== undefined ? json.bill : prev.activeBill,
              sessionOrders: [
                ord,
                ...(prev.sessionOrders || []).filter((x) => x.id !== ord.id),
              ],
              orders: [ord, ...(prev.orders || []).filter((x) => x.id !== ord.id)],
            }
          : prev
      );
      setConfirmedOrderId(ord.id);
      setTrackingOrderId(ord.id);
      setCart([]);
      setAppliedCoupon(null);
      setPendingIdempKey("");
      setRefreshTick((t) => t + 1);
      logFunnelEvent("order_confirmed", {
        orderId: ord.id,
        revenueAmount: ord.total_amount,
        dedupSuffix: ord.id,
      });
      setScreen("confirmation");
    } catch {
      alert("Network error while sending order. Your cart is safe — please try again.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleReorder = (ord: Order) => {
    const validLines: QrCartItem[] = [];
    for (const it of ord.items) {
      const m = effectiveMenuItems.find((x) => x.id === it.menu_item_id && x.is_available);
      if (!m) continue;
      let unitPrice = m.price;
      if (it.variant_name && Array.isArray(m.variants)) {
        const vr = m.variants.find((v) => v.name === it.variant_name);
        if (vr) unitPrice += vr.price_delta;
      }
      if (Array.isArray(it.addons)) {
        unitPrice += it.addons.reduce((s, a) => s + (Number(a.price) || 0), 0);
      }
      const lineKey = `${m.id}__${it.variant_name || ""}__${(it.addons || []).map((a) => a.name).sort().join(",")}`;
      validLines.push({
        key: lineKey,
        menu_item_id: m.id,
        name: m.name,
        image_url: m.image_url,
        veg_type: m.veg_type,
        base_price: m.price,
        unit_price: Number(unitPrice.toFixed(2)),
        quantity: it.quantity,
        variant_name: it.variant_name,
        addons: it.addons || [],
        special_instructions: it.special_instructions,
      });
    }
    if (validLines.length > 0) {
      setCart((prev) => {
        const next = [...prev];
        for (const line of validLines) {
          const idx = next.findIndex((x) => x.key === line.key);
          if (idx >= 0) next[idx] = { ...next[idx], quantity: next[idx].quantity + line.quantity };
          else next.push(line);
        }
        return next;
      });
      setScreen("cart");
    }
  };

  const handleCancel = () => {
    setCart([]);
    setScreen("welcome");
    router.push("/");
  };

  const checkoutTotals = computeOrderTotals({
    items: cart.map((c) => ({ unit_price: c.unit_price, quantity: c.quantity })),
    discountAmount: discount,
    taxInclusive: effectiveOutlet.tax_inclusive,
    cgstRate: effectiveOutlet.cgst_rate,
    sgstRate: effectiveOutlet.sgst_rate,
  });

  return (
    <QrShell
      restaurantName={effectiveOrg.name}
      logoUrl={effectiveOrg.logo_url}
      tableNumber={table.table_number}
      screen={screen}
      onNavigate={(nextScreen) => {
        if (nextScreen === "cart" && smartRecommendations.length > 0) {
          for (const rec of smartRecommendations) {
            logFunnelEvent("recommendation_shown", {
              item: rec.item,
              ruleId: rec.ruleId,
              dedupSuffix: `shown_${rec.item.id}`,
            });
          }
        }
        setScreen(nextScreen);
      }}
      onCancel={handleCancel}
      cartCount={cartCount}
      cartSubtotal={cartSubtotal}
      activeBill={activeTableBill}
      theme={effectiveGrowth.theme}
      isGuest={!customer.phone?.trim()}
    >
      {screen !== "welcome" &&
        screen !== "register" &&
        (cartSyncIssues.unavailable.length > 0 ||
          cartSyncIssues.priceChanged.length > 0) && (
          <div className="mx-3 mt-3 rounded-2xl border border-[#E9A23B]/60 bg-[#FFF8EB] p-3.5 space-y-2 shadow-sm">
            <div className="text-xs font-bold text-[#74480A]">
              Menu Updated Live — Action Needed for Your Cart
            </div>
            {cartSyncIssues.unavailable.map((u) => (
              <div
                key={u.key}
                className="flex items-center justify-between gap-2 text-[11px] text-[#875814] bg-white/80 rounded-xl px-2.5 py-2 border border-[#E9A23B]/30"
              >
                <span>
                  <strong>{u.name}</strong> ({u.reason})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCart((prev) => prev.filter((c) => c.key !== u.key))
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#214A35] text-white font-semibold shrink-0"
                >
                  Remove
                </button>
              </div>
            ))}
            {cartSyncIssues.priceChanged.map((p) => (
              <div
                key={p.key}
                className="flex items-center justify-between gap-2 text-[11px] text-[#875814] bg-white/80 rounded-xl px-2.5 py-2 border border-[#E9A23B]/30"
              >
                <span>
                  <strong>{p.name}</strong> price updated: ₹{p.oldPrice.toFixed(2)} →{" "}
                  <strong>₹{p.newPrice.toFixed(2)}</strong>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) =>
                        prev.map((c) =>
                          c.key === p.key ? { ...c, unit_price: p.newPrice } : c
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#214A35] text-white font-semibold"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) => prev.filter((c) => c.key !== p.key))
                    }
                    className="px-2 py-1 rounded-lg border border-[#E9A23B]/40 text-[#74480A] font-semibold"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      <AnimatePresence mode="wait">
        <div key={screen} className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {screen === "register" && (
            <QrRegisterScreen
              org={effectiveOrg}
              tableNumber={table.table_number}
              onSkipGuest={() => setScreen("home")}
              onRegister={async (name, phone, email) => {
                setCustomer((prev) => ({ ...prev, name, phone, email }));
                addCustomer({ name, phone, email, tags: ["QR Member"] });
                try {
                  await fetch("/api/qr/customer-session", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      name,
                      phone,
                      email,
                      orgId: effectiveOrg.id,
                      tenantCode:
                        tokenTenantCode ||
                        remoteMenu?.tenant_code ||
                        effectiveOrg.tenant_code ||
                        "",
                    }),
                  });
                } catch {
                  // ignore
                }
                setScreen("home");
              }}
            />
          )}

          {screen === "welcome" && (
            <WelcomeScreen
              org={effectiveOrg}
              outlet={effectiveOutlet}
              tableNumber={table.table_number}
              reviewCount={localReviews.length}
              onOrderNow={() => {
                try {
                  localStorage.setItem(enteredKey, "1");
                } catch {
                  // ignore
                }
                setScreen("home");
              }}
              onCancel={handleCancel}
            />
          )}

          {screen === "home" && (
            <HomeMenuScreen
              org={effectiveOrg}
              outlet={effectiveOutlet}
              tableNumber={table.table_number}
              orderType={orderType}
              categories={effectiveCategories}
              menuItems={effectiveMenuItems}
              favorites={favorites}
              activeBill={activeTableBill}
              theme={effectiveGrowth.theme}
              bestsellerIds={effectiveBestsellerIds}
              recipes={effectiveRecipes}
              ingredients={effectiveIngredients}
              growthConfig={effectiveGrowth}
              sessionOrders={tableSessionOrders}
              resolvedBundles={resolvedBundles}
              showBundlesOnHome={
                !effectiveGrowth.ab_test.enabled ||
                abVariant === "A" ||
                effectiveGrowth.ab_test.variant_b_show_bundles_on_home
              }
              onAddBundle={handleAddBundle}
              onToggleFavorite={(id) =>
                setFavorites((p) =>
                  p.includes(id) ? p.filter((x) => x !== id) : [...p, id]
                )
              }
              onSelectProduct={(item) => {
                setSelectedProduct(item);
                setEditingCartLine(null);
                logFunnelEvent("product_view", { item, dedupSuffix: `pv_${item.id}` });
                setScreen("product");
              }}
              onQuickAdd={handleQuickAdd}
              onNavigate={setScreen}
            />
          )}

          {screen === "search" && (
            <SearchScreen
              menuItems={effectiveMenuItems}
              recentSearches={recentSearches}
              onSaveSearch={(q) =>
                setRecentSearches((p) =>
                  [q, ...p.filter((x) => x !== q)].slice(0, 5)
                )
              }
              onSelectProduct={(item) => {
                setSelectedProduct(item);
                setEditingCartLine(null);
                logFunnelEvent("product_view", { item, dedupSuffix: `pv_${item.id}` });
                setScreen("product");
              }}
            />
          )}

          {screen === "product" && selectedProduct && (
            <ProductDetailScreen
              item={selectedProduct}
              addons={effectiveAddons}
              recipes={effectiveRecipes}
              ingredients={effectiveIngredients}
              initialCartItem={editingCartLine}
              onAddToCart={handleAddOrUpdateCart}
            />
          )}

          {screen === "cart" && (
            <CartScreen
              org={effectiveOrg}
              outlet={effectiveOutlet}
              tableNumber={table.table_number}
              orderType={orderType}
              orderNotes={customer.order_notes}
              cart={cart}
              coupons={effectiveCoupons}
              appliedCoupon={appliedCoupon}
              menuItems={effectiveMenuItems}
              recommendations={smartRecommendations}
              onAcceptRecommendation={(rec: SmartRecommendation) => {
                logFunnelEvent("recommendation_accepted", {
                  item: rec.item,
                  ruleId: rec.ruleId,
                  dedupSuffix: `acc_${rec.item.id}`,
                });
                handleQuickAdd(rec.item);
                setScreen("cart");
              }}
              onDismissRecommendation={(rec: SmartRecommendation) => {
                logFunnelEvent("recommendation_rejected", {
                  item: rec.item,
                  ruleId: rec.ruleId,
                  dedupSuffix: `rej_${rec.item.id}`,
                });
                setDismissedRecIds((prev) =>
                  prev.includes(rec.item.id) ? prev : [...prev, rec.item.id]
                );
              }}
              onSelectOrderType={(t) =>
                setOrderType(t === "delivery" ? "takeaway" : t)
              }
              onChangeOrderNotes={(notes) =>
                setCustomer((prev) => ({ ...prev, order_notes: notes }))
              }
              onUpdateQty={(key, delta) =>
                setCart((prev) =>
                  prev
                    .map((c) =>
                      c.key === key ? { ...c, quantity: c.quantity + delta } : c
                    )
                    .filter((c) => c.quantity > 0)
                )
              }
              onRemove={(key) => setCart((p) => p.filter((c) => c.key !== key))}
              onEditItem={(line) => {
                const m = effectiveMenuItems.find((x) => x.id === line.menu_item_id);
                if (m) {
                  setSelectedProduct(m);
                  setEditingCartLine(line);
                  setScreen("product");
                }
              }}
              onQuickAdd={handleQuickAdd}
              onApplyCoupon={setAppliedCoupon}
              onProceedCheckout={() => {
                eventSeqRef.current += 1;
                logFunnelEvent("checkout_start", {
                  dedupSuffix: `chk_${cart.length}_${eventSeqRef.current}`,
                });
                setScreen("payment");
              }}
              onPlaceOrder={() => handlePlaceOrder("cash")}
              onNavigate={setScreen}
            />
          )}

          {screen === "payment" && (
            <PaymentScreen
              subtotal={checkoutTotals.subtotal}
              discount={checkoutTotals.discount_amount}
              cgst={checkoutTotals.cgst_amount}
              sgst={checkoutTotals.sgst_amount}
              total={checkoutTotals.total_amount}
              tableNumber={table.table_number}
              orderType={orderType}
              orgId={effectiveOrg.id}
              tenantCode={activeEffectiveTc}
              qrToken={rawToken}
              customer={customer}
              onSaveCustomer={setCustomer}
              theme={effectiveGrowth.theme}
              idempotencyKey={
                pendingIdempKey ||
                `${visitSessionKey}_${cart.map((c) => c.key).join("_")}`
              }
              onLogEvent={(ev) => {
                eventSeqRef.current += 1;
                logFunnelEvent(ev, { dedupSuffix: `${ev}_${eventSeqRef.current}` });
              }}
              onPlaceOrder={(method, txId) => handlePlaceOrder(method, txId)}
            />
          )}

          {screen === "checkout_type" && (
            <OrderTypeScreen
              orderType={orderType}
              tableNumber={table.table_number}
              onSelectOrderType={(t) =>
                setOrderType(t === "delivery" ? "takeaway" : t)
              }
              onNext={() => setScreen("cart")}
            />
          )}

          {screen === "checkout_customer" && (
            <CustomerInfoScreen
              customer={customer}
              tableNumber={table.table_number}
              orderType={orderType}
              onSaveCustomer={setCustomer}
              onNext={() => handlePlaceOrder("cash")}
            />
          )}

          {screen === "coupons" && (
            <CouponsScreen
              coupons={effectiveCoupons}
              subtotal={cartSubtotal}
              appliedCoupon={appliedCoupon}
              reviewOffer={hasReviewed && reviewGreed.enabled ? reviewGreed : null}
              onApply={setAppliedCoupon}
              onBack={() => setScreen("cart")}
            />
          )}

          {screen === "confirmation" && confirmedOrder && (
            <ConfirmationScreen
              order={confirmedOrder}
              bill={activeTableBill}
              restaurantName={effectiveOrg.name}
              onDownloadBill={() =>
                activeTableBill
                  ? downloadConsolidatedBill(
                      activeTableBill,
                      tableSessionOrders.filter((o) => o.bill_id === activeTableBill.id || !o.bill_id),
                      effectiveOrg,
                      effectiveOutlet
                    )
                  : downloadOrderInvoice(confirmedOrder, effectiveOrg, effectiveOutlet)
              }
              onViewBill={() => setScreen("table_bill")}
              onTrack={() => setScreen("tracking")}
              onBackHome={() => setScreen("home")}
            />
          )}

          {screen === "tracking" && (
            <TrackingScreen
              order={trackedOrder}
              restaurantName={effectiveOrg.name}
              onHelp={() => setScreen("help")}
            />
          )}

          {screen === "history" && (
            <OrderHistoryScreen
              orders={tableSessionOrders.length > 0 ? tableSessionOrders : orgOrders}
              activeBill={activeTableBill}
              menuItems={effectiveMenuItems}
              onTrack={(id) => {
                setTrackingOrderId(id);
                setScreen("tracking");
              }}
              onReorder={handleReorder}
              onViewTableBill={() => setScreen("table_bill")}
            />
          )}

          {screen === "table_bill" && (
            <TableBillScreen
              tableNumber={table.table_number}
              session={activeTableSession}
              bill={activeTableBill}
              sessionOrders={tableSessionOrders.filter(
                (o) => !activeTableBill || o.bill_id === activeTableBill.id
              )}
              onOrderMore={() => setScreen("home")}
              onTrackOrder={(id) => {
                setTrackingOrderId(id);
                setScreen("tracking");
              }}
              onDownloadBill={() => {
                if (activeTableBill) {
                  downloadConsolidatedBill(
                    activeTableBill,
                    tableSessionOrders.filter((o) => o.bill_id === activeTableBill.id),
                    effectiveOrg,
                    effectiveOutlet
                  );
                } else if (confirmedOrder) {
                  downloadOrderInvoice(confirmedOrder, effectiveOrg, effectiveOutlet);
                }
              }}
              onRequestHelp={() => setScreen("help")}
            />
          )}

          {screen === "profile" && (
            <ProfileScreen
              customer={customer}
              favoritesCount={favorites.length}
              onSave={setCustomer}
              onNavigate={setScreen}
            />
          )}

          {screen === "notifications" && (
            <NotificationsScreen notifications={effectiveNotifications} org={effectiveOrg} />
          )}

          {screen === "info" && (
            <RestaurantInfoScreen org={effectiveOrg} outlet={effectiveOutlet} />
          )}

          {screen === "reviews" && (
            <ReviewsFeedbackScreen
              reviews={localReviews}
              onSubmitReview={(rating, comment) =>
                setLocalReviews((prev) => [
                  {
                    id: `rev-${Date.now()}`,
                    organization_id: effectiveOrg.id,
                    customer_name: customer.name || "Guest",
                    rating,
                    comment,
                    created_at: new Date().toISOString(),
                  },
                  ...prev,
                ])
              }
            />
          )}

          {screen === "help" && <HelpSupportScreen />}
        </div>
      </AnimatePresence>
    </QrShell>
  );
}

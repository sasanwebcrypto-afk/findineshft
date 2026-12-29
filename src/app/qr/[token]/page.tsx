"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useDineos } from "@/lib/store";
import {
  DEFAULT_REVIEW_GREED,
  loadReviewGreedConfig,
  type ReviewGreedConfig,
} from "@/lib/reviewGreed";
import type {
  Coupon,
  MenuItem,
  Order,
  Organization,
  Outlet,
  PaymentMethod,
  DiningTable,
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
    createOrder,
    markOrderPaid,
    addCustomer,
  } = useDineos();

  const rawToken = decodeURIComponent(params?.token || "");
  const { tenantCode: tokenTenantCode, tableNumber: parsedTableNumber } = parseTokenMeta(rawToken);

  const storageKey = `dineos_qr_session_${params?.token || "default"}`;
  const enteredKey = `dineos_qr_entered_${params?.token || "default"}`;

  const [screen, setScreen] = useState<QrScreen>("register");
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
    org?: Organization;
    outlets?: Outlet[];
    tables?: DiningTable[];
    categories?: typeof categories;
    menuItems?: typeof menuItems;
    addons?: typeof addons;
    coupons?: Coupon[];
    orders?: Order[];
    notifications?: typeof notifications;
  } | null>(null);

  const menuEtagRef = useRef<string>("");
  const tenantEtagRef = useRef<string>("");
  const hasMenuRef = useRef(false);
  const isTrackingActive = screen === "tracking" || screen === "confirmation";

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const loadMenu = (includeMenu = true) => {
      if (inFlight || cancelled) return;
      inFlight = true;
      const effectiveTc =
        tokenTenantCode || (org?.tenant_code !== "FN-000000" ? org?.tenant_code : "");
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

      if (effectiveTc) {
        reqs.push(
          fetch(`/api/tenant-state?tenant_code=${encodeURIComponent(effectiveTc)}`, {
            cache: "no-store",
            headers: tenantEtagRef.current
              ? { "If-None-Match": tenantEtagRef.current }
              : undefined,
          })
            .then(async (r) => {
              if (r.status === 304) return null;
              const et = r.headers.get("etag");
              if (et) tenantEtagRef.current = et;
              return r.ok ? r.json().catch(() => null) : null;
            })
            .then((d) => {
              if (!cancelled && d?.found && d?.state?.org?.id) {
                setRemoteTenant({
                  org: d.state.org,
                  outlets: d.state.outlets,
                  tables: d.state.tables,
                  categories: d.state.categories,
                  menuItems: d.state.menuItems,
                  addons: d.state.addons,
                  coupons: d.state.coupons,
                  orders: Array.isArray(d.state.orders) ? d.state.orders : undefined,
                  notifications: Array.isArray(d.state.notifications)
                    ? d.state.notifications
                    : undefined,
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
    const pollMs = isTrackingActive ? 5000 : 25000;
    const interval = setInterval(() => loadMenu(!isTrackingActive), pollMs);
    const onFocus = () => loadMenu(true);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [rawToken, tokenTenantCode, org?.id, org?.tenant_code, isTrackingActive]);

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
  const effectiveNotifications = remoteTenant?.notifications?.length
    ? remoteTenant.notifications
    : notifications;

  // Check IP & phone session in backend: returning customers skip registration and go directly to order screen.
  useEffect(() => {
    let cancelled = false;
    let savedPhone = "";
    let hasLocalCustomer = false;
    let parsedLocal: {
      cart?: QrCartItem[];
      favorites?: string[];
      recentSearches?: string[];
      customer?: QrCustomerProfile;
      appliedCoupon?: string | null;
    } | null = null;
    let alreadyReviewed = false;

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        parsedLocal = JSON.parse(raw);
        if (parsedLocal?.customer?.phone) savedPhone = parsedLocal.customer.phone;
        if (parsedLocal?.customer?.name && parsedLocal?.customer?.phone) {
          hasLocalCustomer = true;
        }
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

    Promise.resolve().then(() => {
      if (cancelled) return;
      setRedirecting(false);
      setReviewGreed(loadReviewGreedConfig(org.id));
      if (parsedLocal) {
        if (Array.isArray(parsedLocal.cart)) setCart(parsedLocal.cart);
        if (Array.isArray(parsedLocal.favorites)) setFavorites(parsedLocal.favorites);
        if (Array.isArray(parsedLocal.recentSearches)) setRecentSearches(parsedLocal.recentSearches);
        if (parsedLocal.customer) setCustomer(parsedLocal.customer);
        if (parsedLocal.appliedCoupon) setAppliedCoupon(parsedLocal.appliedCoupon);
      }
      if (alreadyReviewed) setHasReviewed(true);
      if (hasLocalCustomer) setScreen("home");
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
          setScreen("home");
        } else if (!hasLocalCustomer) {
          setScreen("register");
        }
      })
      .catch(() => {
        if (!cancelled && !hasLocalCustomer) setScreen("register");
      });

    return () => {
      cancelled = true;
    };
  }, [storageKey, org.id]);

  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ cart, favorites, recentSearches, customer, appliedCoupon })
      );
    } catch {
      // ignore
    }
  }, [storageKey, cart, favorites, recentSearches, customer, appliedCoupon]);

  const combinedOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of orders) map.set(o.id, o);
    if (remoteTenant?.orders) {
      for (const o of remoteTenant.orders) map.set(o.id, o);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [orders, remoteTenant]);

  if (redirecting) {
    return null;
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
  const discount =
    cpn && cartSubtotal >= cpn.min_order_amount
      ? cpn.discount_type === "percent"
        ? Math.min((cartSubtotal * cpn.discount_value) / 100, cpn.max_discount || 9999)
        : cpn.discount_value
      : 0;
  const taxable = Math.max(0, cartSubtotal - discount);
  const gst = effectiveOutlet.tax_inclusive
    ? 0
    : Number(
        ((taxable * (effectiveOutlet.cgst_rate + effectiveOutlet.sgst_rate)) / 100).toFixed(2)
      );
  const finalTotal = Number((taxable + gst).toFixed(2));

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

  const handlePlaceOrder = (method: PaymentMethod) => {
    if (cart.length === 0) return;
    const ord = createOrder({
      source: "qr",
      order_type: orderType,
      organization_id: effectiveOrg.id,
      outlet_id: effectiveOutlet.id,
      cgst_rate: effectiveOutlet.cgst_rate,
      sgst_rate: effectiveOutlet.sgst_rate,
      tax_inclusive: effectiveOutlet.tax_inclusive,
      table_id: orderType === "dine_in" ? table.id : null,
      table_number: orderType === "dine_in" ? table.table_number : null,
      customer_name: customer.name.trim() || "QR Table Guest",
      discount_amount: discount,
      coupon_code: appliedCoupon,
      payment_method: method,
      mark_paid: method === "upi",
      special_instructions: customer.order_notes || undefined,
      items: cart.map((c) => ({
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
    });
    if (method === "upi") {
      markOrderPaid(ord.id, method);
    }
    // Immediately push live order + KOT to restaurant's KDS via server
    fetch("/api/orders/live", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        qr_token: rawToken,
        tenant_code:
          tokenTenantCode ||
          remoteMenu?.tenant_code ||
          effectiveOrg.tenant_code ||
          "",
        order: ord,
      }),
    }).catch(() => {});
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
            orders: [ord, ...(prev.orders || []).filter((x) => x.id !== ord.id)],
          }
        : prev
    );
    setConfirmedOrderId(ord.id);
    setTrackingOrderId(ord.id);
    setCart([]);
    setAppliedCoupon(null);
    setScreen("confirmation");
  };

  const handleReorder = (ord: Order) => {
    const validLines: QrCartItem[] = [];
    for (const it of ord.items) {
      const m = effectiveMenuItems.find((x) => x.id === it.menu_item_id && x.is_available);
      if (m) {
        validLines.push({
          key: `${m.id}_reorder_${it.id}`,
          menu_item_id: m.id,
          name: m.name,
          image_url: m.image_url,
          veg_type: m.veg_type,
          base_price: m.price,
          unit_price: m.price,
          quantity: it.quantity,
          variant_name: it.variant_name,
          addons: it.addons || [],
        });
      }
    }
    if (validLines.length > 0) {
      setCart((prev) => [...prev, ...validLines]);
      setScreen("cart");
    }
  };

  const handleCancel = () => {
    setCart([]);
    setScreen("welcome");
    router.push("/");
  };

  const orgOrders = combinedOrders.filter(
    (o) => o.organization_id === effectiveOrg.id || o.organization_id === org.id
  );
  const confirmedOrder =
    combinedOrders.find((o) => o.id === confirmedOrderId) || orgOrders[0];
  const trackedOrder =
    combinedOrders.find((o) => o.id === trackingOrderId) || orgOrders[0];

  return (
    <QrShell
      restaurantName={effectiveOrg.name}
      tableNumber={table.table_number}
      screen={screen}
      onNavigate={setScreen}
      onCancel={handleCancel}
      cartCount={cartCount}
      cartSubtotal={cartSubtotal}
      unreadNotifs={effectiveNotifications.filter((n) => !n.is_read).length}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={screen}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
        >
          {screen === "register" && (
            <QrRegisterScreen
              org={effectiveOrg}
              tableNumber={table.table_number}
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
              onToggleFavorite={(id) =>
                setFavorites((p) =>
                  p.includes(id) ? p.filter((x) => x !== id) : [...p, id]
                )
              }
              onSelectProduct={(item) => {
                setSelectedProduct(item);
                setEditingCartLine(null);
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
                setScreen("product");
              }}
            />
          )}

          {screen === "product" && selectedProduct && (
            <ProductDetailScreen
              item={selectedProduct}
              addons={effectiveAddons}
              initialCartItem={editingCartLine}
              onAddToCart={handleAddOrUpdateCart}
            />
          )}

          {screen === "cart" && (
            <CartScreen
              org={effectiveOrg}
              outlet={effectiveOutlet}
              tableNumber={table.table_number}
              cart={cart}
              coupons={effectiveCoupons}
              appliedCoupon={appliedCoupon}
              menuItems={effectiveMenuItems}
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
              onNavigate={setScreen}
            />
          )}

          {screen === "checkout_type" && (
            <OrderTypeScreen
              orderType={orderType}
              tableNumber={table.table_number}
              onSelectOrderType={(t) =>
                setOrderType(t === "delivery" ? "takeaway" : t)
              }
              onNext={() => setScreen("checkout_customer")}
            />
          )}

          {screen === "checkout_customer" && (
            <CustomerInfoScreen
              customer={customer}
              tableNumber={table.table_number}
              orderType={orderType}
              onSaveCustomer={setCustomer}
              onNext={() => setScreen("payment")}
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

          {screen === "payment" && (
            <PaymentScreen
              total={finalTotal}
              orgId={effectiveOrg.id}
              tenantCode={tokenTenantCode || effectiveOrg.tenant_code}
              qrToken={rawToken}
              customerName={customer.name}
              customerPhone={customer.phone}
              onPlaceOrder={handlePlaceOrder}
            />
          )}

          {screen === "confirmation" && confirmedOrder && (
            <ConfirmationScreen
              order={confirmedOrder}
              restaurantName={effectiveOrg.name}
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
              orders={orgOrders}
              menuItems={effectiveMenuItems}
              onTrack={(id) => {
                setTrackingOrderId(id);
                setScreen("tracking");
              }}
              onReorder={handleReorder}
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
        </motion.div>
      </AnimatePresence>
    </QrShell>
  );
}

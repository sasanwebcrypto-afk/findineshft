
"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  ShoppingCart,
  ChefHat,
  Bell,
  LogOut,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  Send,
  Wallet,
  ExternalLink,
  Smartphone,
  ArrowRight,
  TicketPercent,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { TimeAgo } from "@/components/TimeAgo";
import { PasswordInput } from "@/components/PasswordInput";
import type { OrderType, PaymentMethod } from "@/types/dineos";

type MobileRole = "owner" | "waiter";

interface MobileSession {
  email: string;
  phone: string;
  name: string;
  role: MobileRole;
}

const SESSION_KEY = "findine_mobile_app_session";

interface MobileNotifView {
  id: string;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
  action_url?: string;
  action_label?: string;
}

function MobileNotificationCard({
  n,
  borderClass = "border-[#dce9df]",
}: {
  n: MobileNotifView;
  borderClass?: string;
}) {
  return (
    <div
      onClick={() => {
        if (n.action_url) {
          window.open(n.action_url, "_blank", "noopener,noreferrer");
        }
      }}
      className={`rounded-2xl bg-white border ${borderClass} p-3.5 space-y-1 ${
        n.action_url ? "cursor-pointer hover:border-[#176B50]" : ""
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#176B50]">{n.title}</span>
        <span className="text-[10px] text-[#8a948c]">
          <TimeAgo iso={n.created_at} />
        </span>
      </div>
      <p className="text-xs text-[#4a594e]">{n.message}</p>
      {n.action_url && (
        <a
          href={n.action_url}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#176B50] underline pt-0.5"
        >
          {n.action_label || "Open Link →"} <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
}

export default function MobileAppPage() {
  const {
    org,
    activeOutlet,
    staff,
    branchCategories: categories,
    branchMenuItems: menuItems,
    branchTables: tables,
    branchOrders: orders,
    branchKots: kots,
    branchIngredients: ingredients,
    coupons,
    notifications,
    notificationRecipients,
    outstandingPlatformFee,
    createOrder,
    updateKotStatus,
    addNotificationRecipient,
    sendDailyOwnerReport,
    markNotificationsRead,
    switchWorkspace,
  } = useDineos();

  const [session, setSession] = useState<MobileSession | null>(null);
  const [ownerTab, setOwnerTab] = useState<"overview" | "pos" | "kds" | "alerts">("overview");
  const [waiterTab, setWaiterTab] = useState<"pos" | "alerts">("pos");

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // Mobile POS state
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [orderType, setOrderType] = useState<OrderType>("dine_in");
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const effectiveTableId = tables.some((t) => t.id === selectedTableId)
    ? selectedTableId
    : tables[0]?.id || "";
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [cart, setCart] = useState<{ id: string; name: string; price: number; qty: number }[]>([]);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("upi");
  const [collectNow, setCollectNow] = useState(false);
  const [posNotice, setPosNotice] = useState("");
  const [dailyReportSent, setDailyReportSent] = useState(false);

  const [blockedAccount, setBlockedAccount] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let localFound = false;
    let localParsed: MobileSession | null = null;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        localFound = true;
        localParsed = JSON.parse(raw) as MobileSession;
      }
    } catch {
      // ignore
    }

    if (localFound && localParsed) {
      const parsed = localParsed;
      Promise.resolve().then(() => {
        if (!cancelled) setSession(parsed);
      });
      fetch(`/api/admin/tenants?email=${encodeURIComponent(parsed.email)}`, {
        signal: ctrl.signal,
      })
        .then((r) => (r.ok ? r.json().catch(() => null) : null))
        .then((d) => {
          if (!cancelled && d?.blocked) setBlockedAccount(true);
        })
        .catch(() => {});
    } else {
      // Auto re-login by IP address quietly in background (never blocks rendering)
      timer = setTimeout(() => ctrl.abort(), 3000);
      fetch("/api/auth/ip-session", { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json().catch(() => null) : null))
        .then((d) => {
          if (cancelled) return;
          if (d?.blocked) {
            setBlockedAccount(true);
            return;
          }
          if (d?.authenticated && d?.session) {
            const restored: MobileSession = {
              email: d.session.email,
              phone: d.session.phone || "",
              name: d.session.name || "User",
              role: d.session.role === "owner" || d.session.role === "manager" ? "owner" : "waiter",
            };
            setSession(restored);
            try {
              localStorage.setItem(SESSION_KEY, JSON.stringify(restored));
            } catch {
              // ignore
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          if (timer) clearTimeout(timer);
        });
    }

    return () => {
      cancelled = true;
      ctrl.abort();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const seenNotifIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!session) return;
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => { });
    }
    const relevant = notifications.filter((n) =>
      session.role === "owner"
        ? n.target_role === "owner"
        : n.target_role === "waiter" || n.type === "order_ready"
    );
    if (seenNotifIdsRef.current === null) {
      seenNotifIdsRef.current = new Set(relevant.map((n) => n.id));
      return;
    }
    const fresh = relevant.filter((n) => !n.is_read && !seenNotifIdsRef.current!.has(n.id));
    if (fresh.length === 0) return;
    for (const n of fresh) {
      seenNotifIdsRef.current!.add(n.id);
    }
    // Audible chime
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      }
    } catch {
      // ignore audio errors
    }
    // Native phone/browser push notification
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      const latest = fresh[0];
      try {
        new Notification(latest.title, { body: latest.message });
      } catch {
        // ignore
      }
    }
  }, [notifications, session]);

  const resolveRoleFromEmail = (inputEmail: string): { role: MobileRole; name: string } => {
    const clean = inputEmail.trim().toLowerCase();
    if ((org.email && clean === org.email.toLowerCase()) || clean.includes("owner")) {
      return { role: "owner", name: "Owner" };
    }
    const matchedStaff = staff.find((s) => s.email.toLowerCase() === clean);
    if (matchedStaff) {
      return {
        role: matchedStaff.role === "owner" || matchedStaff.role === "manager" ? "owner" : "waiter",
        name: matchedStaff.name,
      };
    }
    return { role: "waiter", name: clean.split("@")[0] || "Waiter" };
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const rawDigits = phone.replace(/\D/g, "");
    const effectivePhone = rawDigits.length >= 10 ? phone.trim() : "9820511902";
    const digits = rawDigits.length >= 10 ? rawDigits : "9820511902";

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLoginError("Please enter a valid email address.");
      return;
    }
    if (password.length < 4) {
      setLoginError("Please enter your password (at least 4 characters).");
      return;
    }
    if (rawDigits.length > 0 && rawDigits.length < 10) {
      setLoginError("Please enter a valid 10-digit mobile number for SMS alerts.");
      return;
    }

    setLoginBusy(true);
    setLoginError("");
    try {
      const tenantCtrl = new AbortController();
      const tenantTimer = setTimeout(() => tenantCtrl.abort(), 2500);
      try {
        const chk = await fetch(
          `/api/admin/tenants?email=${encodeURIComponent(cleanEmail)}`,
          { signal: tenantCtrl.signal }
        );
        const chkData = await chk.json();
        if (chkData?.blocked) {
          setLoginError(
            "Your account has been blocked by Findine Admin. Contact support at 7359399121."
          );
          return;
        }
      } catch {
        // Ignore timeout/offline check and proceed
      } finally {
        clearTimeout(tenantTimer);
      }

      const authCtrl = new AbortController();
      const authTimer = setTimeout(() => authCtrl.abort(), 4000);
      let authAcct: {
        role?: string;
        ownerName?: string;
        restName?: string;
        org_id?: string;
        tenant_code?: string;
      } | null = null;
      try {
        const authRes = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail, password }),
          signal: authCtrl.signal,
        });
        const authData = await authRes.json().catch(() => ({}));
        if (!authRes.ok || !authData?.ok) {
          setLoginError(authData?.error || "Invalid email or password.");
          return;
        }
        authAcct = authData.account || null;
      } catch {
        setLoginError("Unable to reach authentication server. Please try again.");
        return;
      } finally {
        clearTimeout(authTimer);
      }

      const resolved = resolveRoleFromEmail(cleanEmail);
      const role: MobileRole =
        authAcct?.role === "waiter" || authAcct?.role === "cashier" || authAcct?.role === "kitchen"
          ? "waiter"
          : resolved.role;
      const name = authAcct?.ownerName || resolved.name;
      const nextSession: MobileSession = {
        email: cleanEmail,
        phone: effectivePhone,
        name,
        role,
      };

      const targetTenant = authAcct?.tenant_code?.trim().toUpperCase() || "";
      if (
        targetTenant &&
        targetTenant !== "FN-000000" &&
        targetTenant !== org.tenant_code?.toUpperCase()
      ) {
        await switchWorkspace({
          tenant_code: targetTenant,
          org_id: authAcct?.org_id,
          name: authAcct?.restName,
          email: cleanEmail,
        });
      }

      setWaiterTab("pos");
      setOwnerTab("overview");
      setSession(nextSession);
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      } catch {
        // ignore
      }

      // Register phone automatically for role-based SMS alerts
      const alreadyRegistered = notificationRecipients.some(
        (r) =>
          r.role === role &&
          r.phone.replace(/\D/g, "").slice(-10) === digits.slice(-10)
      );
      if (!alreadyRegistered) {
        addNotificationRecipient({
          name: `${name} (${role === "owner" ? "Owner Mobile" : "Waiter Mobile"})`,
          phone: effectivePhone,
          role,
          is_active: true,
        });
      }

      // Persist IP session in background without blocking UI transition
      fetch("/api/auth/ip-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          name,
          phone: effectivePhone,
          role,
          tenant_code: org.tenant_code,
        }),
      }).catch(() => { });
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    setSession(null);
    setBlockedAccount(false);
    setLoginError("");
    try {
      localStorage.removeItem(SESSION_KEY);
      await fetch("/api/auth/ip-session", { method: "DELETE" });
    } catch {
      // ignore
    }
  };

  // POS Helpers
  const filteredMenu = menuItems.filter(
    (m) => m.is_available && (selectedCat === "all" || m.category_id === selectedCat)
  );
  const cartSubtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const activeCouponObj = coupons.find(
    (c) => c.code === appliedCoupon && c.is_active
  );
  const cartDiscount =
    activeCouponObj && cartSubtotal >= activeCouponObj.min_order_amount
      ? activeCouponObj.discount_type === "percent"
        ? Math.min(
            (cartSubtotal * activeCouponObj.discount_value) / 100,
            activeCouponObj.max_discount || 9999
          )
        : activeCouponObj.discount_value
      : 0;
  const cartTotal = Math.max(0, Number((cartSubtotal - cartDiscount).toFixed(2)));

  const addToCart = (item: { id: string; name: string; price: number }) => {
    setCart((prev) => {
      const ex = prev.find((x) => x.id === item.id);
      if (ex) return prev.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x));
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const updateCartQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((x) => (x.id === id ? { ...x, qty: x.qty + delta } : x))
        .filter((x) => x.qty > 0)
    );
  };

  const handlePlacePosOrder = () => {
    if (cart.length === 0) return;
    const tbl = tables.find((t) => t.id === effectiveTableId);
    createOrder({
      source: "pos",
      order_type: orderType,
      table_id: orderType === "dine_in" ? tbl?.id || null : null,
      table_number: orderType === "dine_in" ? tbl?.table_number || null : null,
      customer_name: session?.role === "waiter" ? `Waiter (${session.name})` : "Counter Guest",
      discount_amount: cartDiscount,
      coupon_code: appliedCoupon,
      payment_method: collectNow ? payMethod : "cash",
      mark_paid: collectNow,
      items: cart.map((c) => ({
        menu_item_id: c.id,
        name: c.name,
        quantity: c.qty,
        unit_price: c.price,
        addons: [],
        kot_status: "pending",
        total_price: c.price * c.qty,
      })),
    });
    setCart([]);
    setAppliedCoupon(null);
    setPosNotice("Order sent to Kitchen (KDS)!");
    setTimeout(() => setPosNotice(""), 3000);
  };

  // LOGIN SCREEN
  if (!session) {
    return (
      <div className="min-h-screen bg-[#f5f6f2] text-[#202a24] flex flex-col justify-center max-w-md mx-auto p-5">
        <div className="rounded-3xl bg-white border border-[#e3e7df] p-6 space-y-5 shadow-lg">
          <div className="flex items-center justify-between">
            <img src="/findine-logo.png" alt="Findine" className="h-7 w-auto" />
            <span className="px-2.5 py-1 rounded-full bg-[#eaf3ec] text-[#176B50] text-[10px] font-bold uppercase">
              Mobile App
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-[#24342a]">Sign in to Findine App</h1>
            <p className="text-xs text-[#6f7b72] mt-1">
              Access is assigned by your email role. Owners see the full dashboard; Waiters open the Order Counter with Order Ready SMS alerts.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} noValidate className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@restaurant.in or waiter email"
                className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Password *
              </label>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Mobile Number (for Role SMS Alerts)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full py-3 rounded-xl bg-[#176B50] text-white text-sm font-bold hover:bg-[#115E43] transition disabled:opacity-50"
            >
              {loginBusy ? "Signing in..." : "Sign In & Enable SMS Alerts"}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <Link href="/forgot-password" className="text-[#176B50] font-semibold hover:underline">
                Forgot password?
              </Link>
              <Link href="/signup" className="text-[#24342a] font-semibold underline">
                Create SaaS Account →
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (blockedAccount) {
    return (
      <div className="min-h-screen bg-[#f5f6f2] flex items-center justify-center p-5 max-w-md mx-auto">
        <div className="rounded-3xl bg-white border border-red-200 p-6 text-center space-y-3 shadow-lg">
          <div className="text-base font-bold text-red-600">Account Suspended</div>
          <p className="text-xs text-[#6f7b72]">
            Your account has been blocked by Findine Admin. Contact support at 7359399121 or support.cafeflow@gmail.com.
          </p>
          <button
            onClick={() => {
              setBlockedAccount(false);
              handleLogout();
            }}
            className="px-4 py-2 rounded-xl bg-[#176B50] text-white text-xs font-bold"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  // Role-filtered notifications: Waiters get ALL order notifications (ready alerts + live orders); Owners get stock, daily sales, and review notifications
  const waiterOrderNotifications: MobileNotifView[] = [
    ...notifications.filter(
      (n) =>
        n.target_role === "waiter" ||
        n.type === "order_ready" ||
        n.type === "review_request"
    ),
    ...orders.slice(0, 12).map((o) => ({
      id: `live-ord-${o.id}`,
      title:
        o.status === "ready"
          ? `Order Ready: #${o.order_number}`
          : `Order #${o.order_number} (${o.status.toUpperCase()})`,
      message: `${o.table_number ? `Table ${o.table_number}` : "Takeaway"} • ${o.items
        .map((i) => `${i.quantity}× ${i.name}`)
        .join(", ")}`,
      created_at: o.created_at,
      is_read: o.status === "completed",
    })),
  ];

  const roleNotifications: MobileNotifView[] =
    session.role === "owner"
      ? notifications.filter(
          (n) => n.target_role === "owner" || n.type === "review_request"
        )
      : waiterOrderNotifications;
  const unreadRoleCount = roleNotifications.filter((n) => !n.is_read).length;

  const todayRev = orders
    .filter((o) => o.status !== "cancelled" && o.status !== "refunded")
    .reduce((s, o) => s + o.total_amount, 0);

  const lowStockIngredients = ingredients.filter((i) => i.current_stock <= i.min_stock_alert);

  // Order Counter Component (used by both Waiter directly and Owner POS tab)
  const renderOrderCounter = () => (
    <div className="space-y-4 pb-28">
      {posNotice && (
        <div className="p-3 rounded-xl bg-[#eaf3ec] border border-[#dce9df] text-xs font-bold text-[#176B50] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {posNotice}
        </div>
      )}

      {/* Order Type & Table Selector */}
      <div className="rounded-2xl bg-white border border-[#e9ede6] p-3.5 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {(["dine_in", "takeaway"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setOrderType(t)}
              className={`py-2 rounded-xl text-xs font-bold border ${orderType === t
                ? "bg-[#176B50] border-[#176B50] text-white"
                : "bg-[#f8f9f5] border-[#e3e7df] text-[#4a594e]"
                }`}
            >
              {t === "dine_in" ? "Dine-In Table" : "Takeaway"}
            </button>
          ))}
        </div>
        {orderType === "dine_in" && (
          <select
            value={effectiveTableId}
            onChange={(e) => setSelectedTableId(e.target.value)}
            className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3 py-2 text-xs font-semibold"
          >
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                Table {t.table_number} ({t.floor_name})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Live Coupons & Offers */}
      {coupons.some((c) => c.is_active) && (
        <div className="rounded-2xl bg-white border border-[#dce9df] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
            <TicketPercent className="w-3.5 h-3.5" />
            <span>Live Coupons &amp; Offers ({coupons.filter((c) => c.is_active).length})</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {coupons
              .filter((c) => c.is_active)
              .map((c) => {
                const selected = appliedCoupon === c.code;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setAppliedCoupon(selected ? null : c.code)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap border transition ${
                      selected
                        ? "bg-[#176B50] border-[#176B50] text-white"
                        : "bg-[#eaf3ec] border-[#dce9df] text-[#176B50]"
                    }`}
                  >
                    {c.code} ·{" "}
                    {c.discount_type === "percent"
                      ? `${c.discount_value}% OFF`
                      : `₹${c.discount_value} OFF`}
                    {c.min_order_amount > 0 ? ` (Min ₹${c.min_order_amount})` : ""}
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCat("all")}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${selectedCat === "all"
            ? "bg-[#176B50] text-white"
            : "bg-white border border-[#e3e7df] text-[#4a594e]"
            }`}
        >
          All Dishes
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCat(c.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${selectedCat === c.id
              ? "bg-[#176B50] text-white"
              : "bg-white border border-[#e3e7df] text-[#4a594e]"
              }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Menu Grid */}
      <div className="grid grid-cols-2 gap-3">
        {filteredMenu.map((item) => {
          const inCart = cart.find((c) => c.id === item.id);
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-[#e9ede6] overflow-hidden flex flex-col justify-between shadow-xs"
            >
              {item.image_url && (
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="h-24 w-full object-cover"
                />
              )}
              <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-bold text-[#24342a] leading-snug">
                    {item.name}
                  </div>
                  {item.description && (
                    <div className="text-[10px] text-[#6f7b72] line-clamp-1 mt-0.5">
                      {item.description}
                    </div>
                  )}
                  <div className="text-xs font-bold text-[#176B50] mt-0.5">
                    {formatINR(item.price)}
                  </div>
                </div>
                {inCart ? (
                  <div className="flex items-center justify-between bg-[#eaf3ec] rounded-lg px-2 py-1">
                    <button onClick={() => updateCartQty(item.id, -1)}>
                      <Minus className="w-3.5 h-3.5 text-[#176B50]" />
                    </button>
                    <span className="text-xs font-bold text-[#176B50]">{inCart.qty}</span>
                    <button onClick={() => updateCartQty(item.id, 1)}>
                      <Plus className="w-3.5 h-3.5 text-[#176B50]" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => addToCart({ id: item.id, name: item.name, price: item.price })}
                    className="w-full py-1.5 rounded-lg bg-[#176B50] text-white text-xs font-bold"
                  >
                    + Add
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Checkout */}
      {cart.length > 0 && (
        <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto px-4 z-30">
          <div className="rounded-2xl bg-[#002D23] text-white p-3.5 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-[#A7F3D0] font-semibold">
              <span>Payment is optional in mobile app</span>
              <button
                type="button"
                onClick={() => setCollectNow((v) => !v)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  collectNow
                    ? "bg-[#10B981] text-[#002D23]"
                    : "bg-white/15 text-white"
                }`}
              >
                {collectNow ? "Collecting Now" : "Pay Later (Optional)"}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>{cart.reduce((s, c) => s + c.qty, 0)} item(s)</span>
              {collectNow && (
                <div className="flex items-center gap-1.5">
                  {(["upi", "cash", "card"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setPayMethod(m)}
                      className={`px-2 py-0.5 rounded uppercase text-[10px] font-bold ${payMethod === m ? "bg-white text-[#002D23]" : "bg-white/15 text-white"
                        }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <strong className="text-sm">{formatINR(cartTotal)}</strong>
            </div>
            <button
              onClick={handlePlacePosOrder}
              className="w-full py-2.5 rounded-xl bg-[#10B981] text-[#002D23] text-xs font-extrabold"
            >
              {collectNow
                ? `Send to Kitchen & Collect ${formatINR(cartTotal)}`
                : `Send to Kitchen · ${formatINR(cartTotal)} (Pay Later / Optional)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f6f2] text-[#202a24] max-w-md mx-auto flex flex-col relative">
      {/* Top Mobile App Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#e9ede6] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          {org.logo_url && (
            <img
              src={org.logo_url}
              alt={org.name}
              className="w-8 h-8 rounded-xl object-cover border border-[#e9ede6] shrink-0"
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#24342a] truncate">{org.name}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${session.role === "owner"
                  ? "bg-[#eaf3ec] text-[#176B50]"
                  : "bg-amber-50 text-amber-700"
                  }`}
              >
                {session.role}
              </span>
            </div>
            <div className="text-[10px] text-[#6f7b72] flex items-center gap-1">
              <Smartphone className="w-3 h-3 text-[#176B50]" /> SMS Active: {session.phone}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (session.role === "owner") {
                setOwnerTab("alerts");
              } else {
                setWaiterTab("alerts");
              }
              markNotificationsRead();
            }}
            className="relative p-2 rounded-xl bg-[#f5f6f2] text-[#24342a]"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadRoleCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                {unreadRoleCount}
              </span>
            )}
          </button>
          {session.role === "waiter" ? (
            <button
              onClick={() => {
                if (waiterTab !== "pos") {
                  setWaiterTab("pos");
                } else {
                  handleLogout();
                }
              }}
              className="p-2 rounded-xl bg-[#eaf3ec] text-[#176B50]"
              title={waiterTab !== "pos" ? "Back to Order Counter" : "Back to Login"}
              aria-label="Go back"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleLogout}
              className="p-2 rounded-xl bg-[#f5f6f2] text-[#6f7b72]"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 space-y-4">
        {session.role === "waiter" ? (
          waiterTab === "pos" ? (
            <div className="space-y-4 pb-24">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#24342a]">Order Counter</h2>
                <span className="text-[11px] text-[#6f7b72]">{activeOutlet.name}</span>
              </div>
              {renderOrderCounter()}

              {/* All Order Notifications at the bottom */}
              <div className="pt-2 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#176B50] flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5" /> All Order Notifications ({roleNotifications.length})
                  </h3>
                  {unreadRoleCount > 0 && (
                    <button
                      onClick={() => markNotificationsRead()}
                      className="text-[11px] font-semibold text-[#176B50] underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
                {roleNotifications.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-[#e9ede6] p-4 text-xs text-[#6f7b72]">
                    No order alerts yet. New orders and Order Ready alerts appear here automatically.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {roleNotifications.map((n) => (
                      <MobileNotificationCard key={n.id} n={n} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 pb-24">
              <h2 className="text-sm font-bold text-[#24342a]">
                All Order Notifications ({roleNotifications.length})
              </h2>
              {roleNotifications.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#e9ede6] p-5 text-xs text-[#6f7b72]">
                  No Order Ready alerts yet. When kitchen marks a ticket ready, you&apos;ll get an alert + SMS on {session.phone}.
                </div>
              ) : (
                roleNotifications.map((n) => (
                  <MobileNotificationCard key={n.id} n={n} />
                ))
              )}
            </div>
          )
        ) : (
          <>
            {ownerTab === "overview" && (
              <div className="space-y-4 pb-20">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
                    <div className="text-[10px] font-bold uppercase text-[#6f7b72]">Today&apos;s Sales</div>
                    <div className="text-xl font-bold text-[#24342a] mt-1">{formatINR(todayRev)}</div>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
                    <div className="text-[10px] font-bold uppercase text-[#6f7b72]">Total Orders</div>
                    <div className="text-xl font-bold text-[#24342a] mt-1">{orders.length}</div>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
                    <div className="text-[10px] font-bold uppercase text-[#6f7b72]">Low Stock Alerts</div>
                    <div className="text-xl font-bold text-amber-600 mt-1">{lowStockIngredients.length}</div>
                  </div>
                  <div className="rounded-2xl bg-[#176B50] text-white p-4">
                    <div className="text-[10px] font-bold uppercase text-[#DDF3E8] flex items-center gap-1">
                      <Wallet className="w-3 h-3" /> Wallet Due
                    </div>
                    <div className="text-xl font-bold mt-1">₹{outstandingPlatformFee.toFixed(2)}</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#e9ede6] p-4 space-y-3">
                  <div className="text-xs font-bold text-[#24342a]">Owner Quick Actions</div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold">
                    <button
                      onClick={() => setOwnerTab("pos")}
                      className="p-3 rounded-xl bg-[#eaf3ec] text-[#176B50] text-left"
                    >
                      Open Order Counter →
                    </button>
                    <button
                      onClick={() => setOwnerTab("kds")}
                      className="p-3 rounded-xl bg-[#f5f6f2] text-[#24342a] text-left"
                    >
                      Live Kitchen (KDS) →
                    </button>
                    <button
                      onClick={() => {
                        sendDailyOwnerReport();
                        setDailyReportSent(true);
                        setTimeout(() => setDailyReportSent(false), 3000);
                      }}
                      className="p-3 rounded-xl bg-[#f5f6f2] text-[#24342a] text-left col-span-2 flex items-center justify-between"
                    >
                      <span>Send Daily Sales Update SMS Now</span>
                      <Send className="w-3.5 h-3.5 text-[#176B50]" />
                    </button>
                  </div>
                  {dailyReportSent && (
                    <div className="text-[11px] font-bold text-[#176B50]">
                      Daily sales &amp; inventory update sent to {session.phone}!
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-white border border-[#e9ede6] p-4 space-y-3">
                  <div className="text-xs font-bold text-[#24342a]">
                    All Modules (Owner Only)
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                    {[
                      { label: "Orders", href: "/dashboard/orders" },
                      { label: "Table QR", href: "/dashboard/tables" },
                      { label: "Menu & Recipes", href: "/dashboard/menu" },
                      { label: "Inventory", href: "/dashboard/inventory" },
                      { label: "Reviews & Greed", href: "/dashboard/reviews" },
                      { label: "Customers", href: "/dashboard/customers" },
                      { label: "Staff & Roles", href: "/dashboard/staff" },
                      { label: "SMS Alerts", href: "/dashboard/notifications" },
                      { label: "Wallet & Billing", href: "/dashboard/billing" },
                      { label: "Settings", href: "/dashboard/settings" },
                    ].map((mod) => (
                      <Link
                        key={mod.href}
                        href={mod.href}
                        className="p-2.5 rounded-xl bg-[#f5f6f2] border border-[#e9ede6] text-[#24342a] hover:bg-[#eaf3ec] hover:text-[#176B50] flex items-center justify-between transition"
                      >
                        <span>{mod.label}</span>
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </Link>
                    ))}
                  </div>
                </div>

                <Link
                  href="/dashboard"
                  className="rounded-2xl bg-white border border-[#e9ede6] p-4 flex items-center justify-between text-xs font-bold text-[#176B50]"
                >
                  <span>Open Full Desktop Dashboard</span>
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </div>
            )}

            {ownerTab === "pos" && renderOrderCounter()}

            {ownerTab === "kds" && (
              <div className="space-y-3 pb-20">
                <h2 className="text-sm font-bold text-[#24342a]">Live Kitchen Display (KDS)</h2>
                {kots.filter((k) => k.status !== "ready").length === 0 ? (
                  <div className="rounded-2xl bg-white border border-[#e9ede6] p-6 text-center text-xs text-[#6f7b72]">
                    All kitchen tickets are ready!
                  </div>
                ) : (
                  kots
                    .filter((k) => k.status !== "ready")
                    .map((kot) => (
                      <div key={kot.id} className="rounded-2xl bg-white border border-[#e9ede6] p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#24342a]">
                            #{kot.order_number} • {kot.table_number ? `Table ${kot.table_number}` : "Takeaway"}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold uppercase">
                            {kot.status}
                          </span>
                        </div>
                        <div className="space-y-1 text-xs text-[#4a594e]">
                          {kot.items.map((it, idx) => (
                            <div key={idx}>
                              {it.quantity}× {it.name}
                            </div>
                          ))}
                        </div>
                        <button
                          onClick={() => updateKotStatus(kot.id, "ready")}
                          className="w-full py-2 rounded-xl bg-[#176B50] text-white text-xs font-bold"
                        >
                          Mark Ready (Notify Waiter SMS)
                        </button>
                      </div>
                    ))
                )}
              </div>
            )}

            {ownerTab === "alerts" && (
              <div className="space-y-4 pb-20">
                <div className="rounded-2xl bg-white border border-[#e9ede6] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#24342a] flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600" /> Stock Alerts (&lt;3 Servings)
                    </span>
                    <button
                      onClick={() => sendDailyOwnerReport()}
                      className="text-[11px] font-bold text-[#176B50]"
                    >
                      Send Daily Report
                    </button>
                  </div>
                  {lowStockIngredients.length === 0 ? (
                    <p className="text-xs text-[#6f7b72]">All ingredients are well stocked.</p>
                  ) : (
                    lowStockIngredients.map((ing) => (
                      <div key={ing.id} className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs flex justify-between">
                        <span className="font-semibold text-amber-900">{ing.name}</span>
                        <span className="font-bold text-amber-700">
                          {ing.current_stock} {ing.unit}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#24342a]">
                    Owner Notifications &amp; Daily Sales Updates ({roleNotifications.length})
                  </div>
                  {roleNotifications.map((n) => (
                    <MobileNotificationCard
                      key={n.id}
                      n={n}
                      borderClass="border-[#e9ede6]"
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom Navigation */}
      {session.role === "owner" ? (
        <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-[#e9ede6] px-2 py-2 grid grid-cols-4 gap-1 z-40">
          {[
            { id: "overview" as const, label: "Dashboard", icon: LayoutDashboard },
            { id: "pos" as const, label: "Order Counter", icon: ShoppingCart },
            { id: "kds" as const, label: "Live KDS", icon: ChefHat },
            { id: "alerts" as const, label: "Alerts", icon: Bell },
          ].map((t) => {
            const Icon = t.icon;
            const active = ownerTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setOwnerTab(t.id)}
                className={`flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-bold ${active ? "text-[#176B50] bg-[#eaf3ec]" : "text-[#6f7b72]"
                  }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      ) : (
        <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-[#e9ede6] px-2 py-2 grid grid-cols-3 gap-1 z-40">
          <button
            onClick={() => setWaiterTab("pos")}
            className={`flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-bold ${waiterTab === "pos" ? "text-[#176B50] bg-[#eaf3ec]" : "text-[#6f7b72]"
              }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Order Counter</span>
          </button>
          <button
            onClick={() => {
              setWaiterTab("alerts");
              markNotificationsRead();
            }}
            className={`flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-bold ${waiterTab === "alerts" ? "text-[#176B50] bg-[#eaf3ec]" : "text-[#6f7b72]"
              }`}
          >
            <Bell className="w-4 h-4" />
            <span>Order Alerts</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-bold text-[#6f7b72]"
          >
            <LogOut className="w-4 h-4" />
            <span>Switch User</span>
          </button>
        </nav>
      )}
    </div>
  );
}

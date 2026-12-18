"use client";

import React, { useEffect, useState } from "react";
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
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { TimeAgo } from "@/components/TimeAgo";
import type { OrderType, PaymentMethod } from "@/types/dineos";

type MobileRole = "owner" | "waiter";

interface MobileSession {
  email: string;
  phone: string;
  name: string;
  role: MobileRole;
}

const SESSION_KEY = "findine_mobile_app_session";

export default function MobileAppPage() {
  const {
    org,
    activeOutlet,
    staff,
    categories,
    menuItems,
    tables,
    orders,
    kots,
    ingredients,
    notifications,
    notificationRecipients,
    outstandingPlatformFee,
    createOrder,
    updateKotStatus,
    addNotificationRecipient,
    sendDailyOwnerReport,
    markNotificationsRead,
  } = useDineos();

  const [session, setSession] = useState<MobileSession | null>(null);
  const [ownerTab, setOwnerTab] = useState<"overview" | "pos" | "kds" | "alerts">("overview");
  const [waiterShowNotifs, setWaiterShowNotifs] = useState(false);

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [loginError, setLoginError] = useState("");

  // Mobile POS state
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [orderType, setOrderType] = useState<OrderType>("dine_in");
  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || "");
  const [cart, setCart] = useState<{ id: string; name: string; price: number; qty: number }[]>([]);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("upi");
  const [posNotice, setPosNotice] = useState("");
  const [dailyReportSent, setDailyReportSent] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        setSession(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
  }, []);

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

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const digits = phone.replace(/\D/g, "");
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLoginError("Please enter a valid email address.");
      return;
    }
    if (password.length < 4) {
      setLoginError("Please enter your password.");
      return;
    }
    if (digits.length < 10) {
      setLoginError("Please enter a valid 10-digit mobile number for SMS alerts.");
      return;
    }

    setLoginError("");
    const { role, name } = resolveRoleFromEmail(cleanEmail);
    const nextSession: MobileSession = {
      email: cleanEmail,
      phone: phone.trim(),
      name,
      role,
    };

    // Register phone automatically for role-based SMS alerts
    const alreadyRegistered = notificationRecipients.some(
      (r) =>
        r.role === role &&
        r.phone.replace(/\D/g, "").slice(-10) === digits.slice(-10)
    );
    if (!alreadyRegistered) {
      addNotificationRecipient({
        name: `${name} (${role === "owner" ? "Owner Mobile" : "Waiter Mobile"})`,
        phone: phone.trim(),
        role,
        is_active: true,
      });
    }

    setSession(nextSession);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    setSession(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  // POS Helpers
  const filteredMenu = menuItems.filter(
    (m) => m.is_available && (selectedCat === "all" || m.category_id === selectedCat)
  );
  const cartTotal = cart.reduce((s, c) => s + c.price * c.qty, 0);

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
    const tbl = tables.find((t) => t.id === selectedTableId);
    createOrder({
      source: "pos",
      order_type: orderType,
      table_id: orderType === "dine_in" ? tbl?.id || null : null,
      table_number: orderType === "dine_in" ? tbl?.table_number || null : null,
      customer_name: session?.role === "waiter" ? `Waiter (${session.name})` : "Counter Guest",
      discount_amount: 0,
      payment_method: payMethod,
      mark_paid: true,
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
    setPosNotice("Order sent to Kitchen (KDS)!");
    setTimeout(() => setPosNotice(""), 3000);
  };

  // LOGIN SCREEN
  if (!session) {
    const waiterSample = staff.find((s) => s.role === "waiter");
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

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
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
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Mobile Number (for Role SMS Alerts) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#176B50] text-white text-sm font-bold hover:bg-[#115E43] transition"
            >
              Sign In &amp; Enable SMS Alerts
            </button>
          </form>

          {/* Quick Role Demo Fill */}
          <div className="pt-3 border-t border-[#e9ede7] space-y-2">
            <div className="text-[10px] font-bold uppercase text-[#8a948c]">
              Quick Test Role Login
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail(org.email || "owner@roastandember.in");
                  setPassword("demo1234");
                  setPhone("9820144510");
                }}
                className="px-3 py-2 rounded-xl bg-[#eaf3ec] text-[#176B50] text-xs font-bold"
              >
                Fill Owner Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail(waiterSample?.email || "waiter@findine.in");
                  setPassword("demo1234");
                  setPhone("9820511902");
                }}
                className="px-3 py-2 rounded-xl bg-[#f5f6f2] border border-[#e3e7df] text-[#24342a] text-xs font-bold"
              >
                Fill Waiter Login
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Role-filtered notifications
  const roleNotifications = notifications.filter((n) =>
    session.role === "owner" ? n.target_role === "owner" : n.target_role === "waiter"
  );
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
              className={`py-2 rounded-xl text-xs font-bold border ${
                orderType === t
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
            value={selectedTableId}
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

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCat("all")}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
            selectedCat === "all"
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
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
              selectedCat === c.id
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
            <div className="flex items-center justify-between text-xs">
              <span>{cart.reduce((s, c) => s + c.qty, 0)} item(s)</span>
              <div className="flex items-center gap-1.5">
                {(["upi", "cash", "card"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPayMethod(m)}
                    className={`px-2 py-0.5 rounded uppercase text-[10px] font-bold ${
                      payMethod === m ? "bg-white text-[#002D23]" : "bg-white/15 text-white"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <strong className="text-sm">{formatINR(cartTotal)}</strong>
            </div>
            <button
              onClick={handlePlacePosOrder}
              className="w-full py-2.5 rounded-xl bg-[#10B981] text-[#002D23] text-xs font-extrabold"
            >
              Send to Kitchen &amp; Collect {formatINR(cartTotal)}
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
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#24342a]">{org.name}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                session.role === "owner"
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

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (session.role === "owner") {
                setOwnerTab("alerts");
              } else {
                setWaiterShowNotifs((p) => !p);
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
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-[#f5f6f2] text-[#6f7b72]"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 space-y-4">
        {session.role === "waiter" ? (
          <>
            {/* Waiter Order Ready Notifications Drawer / Banner */}
            {(waiterShowNotifs || roleNotifications.length > 0) && (
              <div className="rounded-2xl bg-white border border-[#dce9df] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#176B50] flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5" /> Order Ready Notifications ({roleNotifications.length})
                  </span>
                  {waiterShowNotifs && (
                    <button
                      onClick={() => setWaiterShowNotifs(false)}
                      className="text-[10px] font-semibold text-[#6f7b72]"
                    >
                      Hide
                    </button>
                  )}
                </div>
                {roleNotifications.length === 0 ? (
                  <p className="text-[11px] text-[#6f7b72]">
                    No Order Ready alerts yet. When kitchen marks a ticket ready, you&apos;ll get an alert + SMS on {session.phone}.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {roleNotifications.slice(0, 5).map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl bg-[#eaf3ec] px-3 py-2 text-[11px] text-[#176B50]"
                      >
                        <div className="font-bold">{n.title}</div>
                        <div>{n.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#24342a]">Order Counter</h2>
              <span className="text-[11px] text-[#6f7b72]">{activeOutlet.name}</span>
            </div>
            {renderOrderCounter()}
          </>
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
                    <div key={n.id} className="rounded-2xl bg-white border border-[#e9ede6] p-3.5 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#176B50]">{n.title}</span>
                        <span className="text-[10px] text-[#8a948c]">
                          <TimeAgo iso={n.created_at} />
                        </span>
                      </div>
                      <p className="text-xs text-[#4a594e]">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom Navigation (Owner sees 4 dashboard tabs; Waiter sees Order Counter + Alerts) */}
      {session.role === "owner" && (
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
                className={`flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10px] font-bold ${
                  active ? "text-[#176B50] bg-[#eaf3ec]" : "text-[#6f7b72]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

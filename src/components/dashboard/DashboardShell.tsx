"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  ShoppingBag,
  Utensils,
  FileText,
  ChefHat,
  Package,
  FlaskConical,
  Truck,
  Users,
  TicketPercent,
  Star,
  BarChart3,
  Settings2,
  CircleHelp,
  Store,
  Wallet,
  ChevronDown,
  ChevronRight,
  Search,
  Bell,
  Menu,
  X,
  Phone,
  Mail,
  MoreHorizontal,
  LogOut,
  Lock,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { getGoogleReviewWriteUrl, loadReviewGreedConfig } from "@/lib/reviewGreed";
import { FindineLoader } from "@/components/FindineLoader";
import { RealtimeStatusBadge } from "@/components/RealtimeStatusBadge";
import { realtimeManager } from "@/lib/realtimeClient";
import { playNewOrderChime, type RealtimeDomainEvent } from "@/lib/realtimeTypes";
import type { TenantBillingSummary } from "@/lib/saasBillingEngine";
import "@/app/dashboard/dashboard.css";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  group: "WORKSPACE" | "MANAGE" | "GROW" | "PREFERENCES";
  badge?: string;
}

const BillingSummaryContext = React.createContext<TenantBillingSummary | null>(null);
export function useBillingSummary() {
  return React.useContext(BillingSummaryContext);
}

export function DashboardShell({
  children,
  initialBillingSummary = null,
}: {
  children: React.ReactNode;
  initialBillingSummary?: TenantBillingSummary | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    org,
    outlets,
    activeOutlet,
    staff,
    outstandingPlatformFee,
    daysSinceBillingCycle,
    isBillingOverdue,
    setActiveOutletId,
    switchWorkspace,
    orders,
    ledger,
    notifications,
    pushNotification,
  } = useDineos();

  const [mobileNav, setMobileNav] = useState(false);
  const [showOutlet, setShowOutlet] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [blockedCode, setBlockedCode] = useState<string | null>(null);
  const [adminBlocked, setAdminBlocked] = useState(
    Boolean(
      initialBillingSummary &&
        !initialBillingSummary.decision.allowed &&
        (initialBillingSummary.decision.effective_status === "ADMIN_BLOCKED" ||
          initialBillingSummary.decision.effective_status === "SUSPENDED")
    )
  );
  const [billingSummary, setBillingSummary] = useState<TenantBillingSummary | null>(
    initialBillingSummary
  );
  const [pendingNav, setPendingNav] = useState<{ from: string; to: string } | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem("findine_order_sound_muted") === "1";
    } catch {
      return false;
    }
  });
  const [liveOrderBanner, setLiveOrderBanner] = useState<{
    id: string;
    orderNumber: string;
    tableLabel: string;
    total: number;
  } | null>(null);
  const seenOrderAlertsRef = useRef<Set<string>>(new Set());
  const [initialLoading, setInitialLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdminViewing, setIsAdminViewing] = useState(false);
  const [sessionEmail, setSessionEmail] = useState("");
  const [sessionRole, setSessionRole] = useState("");

  const staffRef = useRef(staff);
  const switchWorkspaceRef = useRef(switchWorkspace);
  const lastBlockedCheckCodeRef = useRef("");
  const lastAdminSyncKeyRef = useRef("");
  const sentReviewPhonesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    staffRef.current = staff;
    switchWorkspaceRef.current = switchWorkspace;
  }, [staff, switchWorkspace]);

  useEffect(() => {
    const t = setTimeout(() => setInitialLoading(false), 180);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    let cancelled = false;
    const controller = new AbortController();

    const params = new URLSearchParams(window.location.search);
    const imp = params.get("impersonate");
    let savedImp = "";
    try {
      savedImp = localStorage.getItem("findine_admin_impersonate") || "";
    } catch {
      // ignore
    }

    if (imp || (savedImp && org.tenant_code?.toUpperCase() === savedImp.toUpperCase())) {
      fetch("/api/admin/auth", { cache: "no-store", signal: controller.signal })
        .then((r) => r.json())
        .then((a) => {
          if (cancelled) return;
          if (a?.isAdmin) {
            if (imp) {
              try {
                localStorage.setItem("findine_admin_impersonate", imp.toUpperCase());
              } catch {
                // ignore
              }
            }
            setIsAdminViewing(true);
            setAuthChecked(true);
          } else {
            try {
              localStorage.removeItem("findine_admin_impersonate");
            } catch {
              // ignore
            }
            router.replace("/login");
          }
        })
        .catch(() => {
          // Ignore AbortError caused by client navigation
        });
      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    (async () => {
      try {
        const res = await fetch("/api/auth/login", {
          cache: "no-store",
          signal: controller.signal,
        });
        const d = await res.json();
        if (cancelled) return;

        if (!d?.authenticated) {
          router.replace("/login");
          return;
        }

        const sEmail = d?.session?.email?.trim().toLowerCase() || "";
        const sCode = d?.session?.tenant_code?.trim().toUpperCase() || "";
        let orgCode = org.tenant_code?.trim().toUpperCase() || "";
        const orgEmail = org.email?.trim().toLowerCase() || "";

        // If workspace wasn't loaded yet or belonged to another tenant on this client,
        // auto-sync to the signed cookie's workspace instead of bouncing to /login.
        if (
          sCode &&
          sCode !== "FN-000000" &&
          (orgCode === "FN-000000" || !orgCode || orgCode !== sCode)
        ) {
          await switchWorkspaceRef.current({ tenant_code: sCode, email: sEmail });
          if (cancelled) return;
          orgCode = sCode;
        }

        const matchesOwner = Boolean(sEmail && orgEmail && sEmail === orgEmail);
        const matchesTenant = Boolean(sCode && orgCode && sCode === orgCode);
        const activeStaffMember = staffRef.current.find(
          (st) => st.email?.trim().toLowerCase() === sEmail && st.is_active
        );
        const matchesStaff = Boolean(activeStaffMember);

        if (orgCode !== "FN-000000" && (matchesOwner || matchesTenant || matchesStaff)) {
          // Default to least-privilege "waiter" when role is missing; block deleted staff explicitly
          const resolvedRole = matchesOwner
            ? "owner"
            : activeStaffMember?.role
            ? activeStaffMember.role.toLowerCase()
            : d?.session?.role
            ? String(d.session.role).toLowerCase()
            : "waiter";
          setSessionEmail(sEmail);
          setSessionRole(resolvedRole);
          setAuthChecked(true);
        } else {
          router.replace("/login");
        }
      } catch (err) {
        if (!cancelled && !(err instanceof DOMException && err.name === "AbortError")) {
          // Only redirect if request truly failed cleanly, not aborted during navigation
          router.replace("/login");
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hydrated, org.email, org.tenant_code, router]);

  const activePendingHref =
    pendingNav && pendingNav.from === pathname ? pendingNav.to : null;

  useEffect(() => {
    if (!activePendingHref) return;
    const maxWait = setTimeout(() => {
      setPendingNav(null);
    }, 850);
    return () => clearTimeout(maxWait);
  }, [activePendingHref]);

  // Global 15-minute Google Review Notification Scheduler (runs across ALL dashboard pages, single source of truth)
  const orgRef = useRef(org);
  useEffect(() => {
    orgRef.current = org;
  }, [org]);

  useEffect(() => {
    if (!authChecked || !org.id || org.tenant_code === "FN-000000") return;
    if (sessionRole === "waiter" || sessionRole === "kitchen") return;

    let cancelled = false;
    let nextTimer: ReturnType<typeof setTimeout> | null = null;
    const runCheck = () => {
      if (nextTimer) {
        clearTimeout(nextTimer);
        nextTimer = null;
      }
      const curOrg = orgRef.current;
      const greed = loadReviewGreedConfig(curOrg.id);
      if (!greed.enabled) return;

      fetch(
        `/api/qr/customer-session?all=1&orgId=${encodeURIComponent(curOrg.id)}`,
        { cache: "no-store" }
      )
        .then((r) => (r.ok ? r.json().catch(() => null) : null))
        .then(async (data) => {
          if (cancelled || !Array.isArray(data?.customers)) return;
          const now = Date.now();
          const due = (
            data.customers as {
              name: string;
              phone: string;
              email?: string;
              registeredAt: string;
              reviewLinkSent?: boolean;
              hasReviewed?: boolean;
            }[]
          ).filter((c) => {
            if (!c?.phone || c.reviewLinkSent || c.hasReviewed) return false;
            const norm = c.phone.replace(/\D/g, "").slice(-10);
            if (!norm || sentReviewPhonesRef.current.has(norm)) return false;
            const elapsed = now - new Date(c.registeredAt).getTime();
            return Number.isFinite(elapsed) && elapsed >= 15 * 60 * 1000;
          });

          if (due.length === 0) {
            // Schedule exact single-shot timer for earliest upcoming 15-min review window
            let soonestWait = Infinity;
            for (const c of data.customers as {
              phone?: string;
              registeredAt?: string;
              reviewLinkSent?: boolean;
              hasReviewed?: boolean;
            }[]) {
              if (!c?.phone || !c.registeredAt || c.reviewLinkSent || c.hasReviewed) continue;
              const wait = new Date(c.registeredAt).getTime() + 15 * 60 * 1000 - now;
              if (wait > 0 && wait < soonestWait) soonestWait = wait;
            }
            if (Number.isFinite(soonestWait) && soonestWait < 24 * 60 * 60 * 1000) {
              nextTimer = setTimeout(() => {
                if (!cancelled) runCheck();
              }, Math.max(1000, soonestWait + 250));
            }
            return;
          }
          const c = due[0];
          const norm = c.phone.replace(/\D/g, "").slice(-10);
          sentReviewPhonesRef.current.add(norm);

          // Claim server-side FIRST before dispatching SMS/email to prevent duplicates across tabs
          const claimRes = await fetch("/api/qr/customer-session", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone: c.phone, reviewLinkSent: true }),
          }).catch(() => null);
          if (!claimRes || !claimRes.ok) {
            sentReviewPhonesRef.current.delete(norm);
            return;
          }

          const rawGoogleUrl = getGoogleReviewWriteUrl(curOrg.id, curOrg);
          const directGoogleReviewUrl = /^https:\/\//i.test(rawGoogleUrl)
            ? rawGoogleUrl
            : "https://www.google.com/maps";
          const origin = typeof window !== "undefined" ? window.location.origin : "";
          const offerLink = `${origin}/review-offer?org=${encodeURIComponent(
            curOrg.id
          )}&tc=${encodeURIComponent(curOrg.tenant_code || "")}&phone=${encodeURIComponent(c.phone)}&name=${encodeURIComponent(c.name)}`;

          fetch("/api/notifications/sms", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              to: c.phone,
              role: "customer",
              restaurantName: curOrg.name,
              message: `Hi ${c.name}, thank you for visiting ${curOrg.name}! ${greed.headline} Leave your Google review here: ${directGoogleReviewUrl} (or unlock reward at ${offerLink})`,
            }),
          }).catch(() => {});

          if (c.email) {
            fetch("/api/reviews/send-offer-email", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                toEmail: c.email,
                customerName: c.name,
                restaurantName: curOrg.name,
                headline: greed.headline,
                description: greed.description,
                discountLabel:
                  greed.discount_type === "percent"
                    ? `${greed.discount_value}% OFF`
                    : `₹${greed.discount_value} OFF`,
                couponCode: greed.coupon_code,
                minOrderAmount: greed.min_order_amount,
                offerUrl: offerLink,
              }),
            }).catch(() => {});
          }

          pushNotification({
            title: `Google Review Request Sent • ${c.name}`,
            message: `15-min review alert sent to ${c.phone}. Tap to open ${
              curOrg.google_business_name || curOrg.name
            }'s Google Business Profile review page.`,
            target_role: "all",
            phone: c.phone,
            type: "review_request",
            action_url: directGoogleReviewUrl,
            action_label: "Open Google Review Page →",
          });
        })
        .catch(() => {});
    };

    runCheck();
    const unsubCust = realtimeManager.subscribe({
      authScope: "restaurant",
      tenantCode: org.tenant_code,
      onEvent: (ev) => {
        if (ev.event_type === "customer_registered") runCheck();
      },
      onReconcile: () => runCheck(),
    });
    return () => {
      cancelled = true;
      if (nextTimer) clearTimeout(nextTimer);
      unsubCust();
    };
  }, [authChecked, org.id, org.tenant_code, sessionRole, pushNotification]);

  useEffect(() => {
    const routes = [
      "/dashboard",
      "/dashboard/pos",
      "/dashboard/orders",
      "/dashboard/tables",
      "/dashboard/kds",
      "/dashboard/notifications",
      "/dashboard/menu",
      "/dashboard/inventory",
      "/dashboard/ingredients",
      "/dashboard/suppliers",
      "/dashboard/customers",
      "/dashboard/coupons",
      "/dashboard/reviews",
      "/dashboard/growth",
      "/dashboard/analytics",
      "/dashboard/staff",
      "/dashboard/outlets",
      "/dashboard/settings",
      "/dashboard/billing",
    ];
    const timers: ReturnType<typeof setTimeout>[] = [];
    routes.forEach((href, idx) => {
      timers.push(setTimeout(() => router.prefetch(href), 350 + idx * 90));
    });
    return () => timers.forEach(clearTimeout);
  }, [router]);

  const settledIncome = Number(
    ledger
      .filter((l) => l.status === "settled")
      .reduce((sum, l) => sum + Number(l.fee_amount || 0), 0)
      .toFixed(2)
  );
  const pendingPayment = Number(outstandingPlatformFee.toFixed(2));

  useEffect(() => {
    if (!authChecked || !org.email || org.tenant_code === "FN-000000") return;

    const emailParam = org.email ? `email=${encodeURIComponent(org.email)}` : "";
    const codeParam = org.tenant_code ? `tenant_code=${encodeURIComponent(org.tenant_code)}` : "";
    const qs = [emailParam, codeParam].filter(Boolean).join("&");
    if (!qs) return;

    if (lastBlockedCheckCodeRef.current !== org.tenant_code) {
      lastBlockedCheckCodeRef.current = org.tenant_code;
      fetch(`/api/admin/tenants?${qs}`)
        .then((r) => r.json())
        .then((d) => {
          if (d?.blocked) setAdminBlocked(true);
        })
        .catch(() => {});
    }

    const syncKey = `${org.id}|${org.tenant_code}|${org.name}|${org.email}|${org.phone || ""}|${activeOutlet.city}|${orders.length}|${settledIncome}|${pendingPayment}`;
    if (lastAdminSyncKeyRef.current === syncKey) return;
    lastAdminSyncKeyRef.current = syncKey;

    fetch("/api/admin/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: org.id,
        tenant_code: org.tenant_code,
        restaurant_name: org.name,
        email: org.email,
        phone: org.phone || "",
        city: activeOutlet.city,
        total_orders: orders.length,
        settled_income: settledIncome,
        pending_payment: pendingPayment,
      }),
    }).catch(() => {});
  }, [
    authChecked,
    org.id,
    org.tenant_code,
    org.name,
    org.email,
    org.phone,
    activeOutlet.city,
    orders.length,
    settledIncome,
    pendingPayment,
  ]);

  useEffect(() => {
    if (!authChecked || !org.tenant_code || org.tenant_code === "FN-000000") return;
    let cancelled = false;
    const fetchLiveBillingStatus = () => {
      const targetQs = `?tenant_code=${encodeURIComponent(org.tenant_code)}`;
      fetch(`/api/billing/status${targetQs}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json().catch(() => null) : null))
        .then((d) => {
          if (cancelled || !d?.ok || !d?.summary) return;
          const s = d.summary as TenantBillingSummary;
          setBillingSummary(s);
          if (
            s.decision.effective_status === "ADMIN_BLOCKED" ||
            s.decision.effective_status === "SUSPENDED"
          ) {
            setAdminBlocked(true);
          } else {
            setAdminBlocked(false);
          }
          if (
            !isAdminViewing &&
            !s.decision.allowed &&
            s.decision.effective_status === "PAYMENT_DUE" &&
            pathname !== "/dashboard/billing" &&
            !pathname.startsWith("/dashboard/billing/")
          ) {
            router.replace("/dashboard/billing");
          }
        })
        .catch(() => {});
    };
    fetchLiveBillingStatus();
    const onRestricted = () => fetchLiveBillingStatus();
    const onBillingEvt = () => fetchLiveBillingStatus();
    const onNewOrderEvt = (e: Event) => {
      const ev = (e as CustomEvent<RealtimeDomainEvent>).detail;
      if (!ev?.event_id || seenOrderAlertsRef.current.has(ev.event_id)) return;
      seenOrderAlertsRef.current.add(ev.event_id);
      if (seenOrderAlertsRef.current.size > 200) {
        seenOrderAlertsRef.current.clear();
        seenOrderAlertsRef.current.add(ev.event_id);
      }

      const ordNum = String(ev.payload?.order_number || "New Order");
      const tbl = ev.payload?.table_number
        ? `Table ${ev.payload.table_number}`
        : String(ev.payload?.source || "QR / POS").toUpperCase();
      const total = Number(ev.payload?.total_amount || 0);

      setLiveOrderBanner({ id: ev.event_id, orderNumber: ordNum, tableLabel: tbl, total });
      setTimeout(() => {
        setLiveOrderBanner((cur) => (cur?.id === ev.event_id ? null : cur));
      }, 6000);

      if (!soundMuted) {
        playNewOrderChime();
      }
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted" &&
        document.visibilityState !== "visible"
      ) {
        try {
          new Notification(`New Order ${ordNum} • ${tbl}`, {
            body: total > 0 ? `₹${total.toFixed(2)} received live` : "New kitchen order received",
          });
        } catch {
          // ignore
        }
      }
      fetchLiveBillingStatus();
    };

    window.addEventListener("findine:access_restricted", onRestricted);
    window.addEventListener("findine:billing_realtime", onBillingEvt);
    window.addEventListener("findine:realtime_new_order", onNewOrderEvt);
    return () => {
      cancelled = true;
      window.removeEventListener("findine:access_restricted", onRestricted);
      window.removeEventListener("findine:billing_realtime", onBillingEvt);
      window.removeEventListener("findine:realtime_new_order", onNewOrderEvt);
    };
  }, [authChecked, org.tenant_code, isAdminViewing, pathname, router, soundMuted]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get("code");
    const nextBlocked =
      codeParam &&
      org.tenant_code &&
      codeParam.trim().toUpperCase() !== org.tenant_code.toUpperCase()
        ? codeParam.trim().toUpperCase()
        : null;
    Promise.resolve().then(() => {
      if (!cancelled) setBlockedCode(nextBlocked);
    });
    return () => {
      cancelled = true;
    };
  }, [org.tenant_code, pathname]);

  const activeOrderCount = orders.filter(
    (o) => !["completed", "cancelled", "refunded"].includes(o.status)
  ).length;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((p) => !p);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setHelpOpen(false);
        setShowOutlet(false);
        setMobileNav(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navItems: NavItem[] = [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard, group: "WORKSPACE" },
    { label: "Order Counter", href: "/dashboard/pos", icon: ShoppingCart, group: "WORKSPACE" },
    {
      label: "Orders",
      href: "/dashboard/orders",
      icon: ShoppingBag,
      group: "WORKSPACE",
      badge: activeOrderCount > 0 ? String(activeOrderCount) : undefined,
    },
    { label: "Table QR", href: "/dashboard/tables", icon: Utensils, group: "WORKSPACE" },
    {
      label: "Notifications",
      href: "/dashboard/notifications",
      icon: Bell,
      group: "WORKSPACE",
      badge: unreadCount > 0 ? String(unreadCount) : undefined,
    },

    { label: "Menu", href: "/dashboard/menu", icon: FileText, group: "MANAGE" },
    { label: "Kitchen display", href: "/dashboard/kds", icon: ChefHat, group: "MANAGE" },
    { label: "Inventory", href: "/dashboard/inventory", icon: Package, group: "MANAGE" },
    { label: "Recipes", href: "/dashboard/ingredients", icon: FlaskConical, group: "MANAGE" },
    { label: "Suppliers & POs", href: "/dashboard/suppliers", icon: Truck, group: "MANAGE" },

    { label: "Customers", href: "/dashboard/customers", icon: Users, group: "GROW" },
    { label: "Coupons", href: "/dashboard/coupons", icon: TicketPercent, group: "GROW" },
    { label: "Reviews", href: "/dashboard/reviews", icon: Star, group: "GROW" },
    { label: "QR Growth Studio", href: "/dashboard/growth", icon: Sparkles, group: "GROW" },
    { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3, group: "GROW" },

    { label: "Staff & roles", href: "/dashboard/staff", icon: Users, group: "PREFERENCES" },
    { label: "Branches", href: "/dashboard/outlets", icon: Store, group: "PREFERENCES" },
    { label: "Settings", href: "/dashboard/settings", icon: Settings2, group: "PREFERENCES" },
  ];

  const activeLabel =
    navItems.find((n) => n.href === pathname)?.label || "Overview";

  const filteredNav = navItems.filter((n) =>
    n.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sEmailNorm = sessionEmail.trim().toLowerCase();
  const orgEmailNorm = (org.email || "").trim().toLowerCase();
  const isRegisteredOwner = Boolean(sEmailNorm && orgEmailNorm && sEmailNorm === orgEmailNorm);
  const matchedStaff = staff.find(
    (st) => st.email?.trim().toLowerCase() === sEmailNorm
  );
  const isSuspendedStaff = Boolean(
    !isAdminViewing && !isRegisteredOwner && matchedStaff && !matchedStaff.is_active
  );
  const effectiveRole =
    isAdminViewing || isRegisteredOwner
      ? "owner"
      : (matchedStaff?.role || sessionRole || "owner").toLowerCase();

  // Strict RBAC rules per role:
  // - Owner: full access
  // - Manager: operations, menu, inventory, customers, staff (locked from billing, settings, branches)
  // - Cashier: Order Counter, Orders, Table QR, Notifications
  // - Waiter: Order Counter ONLY (/dashboard/pos)
  // - Chef (kitchen): Kitchen display ONLY (/dashboard/kds)
  const isWaiter = !isAdminViewing && !isRegisteredOwner && effectiveRole === "waiter";
  const isChef = !isAdminViewing && !isRegisteredOwner && effectiveRole === "kitchen";
  const isCashier = !isAdminViewing && !isRegisteredOwner && effectiveRole === "cashier";
  const isManager = !isAdminViewing && !isRegisteredOwner && effectiveRole === "manager";

  const isRouteLockedForRole = (href: string): boolean => {
    if (isAdminViewing || isRegisteredOwner || effectiveRole === "owner") return false;
    if (isSuspendedStaff) return true;
    if (isWaiter) return href !== "/dashboard/pos";
    if (isChef) return href !== "/dashboard/kds";
    if (isCashier) {
      return ![
        "/dashboard/pos",
        "/dashboard/orders",
        "/dashboard/tables",
        "/dashboard/notifications",
      ].includes(href);
    }
    if (isManager) {
      return [
        "/dashboard/billing",
        "/dashboard/settings",
        "/dashboard/outlets",
      ].includes(href);
    }
    return false;
  };

  const isAccessControlled = isSuspendedStaff || isRouteLockedForRole(pathname);
  const safeLandingHref = isChef ? "/dashboard/kds" : "/dashboard/pos";
  const renderRestrictedGateImmediately =
    pathname === "/dashboard/billing" &&
    Boolean(initialBillingSummary && !initialBillingSummary.decision.allowed);

  if ((initialLoading || !authChecked) && !renderRestrictedGateImmediately) {
    return <FindineLoader label="Opening Restaurant Workspace..." />;
  }

  return (
    <div className="dineos-shell">
      {mobileNav && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileNav(false)}
          aria-label="Close menu"
        />
      )}

      <aside className={`dineos-sidebar no-print ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand-lockup">
          <img
            src="/findine-logo.png"
            alt="Findine"
            className="h-8 w-auto object-contain"
          />
          <button
            className="icon-button sidebar-close"
            onClick={() => setMobileNav(false)}
            aria-label="Close sidebar"
          >
            <X size={17} />
          </button>
        </div>

        <div className="nav-scroll">
          {(["WORKSPACE", "MANAGE", "GROW", "PREFERENCES"] as const).map(
            (group) => (
              <div className="nav-group" key={group}>
                <div className="nav-label">{group}</div>
                {navItems
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const Icon = item.icon;
                    const active = (activePendingHref ?? pathname) === item.href;
                    const lockedForRole = isRouteLockedForRole(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={true}
                        onMouseEnter={() => router.prefetch(item.href)}
                        onFocus={() => router.prefetch(item.href)}
                        onClick={(e) => {
                          e.preventDefault();
                          setMobileNav(false);
                          setShowOutlet(false);
                          if (pathname !== item.href) {
                            setPendingNav({ from: pathname, to: item.href });
                            router.push(item.href);
                          }
                        }}
                        className={`nav-link cursor-pointer select-none ${active ? "active" : ""} ${lockedForRole ? "opacity-60" : ""}`}
                      >
                        <Icon size={16} strokeWidth={1.8} />
                        <span>{item.label}</span>
                        {lockedForRole ? (
                          <Lock size={12} className="ml-auto text-[#8a948c]" />
                        ) : (
                          item.badge && <span className="nav-count">{item.badge}</span>
                        )}
                      </Link>
                    );
                  })}
                {group === "PREFERENCES" && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileNav(false);
                        setHelpOpen(true);
                      }}
                      className="nav-link"
                    >
                      <CircleHelp size={16} strokeWidth={1.8} />
                      <span>Help &amp; support</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          localStorage.removeItem("findine_active_tenant_code");
                          localStorage.removeItem("findine_admin_impersonate");
                        } catch {
                          // ignore
                        }
                        await fetch("/api/auth/login", { method: "DELETE" }).catch(() => {});
                        router.replace("/login");
                      }}
                      className="nav-link text-red-600 hover:text-red-700"
                    >
                      <LogOut size={16} strokeWidth={1.8} />
                      <span>Sign Out</span>
                    </button>
                  </>
                )}
              </div>
            )
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="profile-row">
            <div className="profile-avatar overflow-hidden">
              {org.logo_url ? (
                <img
                  src={org.logo_url}
                  alt={org.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                (org.name || "D").charAt(0).toUpperCase()
              )}
            </div>
            <div className="profile-copy">
              <strong>{org.name}</strong>
              <span>Code: {org.tenant_code}</span>
            </div>
            <Link
              href="/dashboard/settings"
              className="icon-button"
              title="Settings"
            >
              <MoreHorizontal size={17} />
            </Link>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobileNav(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={14} />
              <strong>{activeLabel}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="icon-button md:hidden"
              aria-label="Search modules"
            >
              <Search size={16} />
            </button>
            <div
              className="search-box cursor-pointer"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={15} />
              <input
                readOnly
                placeholder="Search"
                onClick={() => setSearchOpen(true)}
              />
              <kbd>⌘ K</kbd>
            </div>

            <div className="relative">
              <button
                className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white border border-[#e3e7df] hover:bg-[#f7faf7] transition text-left"
                onClick={() => {
                  setShowOutlet((p) => !p);
                }}
              >
                <div className="w-7 h-7 rounded-lg bg-[#eaf3ec] text-[#1f694c] flex items-center justify-center shrink-0">
                  <Store size={15} />
                </div>
                <div className="hidden sm:flex flex-col leading-tight">
                  <strong className="text-xs font-semibold text-[#24342a] whitespace-nowrap">
                    {activeOutlet.name}
                  </strong>
                  <span className="text-[10px] text-[#6f7b72] whitespace-nowrap">
                    {activeOutlet.city} · Active outlet
                  </span>
                </div>
                <ChevronDown size={14} className="text-[#6f7b72] shrink-0" />
              </button>

              {showOutlet && (
                <div className="outlet-menu absolute right-0 top-full mt-1.5 w-60 z-50">
                  {outlets.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => {
                        setActiveOutletId(o.id);
                        setShowOutlet(false);
                      }}
                    >
                      {o.name} · {o.city}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setShowOutlet(false);
                      router.push("/dashboard/outlets");
                    }}
                  >
                    + Manage / add outlet
                  </button>
                </div>
              )}
            </div>

            <RealtimeStatusBadge />

            <button
              type="button"
              onClick={() => {
                const next = !soundMuted;
                setSoundMuted(next);
                try {
                  localStorage.setItem("findine_order_sound_muted", next ? "1" : "0");
                } catch {
                  // ignore
                }
                if (!next && typeof Notification !== "undefined" && Notification.permission === "default") {
                  Notification.requestPermission().catch(() => {});
                }
              }}
              className={`h-8 w-8 rounded-lg border flex items-center justify-center transition shrink-0 ${
                soundMuted
                  ? "bg-white border-[#e3e7df] text-[#8a948c]"
                  : "bg-[#eaf3ec] border-[#dce9df] text-[#176B50]"
              }`}
              title={soundMuted ? "Unmute live order alerts" : "Mute live order sound alerts"}
              aria-label="Toggle live order alert sound"
            >
              {soundMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

            <Link
              href="/dashboard/billing"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition whitespace-nowrap shadow-xs ${
                billingSummary?.decision.effective_status === "PAYMENT_DUE" ||
                billingSummary?.decision.effective_status === "ADMIN_BLOCKED" ||
                billingSummary?.decision.effective_status === "SUSPENDED" ||
                isBillingOverdue
                  ? "bg-[#DC2626] border-[#B91C1C] text-white hover:bg-[#B91C1C] animate-pulse"
                  : billingSummary?.decision.effective_status === "TEMPORARY_ACCESS"
                  ? "bg-[#C27D1A] border-[#9C6514] text-white hover:bg-[#9C6514]"
                  : "bg-[#176B50] border-[#115E43] text-white hover:bg-[#115E43]"
              }`}
              title={
                billingSummary
                  ? `Wallet · Day ${billingSummary.days_elapsed} of ${billingSummary.subscription.billing_cycle_days} (${billingSummary.decision.effective_status})`
                  : `Wallet · Day ${daysSinceBillingCycle} of 30`
              }
            >
              <Wallet size={14} />
              <span>Wallet</span>
            </Link>
          </div>
        </header>

        <div className="page-content">
          {liveOrderBanner && (
            <div className="mb-3 rounded-xl bg-[#176B50] text-white px-4 py-2.5 flex items-center justify-between gap-3 shadow-md">
              <div className="text-xs font-semibold">
                Live Order Received: <strong>{liveOrderBanner.orderNumber}</strong> ·{" "}
                {liveOrderBanner.tableLabel}
                {liveOrderBanner.total > 0 ? ` · ₹${liveOrderBanner.total.toFixed(2)}` : ""}
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard/kds"
                  className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold transition"
                >
                  View KDS
                </Link>
                <button
                  type="button"
                  onClick={() => setLiveOrderBanner(null)}
                  className="text-white/80 hover:text-white"
                  aria-label="Dismiss new order toast"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
          {!isAdminViewing &&
          billingSummary?.decision.effective_status === "TEMPORARY_ACCESS" && (
            <div className="mb-4 rounded-xl border border-[#E9A23B]/45 bg-[#FFF8EB] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#74480A]">
                <strong>Temporary Access Active</strong> until{" "}
                <strong>{billingSummary.decision.temp_access_expires_ist}</strong>{" "}
                {billingSummary.decision.has_unpaid_invoice
                  ? `· Pending Payment: ₹${billingSummary.decision.amount_due.toFixed(2)}`
                  : ""}
              </div>
              <Link
                href="/dashboard/billing"
                className="px-3 py-1 rounded-lg bg-[#176B50] text-white font-semibold hover:bg-[#115E43] transition"
              >
                Complete Payment
              </Link>
            </div>
          )}

          {adminBlocked ||
          (!isAdminViewing &&
            billingSummary &&
            !billingSummary.decision.allowed &&
            (billingSummary.decision.effective_status === "ADMIN_BLOCKED" ||
              billingSummary.decision.effective_status === "SUSPENDED")) ? (
            <div className="dineos-panel max-w-lg mx-auto mt-12 p-8 text-center space-y-4 border-red-200">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
                !
              </div>
              <h2 className="text-lg font-bold text-red-700">
                {billingSummary?.decision.title || "Account Blocked by Findine Admin"}
              </h2>
              <p className="text-xs text-[#6f7b72] leading-relaxed">
                {billingSummary?.decision.message ||
                  `Access for ${org.name} (${org.email}) has been suspended by the platform administrator. Please contact 7359399121 or findine.cafe@gmail.com.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  className="dineos-btn dineos-btn-secondary"
                >
                  Support
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/auth/login", { method: "DELETE" }).catch(() => {});
                    router.replace("/login");
                  }}
                  className="dineos-btn dineos-btn-primary"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : !isAdminViewing &&
            billingSummary &&
            !billingSummary.decision.allowed &&
            billingSummary.decision.effective_status === "PAYMENT_DUE" &&
            pathname !== "/dashboard/billing" &&
            !pathname.startsWith("/dashboard/billing/") ? (
            <div className="dineos-panel max-w-xl mx-auto mt-8 p-6 sm:p-8 space-y-5 border-red-200 shadow-lg">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-red-50 text-[#DC2626] flex items-center justify-center shrink-0">
                  <Wallet size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#17211D]">
                    Your Findine billing cycle has ended.
                  </h2>
                  <p className="text-xs text-[#6f7b72] mt-1 leading-relaxed">
                    Your 30-day usage period has ended. Please complete your pending payment to continue using Findine.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3">
                  <div className="text-[10px] font-bold text-[#748078] uppercase">Restaurant Name</div>
                  <div className="font-bold text-[#17211D] mt-0.5">{billingSummary.restaurant_name}</div>
                </div>
                <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3">
                  <div className="text-[10px] font-bold text-[#748078] uppercase">Billing Period (IST)</div>
                  <div className="font-semibold text-[#17211D] mt-0.5">
                    {billingSummary.cycle_start_ist} → {billingSummary.cycle_end_ist}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3">
                  <div className="text-[10px] font-bold text-[#748078] uppercase">Total Billable Orders</div>
                  <div className="font-bold text-[#17211D] mt-0.5">
                    {billingSummary.due_invoice?.total_billable_orders ?? billingSummary.current_cycle_orders} orders (₹{billingSummary.subscription.price_per_order}/order)
                  </div>
                </div>
                <div className="rounded-xl bg-[#FFF4F4] border border-red-200 p-3">
                  <div className="text-[10px] font-bold text-[#B42F2F] uppercase">Total Amount Payable</div>
                  <div className="text-lg font-extrabold text-[#DC2626] mt-0.5 tabular-nums">
                    ₹{billingSummary.decision.amount_due.toFixed(2)}
                  </div>
                </div>
              </div>

              <p className="text-[11px] font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">
                Your restaurant account is temporarily restricted until payment is completed. Payment status: {(billingSummary.due_invoice?.payment_status || "unpaid").replace(/_/g, " ").toUpperCase()}.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  className="dineos-btn dineos-btn-secondary text-xs"
                >
                  Contact Support
                </button>
                <Link
                  href="/dashboard/billing"
                  className="dineos-btn dineos-btn-primary text-sm px-6 py-2.5"
                >
                  Pay Now
                </Link>
              </div>
            </div>
          ) : blockedCode ? (
            <div className="dineos-panel max-w-lg mx-auto mt-12 p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
                !
              </div>
              <h2 className="text-lg font-bold text-[#24342a]">
                Access Denied — Workspace Isolation
              </h2>
              <p className="text-xs text-[#6f7b72] leading-relaxed">
                Workspace code <strong>{blockedCode}</strong> does not match your authenticated account (<strong>{org.tenant_code}</strong>). You cannot access another user&apos;s dashboard.
              </p>
              <Link
                href={
                  isWaiter
                    ? "/dashboard/pos"
                    : isChef
                    ? "/dashboard/kds"
                    : `/dashboard?code=${org.tenant_code}`
                }
                onClick={() => setBlockedCode(null)}
                className="dineos-btn dineos-btn-primary"
              >
                {isWaiter
                  ? "Return to Order Counter"
                  : isChef
                  ? "Return to Kitchen display"
                  : `Return to My Dashboard (${org.tenant_code})`}
              </Link>
            </div>
          ) : isAccessControlled ? (
            <div className="dineos-panel max-w-lg mx-auto mt-12 p-8 text-center space-y-4 border-amber-200">
              <div className="w-12 h-12 rounded-2xl bg-[#fff4e9] text-[#b77a42] flex items-center justify-center mx-auto">
                <Lock size={22} />
              </div>
              <h2 className="text-xl font-bold text-[#24342a]">
                {isSuspendedStaff ? "Staff Access Suspended" : "Access Controlled"}
              </h2>
              <p className="text-xs text-[#6f7b72] leading-relaxed">
                {isSuspendedStaff ? (
                  <>
                    Your staff account (<strong>{sessionEmail}</strong>) has been suspended by the restaurant owner.
                  </>
                ) : (
                  <>
                    Signed in with role <strong className="uppercase">{effectiveRole}</strong> ({sessionEmail || "staff account"}). Access to <strong>{activeLabel}</strong> is restricted for your role.
                  </>
                )}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {!isSuspendedStaff && (
                  <Link
                    href={safeLandingHref}
                    className="dineos-btn dineos-btn-primary"
                  >
                    {isChef ? "Open Kitchen display →" : "Open Order Counter →"}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      localStorage.removeItem("findine_active_tenant_code");
                      localStorage.removeItem("findine_admin_impersonate");
                    } catch {
                      // ignore
                    }
                    await fetch("/api/auth/login", { method: "DELETE" }).catch(() => {});
                    router.replace("/login");
                  }}
                  className="dineos-btn dineos-btn-secondary"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="relative">
              {activePendingHref && activePendingHref !== pathname && (
                <div className="fixed top-0 left-0 right-0 z-50 h-[2.5px] bg-[#E8EFE5] overflow-hidden pointer-events-none">
                  <div className="h-full w-2/5 bg-[#176B50] animate-[dashBar_0.55s_ease-in-out_infinite]" />
                </div>
              )}
              <div
                key={pathname}
                className="animate-[dashPageEnter_90ms_ease-out]"
              >
                <BillingSummaryContext.Provider value={billingSummary}>
                  {children}
                </BillingSummaryContext.Provider>
              </div>
              <style>{`
                @keyframes dashPageEnter {
                  from { opacity: 0.94; }
                  to { opacity: 1; }
                }
                @keyframes dashBar {
                  0% { transform: translateX(-100%); }
                  100% { transform: translateX(300%); }
                }
              `}</style>
            </div>
          )}
        </div>
      </main>

      {/* Help & Support Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#e9ede7] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CircleHelp size={18} className="text-[#246c4f]" />
                <h3 className="text-sm font-bold text-[#24342a]">Help &amp; Support</h3>
              </div>
              <button
                onClick={() => setHelpOpen(false)}
                className="text-[#8a948c] hover:text-[#202a24]"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#6f7b72]">
              Need assistance with your restaurant dashboard? Contact our support team directly:
            </p>
            <div className="space-y-2.5">
              <a
                href="tel:7359399121"
                className="flex items-center gap-3 p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] hover:border-[#246c4f] transition"
              >
                <div className="w-8 h-8 rounded-lg bg-[#eaf3ec] text-[#1f694c] flex items-center justify-center shrink-0">
                  <Phone size={15} />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#8a948c]">
                    Phone
                  </div>
                  <div className="text-xs font-bold text-[#24342a]">7359399121</div>
                </div>
              </a>
              <a
                href="mailto:support@findine.indevs.in"
                className="flex items-center gap-3 p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] hover:border-[#246c4f] transition"
              >
                <div className="w-8 h-8 rounded-lg bg-[#eaf3ec] text-[#1f694c] flex items-center justify-center shrink-0">
                  <Mail size={15} />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#8a948c]">
                    Email
                  </div>
                  <div className="text-xs font-bold text-[#24342a]">
                    support@findine.indevs.in
                  </div>
                </div>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Command Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#e9ede6] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#edf0eb]">
              <Search size={16} className="text-[#8a948c]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules"
                className="flex-1 bg-transparent text-sm text-[#202a24] focus:outline-none"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="text-xs text-[#8a948c]"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filteredNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    onClick={() => {
                      router.push(item.href);
                      setSearchOpen(false);
                      setSearchQuery("");
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-[#202a24] hover:bg-[#eaf3ec] hover:text-[#1f694c] text-left transition"
                  >
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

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
  QrCode,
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
  CreditCard,
  LogOut,
  Lock,
  Plus,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { FindineLoader } from "@/components/FindineLoader";
import { TimeAgo } from "@/components/TimeAgo";
import "@/app/dashboard/dashboard.css";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  group: "WORKSPACE" | "MANAGE" | "GROW" | "PREFERENCES";
  badge?: string;
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    org,
    outlets,
    activeOutlet,
    staff,
    tables,
    outstandingPlatformFee,
    daysSinceBillingCycle,
    isBillingOverdue,
    settlePlatformFees,
    setActiveOutletId,
    switchWorkspace,
    orders,
    ledger,
    notifications,
    markNotificationsRead,
  } = useDineos();

  const [mobileNav, setMobileNav] = useState(false);
  const [showOutlet, setShowOutlet] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [blockedCode, setBlockedCode] = useState<string | null>(null);
  const [adminBlocked, setAdminBlocked] = useState(false);
  const [billingPopupDismissed, setBillingPopupDismissed] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdminViewing, setIsAdminViewing] = useState(false);
  const [sessionEmail, setSessionEmail] = useState("");
  const [sessionRole, setSessionRole] = useState("");

  const staffRef = useRef(staff);
  staffRef.current = staff;
  const switchWorkspaceRef = useRef(switchWorkspace);
  switchWorkspaceRef.current = switchWorkspace;
  const lastBlockedCheckCodeRef = useRef("");
  const lastAdminSyncKeyRef = useRef("");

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
          const resolvedRole = matchesOwner
            ? "owner"
            : (activeStaffMember?.role || d?.session?.role || "owner").toLowerCase();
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

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref) return;
    const maxWait = setTimeout(() => {
      setPendingHref(null);
    }, 850);
    return () => clearTimeout(maxWait);
  }, [pendingHref]);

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
      "/dashboard/analytics",
      "/dashboard/staff",
      "/dashboard/outlets",
      "/dashboard/payments",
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
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get("code");
    if (
      codeParam &&
      org.tenant_code &&
      codeParam.trim().toUpperCase() !== org.tenant_code.toUpperCase()
    ) {
      setBlockedCode(codeParam.trim().toUpperCase());
    } else {
      setBlockedCode(null);
    }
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
        setShowNotifications(false);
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
    { label: "Take Payments", href: "/dashboard/payments", icon: CreditCard, group: "WORKSPACE" },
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
  const matchedStaffRole = staff.find(
    (st) => st.email?.trim().toLowerCase() === sEmailNorm && st.is_active
  )?.role;
  const effectiveRole =
    isAdminViewing || isRegisteredOwner
      ? "owner"
      : (matchedStaffRole || sessionRole || "owner").toLowerCase();

  // Owner & Manager have full access; Waiter sees only POS (/dashboard/pos); Chef sees only KDS (/dashboard/kds)
  const isWaiter = !isAdminViewing && !isRegisteredOwner && effectiveRole === "waiter";
  const isChef = !isAdminViewing && !isRegisteredOwner && effectiveRole === "kitchen";
  const isRestrictedRole = isWaiter || isChef;
  const isAccessControlled =
    (isWaiter && pathname !== "/dashboard/pos") ||
    (isChef && pathname !== "/dashboard/kds");

  if (initialLoading || !authChecked) {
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

        <div className="px-1 mb-3">
          <Link
            href={isChef ? "/dashboard/kds" : "/dashboard/pos"}
            prefetch={true}
            onClick={() => {
              setMobileNav(false);
              setShowOutlet(false);
              setShowNotifications(false);
            }}
            className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#C4EED0] hover:bg-[#B4E5C2] text-[#072711] text-[13px] font-semibold shadow-[0_1px_3px_rgba(25,28,26,0.12)] hover:shadow-[0_3px_10px_rgba(25,28,26,0.16)] transition-all duration-150"
          >
            {isChef ? <ChefHat size={18} strokeWidth={2} /> : <Plus size={18} strokeWidth={2.2} />}
            <span>{isChef ? "Kitchen Queue" : "New Order"}</span>
          </Link>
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
                    const active = (pendingHref ?? pathname) === item.href;
                    const lockedForRole =
                      (isWaiter && item.href !== "/dashboard/pos") ||
                      (isChef && item.href !== "/dashboard/kds");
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
                          setShowNotifications(false);
                          if (pathname !== item.href) {
                            setPendingHref(item.href);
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
          <div className="rounded-2xl bg-white border border-[#E1E7E2] px-3 py-2.5 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(25,28,26,0.03)]">
            <div className="w-8 h-8 rounded-full bg-[#C4EED0] text-[#072711] font-semibold text-xs flex items-center justify-center shrink-0">
              {(org.name || "F").charAt(0).toUpperCase()}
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
                placeholder="Search orders, modules..."
                onClick={() => setSearchOpen(true)}
              />
              <kbd>⌘ K</kbd>
            </div>

            <div className="relative">
              <button
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white border border-[#DDE4DD] hover:bg-[#E8EFE9] transition text-left cursor-pointer"
                onClick={() => {
                  setShowNotifications(false);
                  setShowOutlet((p) => !p);
                }}
              >
                <div className="w-7 h-7 rounded-full bg-[#C4EED0] text-[#072711] flex items-center justify-center shrink-0">
                  <Store size={14} />
                </div>
                <div className="hidden sm:flex flex-col leading-tight">
                  <strong className="text-xs font-semibold text-[#191C1A] whitespace-nowrap">
                    {activeOutlet.name}
                  </strong>
                  <span className="text-[10px] text-[#5C655E] whitespace-nowrap">
                    {activeOutlet.city} · Active outlet
                  </span>
                </div>
                <ChevronDown size={14} className="text-[#424943] shrink-0" />
              </button>

              {showOutlet && (
                <div className="outlet-menu absolute right-0 top-full mt-2 w-64 z-50 rounded-2xl border border-[#DCE3DC] shadow-xl">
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

            <Link
              href="/dashboard/billing"
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium transition whitespace-nowrap shadow-xs ${
                isBillingOverdue
                  ? "bg-[#B3261E] text-white hover:bg-[#991B1B] animate-pulse"
                  : "bg-[#146C2E] text-white hover:bg-[#0F5323]"
              }`}
              title={
                isBillingOverdue
                  ? `30-day billing cycle due (${daysSinceBillingCycle} days)`
                  : `Wallet · Day ${daysSinceBillingCycle} of 30`
              }
            >
              <Wallet size={15} />
              <span>Wallet</span>
            </Link>
          </div>
        </header>

        <div className="page-content">
          {adminBlocked ? (
            <div className="dineos-panel max-w-lg mx-auto mt-12 p-8 text-center space-y-4 border-red-200">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
                !
              </div>
              <h2 className="text-lg font-bold text-red-700">
                Account Blocked by Findine Admin
              </h2>
              <p className="text-xs text-[#6f7b72] leading-relaxed">
                Access for <strong>{org.name}</strong> ({org.email}) has been suspended by the platform administrator. Please contact 7359399121 or support@findine.indevs.in.
              </p>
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
                Access Controlled
              </h2>
              <p className="text-xs text-[#6f7b72] leading-relaxed">
                Signed in as a <strong>{isChef ? "Chef" : "Waiter"}</strong> ({sessionEmail || "staff account"}).{" "}
                {isChef
                  ? "Chef accounts can only open the Kitchen display page."
                  : "Waiter accounts can only open the Order Counter page."}{" "}
                Access to <strong>{activeLabel}</strong> and other management pages is restricted.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <Link
                  href={isChef ? "/dashboard/kds" : "/dashboard/pos"}
                  className="dineos-btn dineos-btn-primary"
                >
                  {isChef ? "Open Kitchen display →" : "Open Order Counter →"}
                </Link>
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
              {pendingHref && pendingHref !== pathname && (
                <div className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-[#C4EED0] overflow-hidden pointer-events-none">
                  <div className="h-full w-2/5 bg-[#146C2E] animate-[dashBar_0.55s_cubic-bezier(0.2,0,0,1)_infinite]" />
                </div>
              )}
              <div
                key={pathname}
                className="animate-[dashPageEnter_90ms_ease-out]"
              >
                {children}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] bg-white border border-[#DCE3DC] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CircleHelp size={20} className="text-[#146C2E]" />
                <h3 className="text-base font-semibold text-[#191C1A]">Help &amp; Support</h3>
              </div>
              <button
                onClick={() => setHelpOpen(false)}
                className="p-1.5 rounded-full text-[#424943] hover:bg-[#E8EFE9]"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-[#424943]">
              Need assistance with your restaurant dashboard? Contact our support team directly:
            </p>
            <div className="space-y-2.5">
              <a
                href="tel:7359399121"
                className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F0F5F1] border border-[#DDE5DE] hover:border-[#146C2E] transition"
              >
                <div className="w-9 h-9 rounded-full bg-[#C4EED0] text-[#072711] flex items-center justify-center shrink-0">
                  <Phone size={15} />
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5C655E]">
                    Phone
                  </div>
                  <div className="text-xs font-semibold text-[#191C1A]">7359399121</div>
                </div>
              </a>
              <a
                href="mailto:support@findine.indevs.in"
                className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F0F5F1] border border-[#DDE5DE] hover:border-[#146C2E] transition"
              >
                <div className="w-9 h-9 rounded-full bg-[#C4EED0] text-[#072711] flex items-center justify-center shrink-0">
                  <Mail size={15} />
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5C655E]">
                    Email
                  </div>
                  <div className="text-xs font-semibold text-[#191C1A]">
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
          className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[28px] bg-white border border-[#DCE3DC] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E1E7E2] bg-[#F6FAF7]">
              <Search size={18} className="text-[#424943]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to POS, Orders, KDS, Inventory, Menu..."
                className="flex-1 bg-transparent text-sm text-[#191C1A] focus:outline-none"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="text-xs font-medium px-2.5 py-1 rounded-full bg-white border border-[#DDE4DD] text-[#424943]"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2.5 space-y-0.5">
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
                    className="w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium text-[#191C1A] hover:bg-[#C4EED0]/60 hover:text-[#072711] text-left transition"
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {isBillingOverdue && !billingPopupDismissed && !isRestrictedRole && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[28px] bg-white border border-[#F2B8B5] shadow-2xl overflow-hidden">
            <div className="bg-[#B3261E] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Wallet size={18} />
                <span className="font-semibold text-sm">30-Day Software Bill Due</span>
              </div>
              <button
                onClick={() => setBillingPopupDismissed(true)}
                className="p-1 rounded-full text-white/85 hover:bg-white/10"
                aria-label="Close billing reminder"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-[#424943] leading-relaxed">
                Your 30-day billing cycle (<strong>{daysSinceBillingCycle} days</strong>) has completed. Please settle your ₹1 per order software bill to reset your Wallet to green.
              </p>
              <div className="rounded-2xl bg-[#FCE8E6] border border-[#F9DEDC] p-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#601410]">
                  Total Software Bill Due
                </span>
                <span className="text-xl font-bold text-[#B3261E] tabular-nums">
                  ₹{outstandingPlatformFee.toFixed(2)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  onClick={() => {
                    setBillingPopupDismissed(true);
                    router.push("/dashboard/billing");
                  }}
                  className="px-4 py-2 rounded-full border border-[#C2C9C2] text-xs font-medium text-[#191C1A] hover:bg-[#E8EFE9] transition"
                >
                  View Bill Details
                </button>
                <button
                  onClick={() => {
                    settlePlatformFees();
                    setBillingPopupDismissed(true);
                  }}
                  className="px-5 py-2 rounded-full bg-[#146C2E] text-white text-xs font-medium hover:bg-[#0F5323] transition"
                >
                  Pay ₹{outstandingPlatformFee.toFixed(2)} Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

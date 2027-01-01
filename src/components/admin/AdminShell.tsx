"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ChefHat,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  Gift,
  HeartPulse,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  MonitorSmartphone,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  QrCode,
  ReceiptIndianRupee,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  TrendingUp,
  UserCheck,
  Users,
  X,
  RefreshCw,
} from "lucide-react";
import { useAdmin } from "./AdminContext";
import { RealtimeStatusBadge } from "@/components/RealtimeStatusBadge";
import { realtimeManager } from "@/lib/realtimeClient";
import { ROLE_LABELS, type AdminPermission } from "@/lib/adminTypes";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
  perm?: AdminPermission;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  // Core
  { label: "Overview", href: "/admin", icon: LayoutDashboard, group: "Core", perm: "overview:read" },
  { label: "Live Activity", href: "/admin/live-activity", icon: Activity, group: "Core", perm: "overview:read" },

  // Tenants & Commerce
  { label: "Restaurants", href: "/admin/restaurants", icon: Building2, group: "Tenants", perm: "tenants:read" },
  { label: "Restaurant Applications", href: "/admin/applications", icon: ClipboardCheck, group: "Tenants", perm: "tenants:read" },
  { label: "Outlets & Branches", href: "/admin/outlets", icon: Store, group: "Tenants", perm: "outlets:read" },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag, group: "Tenants", perm: "orders:read" },

  // Finance
  { label: "Revenue & Billing", href: "/admin/revenue", icon: ReceiptIndianRupee, group: "Finance", perm: "billing:read" },
  { label: "Billing & Access Control", href: "/admin/billing-access", icon: ShieldCheck, group: "Finance", perm: "billing:read" },
  { label: "Payments & UPI", href: "/admin/payments", icon: CreditCard, group: "Finance", perm: "payments:read" },
  { label: "Customers", href: "/admin/customers", icon: Users, group: "Finance", perm: "customers:read" },

  // Product & Operations
  { label: "Feature Usage", href: "/admin/features", icon: BarChart3, group: "Operations", perm: "analytics:read" },
  { label: "POS Monitoring", href: "/admin/pos", icon: MonitorSmartphone, group: "Operations", perm: "operations:read" },
  { label: "QR Ordering", href: "/admin/qr-ordering", icon: QrCode, group: "Operations", perm: "operations:read" },
  { label: "Kitchen Display System", href: "/admin/kds", icon: ChefHat, group: "Operations", perm: "operations:read" },
  { label: "Inventory & Recipes", href: "/admin/inventory", icon: Package, group: "Operations", perm: "operations:read" },
  { label: "SMS Monitoring", href: "/admin/sms", icon: MessageSquare, group: "Operations", perm: "operations:read" },
  { label: "GST & Printing", href: "/admin/gst-printing", icon: FileSpreadsheet, group: "Operations", perm: "operations:read" },
  { label: "Loyalty & Coupons", href: "/admin/loyalty", icon: Gift, group: "Operations", perm: "operations:read" },
  { label: "Google Reviews", href: "/admin/reviews", icon: Star, group: "Operations", perm: "operations:read" },

  // Growth & Support
  { label: "Marketing & Growth", href: "/admin/marketing", icon: TrendingUp, group: "Growth", perm: "analytics:read" },
  { label: "Retention & Churn", href: "/admin/retention", icon: UserCheck, group: "Growth", perm: "analytics:read" },
  { label: "Support Tickets", href: "/admin/support", icon: Inbox, group: "Growth", perm: "support:read" },
  { label: "Notifications", href: "/admin/notifications", icon: Bell, group: "Growth", perm: "overview:read" },

  // Platform & Security
  { label: "System Health", href: "/admin/system-health", icon: HeartPulse, group: "Platform", perm: "system:read" },
  { label: "API & Integrations", href: "/admin/integrations", icon: Plug, group: "Platform", perm: "integrations:read" },
  { label: "Admin Users & Permissions", href: "/admin/users", icon: Shield, group: "Platform", perm: "users:manage" },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText, group: "Platform", perm: "audit:read" },
  { label: "Security", href: "/admin/security", icon: Lock, group: "Platform", perm: "security:read" },
  { label: "Platform Settings", href: "/admin/settings", icon: Settings, group: "Platform", perm: "settings:read" },
];

const NAV_GROUPS = ["Core", "Tenants", "Finance", "Operations", "Growth", "Platform"];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, loading, can, logout } = useAdmin();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  useEffect(() => {
    if (!session) return;
    const fetchNotifs = () => {
      fetch("/api/admin/notifications", { cache: "no-store" })
        .then((r) => (r.ok ? r.json().catch(() => null) : null))
        .then((d) => {
          if (typeof d?.unread_count === "number") setUnreadNotifs(d.unread_count);
        })
        .catch(() => {});
    };
    fetchNotifs();
    const unsub = realtimeManager.subscribe({
      authScope: "admin",
      onEvent: () => fetchNotifs(),
      onReconcile: () => fetchNotifs(),
    });
    return () => unsub();
  }, [session, pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  if (loading || !session) {
    return (
      <div className="min-h-screen bg-[#F7F9F8] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 rounded-xl bg-[#176B50] text-white flex items-center justify-center shadow-sm">
            <RefreshCw className="w-4 h-4 animate-spin" />
          </div>
          <p className="text-xs font-medium text-[#748078]">
            Verifying administrator session...
          </p>
        </div>
      </div>
    );
  }

  const activeNav =
    ADMIN_NAV_ITEMS.find((i) => i.href === pathname) ||
    (pathname.startsWith("/admin/restaurants/")
      ? { label: "Restaurant 360°", group: "Tenants", href: pathname }
      : { label: "Overview", group: "Core", href: "/admin" });

  const searchResults = ADMIN_NAV_ITEMS.filter(
    (item) =>
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.group.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F7F9F8] text-[#17211D] flex">
      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/30 backdrop-blur-[1px] z-40 lg:hidden"
          aria-label="Close navigation"
        />
      )}

      {/* Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen bg-[#FFFFFF] border-r border-[#E7ECE8] flex flex-col transition-all duration-200 ${
          collapsed ? "lg:w-[68px]" : "lg:w-[252px]"
        } ${
          mobileOpen ? "translate-x-0 w-[264px]" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-14 px-3.5 border-b border-[#E7ECE8] flex items-center justify-between gap-2 shrink-0">
          <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#176B50] text-white font-bold text-sm flex items-center justify-center shrink-0">
              F
            </div>
            {(!collapsed || mobileOpen) && (
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#17211D] leading-tight truncate">
                  Findine Admin
                </div>
                <div className="text-[10px] font-medium text-[#748078] truncate">
                  Control Centre
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 rounded-lg text-[#748078] hover:bg-[#F7F9F8]"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-[#748078] hover:text-[#17211D] hover:bg-[#F7F9F8]"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
          {NAV_GROUPS.map((group) => {
            const items = ADMIN_NAV_ITEMS.filter((i) => i.group === group);
            return (
              <div key={group}>
                {(!collapsed || mobileOpen) && (
                  <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#748078]">
                    {group}
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === "/admin"
                        ? pathname === "/admin"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const allowed = !item.perm || can(item.perm);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        title={collapsed && !mobileOpen ? item.label : undefined}
                        className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition ${
                          active
                            ? "bg-[#176B50]/10 text-[#124B3B] font-semibold"
                            : allowed
                            ? "text-[#424E47] hover:bg-[#F7F9F8] hover:text-[#17211D]"
                            : "text-[#9AA59E] hover:bg-[#F7F9F8]"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? "text-[#176B50]" : allowed ? "text-[#748078]" : "text-[#B5BEB8]"
                          }`}
                        />
                        {(!collapsed || mobileOpen) && (
                          <>
                            <span className="truncate flex-1">{item.label}</span>
                            {!allowed && <Lock className="w-3 h-3 text-[#B5BEB8] shrink-0" />}
                          </>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {(!collapsed || mobileOpen) && (
          <div className="p-3 border-t border-[#E7ECE8] bg-[#FBFDFB] shrink-0">
            <div className="flex items-center justify-between text-[11px] text-[#748078]">
              <span className="font-medium">Pricing Model</span>
              <span className="font-semibold text-[#176B50]">₹0 + ₹1/order</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-[#FFFFFF]/95 backdrop-blur border-b border-[#E7ECE8] px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-[#E7ECE8] text-[#17211D]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-[#748078] hidden sm:inline">{activeNav.group}</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#B5BEB8] hidden sm:inline shrink-0" />
              <span className="font-semibold text-[#17211D] truncate">
                {activeNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <RealtimeStatusBadge />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 h-8 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs text-[#748078] hover:border-[#CFD8D2] transition"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Jump to module...</span>
              <kbd className="hidden md:inline px-1.5 py-0.5 rounded bg-white border border-[#E7ECE8] text-[10px] font-mono text-[#748078]">
                ⌘K
              </kbd>
            </button>

            <Link
              href="/admin/notifications"
              className="relative h-8 w-8 rounded-lg border border-[#E7ECE8] bg-white flex items-center justify-center text-[#424E47] hover:bg-[#F7F9F8]"
              title="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC4C4C] text-white text-[9px] font-bold flex items-center justify-center">
                  {unreadNotifs > 9 ? "9+" : unreadNotifs}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className="flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-lg border border-[#E7ECE8] bg-white hover:bg-[#F7F9F8] transition"
              >
                <div className="w-6 h-6 rounded-md bg-[#124B3B] text-white text-[11px] font-bold flex items-center justify-center">
                  {(session.name || session.email).charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-[11px] font-semibold text-[#17211D] max-w-[120px] truncate">
                    {session.name}
                  </div>
                </div>
              </button>

              {profileOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-60 rounded-xl bg-white border border-[#E7ECE8] shadow-xl py-2 z-50"
                  onMouseLeave={() => setProfileOpen(false)}
                >
                  <div className="px-3.5 py-2 border-b border-[#E7ECE8]">
                    <div className="text-xs font-semibold text-[#17211D] truncate">
                      {session.name}
                    </div>
                    <div className="text-[11px] text-[#748078] truncate">{session.email}</div>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-[#176B50]/10 text-[#124B3B] text-[10px] font-semibold">
                      {ROLE_LABELS[session.role] || session.role}
                    </span>
                  </div>
                  <div className="p-1">
                    <Link
                      href="/admin/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#17211D] hover:bg-[#F7F9F8]"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#748078]" /> Platform Settings
                    </Link>
                    <Link
                      href="/admin/audit-logs"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#17211D] hover:bg-[#F7F9F8]"
                    >
                      <ScrollText className="w-3.5 h-3.5 text-[#748078]" /> Audit Logs
                    </Link>
                    <Link
                      href="/dashboard"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#17211D] hover:bg-[#F7F9F8]"
                    >
                      <Store className="w-3.5 h-3.5 text-[#748078]" /> Open Owner Workspace
                    </Link>
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-[#DC4C4C] hover:bg-[#DC4C4C]/5"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-6 py-5 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Search Modal (⌘K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/35 backdrop-blur-[1px] flex items-start justify-center pt-[12vh] p-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#E7ECE8] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E7ECE8]">
              <Search className="w-4 h-4 text-[#748078]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search admin modules"
                className="flex-1 text-sm text-[#17211D] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-[#748078] hover:text-[#17211D]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
              {searchResults.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      router.push(item.href);
                      setSearchOpen(false);
                      setSearchQuery("");
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left hover:bg-[#F7F9F8]"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-medium text-[#17211D]">
                      <Icon className="w-4 h-4 text-[#176B50]" />
                      {item.label}
                    </span>
                    <span className="text-[10px] font-medium text-[#748078]">{item.group}</span>
                  </button>
                );
              })}
              {searchResults.length === 0 && (
                <div className="py-8 text-center text-xs text-[#748078]">
                  No modules match &ldquo;{searchQuery}&rdquo;.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

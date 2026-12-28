"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  ShoppingCart,
  ShoppingBag,
  Utensils,
  FileText,
  ChefHat,
  Store,
  CreditCard,
  BarChart3,
  Lock,
  ArrowRight,
  CheckCircle2,
  Eye,
  Menu,
  X,
  Plus,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import "@/app/dashboard/dashboard.css";

type DemoTab =
  | "overview"
  | "pos"
  | "orders"
  | "tables"
  | "menu"
  | "kds"
  | "branches"
  | "payments"
  | "analytics";

const DEMO_MENU = [
  { id: "m1", name: "Artisanal Cappuccino", cat: "Espresso Bar", price: 180, station: "Coffee Bar" },
  { id: "m2", name: "Iced Pour-Over", cat: "Espresso Bar", price: 210, station: "Coffee Bar" },
  { id: "m3", name: "Truffle Mushroom Toast", cat: "Kitchen", price: 320, station: "Hot Kitchen" },
  { id: "m4", name: "Butter Croissant", cat: "Bakery", price: 160, station: "Bakery" },
];

const DEMO_ORDERS = [
  { id: "ORD-4012", table: "Table T2", items: "2x Cappuccino, 1x Croissant", total: 520, status: "preparing", pay: "YouPI-PG UPI" },
  { id: "ORD-4011", table: "Table T5", items: "1x Truffle Toast, 1x Iced Pour-Over", total: 530, status: "ready", pay: "YouPI-PG UPI" },
  { id: "ORD-4010", table: "Takeaway", items: "1x Butter Croissant", total: 160, status: "completed", pay: "Cash" },
];

export default function LiveDemoPage() {
  const [tab, setTab] = useState<DemoTab>("overview");
  const [readOnlyToast, setReadOnlyToast] = useState("");
  const [mobileNav, setMobileNav] = useState(false);

  const notifyReadOnly = (action: string) => {
    setReadOnlyToast(`Read-Only Demo: "${action}" is disabled for testers. Create a free account to edit your own restaurant.`);
    setTimeout(() => setReadOnlyToast(""), 3200);
  };

  const nav: { id: DemoTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "pos", label: "Order Counter", icon: ShoppingCart },
    { id: "orders", label: "Orders", icon: ShoppingBag },
    { id: "payments", label: "Take Payments", icon: CreditCard },
    { id: "tables", label: "Table QR", icon: Utensils },
    { id: "menu", label: "Menu", icon: FileText },
    { id: "kds", label: "Kitchen Display", icon: ChefHat },
    { id: "branches", label: "Branches", icon: Store },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];

  return (
    <div className="dineos-shell">
      {mobileNav && (
        <button
          type="button"
          className="mobile-scrim"
          onClick={() => setMobileNav(false)}
          aria-label="Close menu"
        />
      )}

      <aside className={`dineos-sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand-lockup">
          <img src="/findine-logo.png" alt="Findine" className="h-8 w-auto object-contain" />
          <button
            type="button"
            className="icon-button sidebar-close"
            onClick={() => setMobileNav(false)}
            aria-label="Close sidebar"
          >
            <X size={17} />
          </button>
        </div>

        <div className="px-1 mb-3">
          <button
            type="button"
            onClick={() => notifyReadOnly("Create New Order")}
            className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#C4EED0] hover:bg-[#B4E5C2] text-[#072711] text-[13px] font-semibold shadow-[0_1px_3px_rgba(25,28,26,0.12)] transition cursor-pointer"
          >
            <Plus size={18} strokeWidth={2.2} />
            <span>New Order</span>
          </button>
        </div>

        <div className="nav-scroll">
          <div className="nav-group">
            <div className="nav-label">LIVE DEMO (READ-ONLY)</div>
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileNav(false);
                  }}
                  className={`nav-link cursor-pointer select-none ${tab === item.id ? "active" : ""}`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="sidebar-bottom">
          <Link
            href="/signup"
            className="w-full py-2.5 px-4 rounded-full bg-[#146C2E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#0F5323] transition"
          >
            Start Free Account <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="icon-button mobile-menu"
              onClick={() => setMobileNav(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C4EED0] text-[#072711] text-xs font-semibold">
              <Eye className="w-3.5 h-3.5" /> Read-Only Demo Mode
            </span>
            <span className="hidden sm:inline text-xs text-[#424943]">
              View-only preview — testers cannot make changes
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="px-4 py-2 rounded-full border border-[#C2C9C2] bg-white text-xs font-medium text-[#191C1A] hover:bg-[#E8EFE9] transition"
            >
              Back to Website
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 rounded-full bg-[#146C2E] text-white text-xs font-medium hover:bg-[#0F5323] transition"
            >
              Create Your Own Account →
            </Link>
          </div>
        </header>

        <div className="page-content space-y-5">
          <div className="rounded-[24px] bg-[#0F3822] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-xs">
            <span className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#C4EED0] shrink-0" />
              <span>
                <strong>Live Demo Preview (View Only):</strong> Explore every screen freely. Editing, deleting, or saving changes is locked in demo mode.
              </span>
            </span>
            <Link href="/signup" className="underline font-semibold text-[#C4EED0]">
              Launch Your Free Restaurant →
            </Link>
          </div>

          {readOnlyToast && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>{readOnlyToast}</span>
            </div>
          )}

          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div className="metric-card">
                  <div className="metric-top">TODAY&apos;S REVENUE</div>
                  <div className="metric-value text-[#1f694c]">{formatINR(23511)}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">CONFIRMED ORDERS</div>
                  <div className="metric-value">124</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">ACTIVE TABLES</div>
                  <div className="metric-value">12 / 18</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top">SUBSCRIPTION</div>
                  <div className="metric-value text-[#1f694c]">₹0/mo</div>
                </div>
              </div>

              <div className="dineos-panel space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#24342a]">Recent Orders (Preview)</h2>
                  <button
                    type="button"
                    onClick={() => notifyReadOnly("Create New Order")}
                    className="dineos-btn border border-[#e3e7df] bg-[#f8f9f5] text-[#6f7b72] cursor-not-allowed"
                  >
                    <Lock className="w-3 h-3" /> New Order (Locked)
                  </button>
                </div>
                <div className="space-y-2">
                  {DEMO_ORDERS.map((o) => (
                    <div
                      key={o.id}
                      className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#24342a]">{o.id}</span> •{" "}
                        <span className="text-[#176B50] font-semibold">{o.table}</span>
                        <div className="text-[11px] text-[#6f7b72] mt-0.5">{o.items}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold">{formatINR(o.total)}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#eaf3ec] text-[#176B50] text-[10px] font-bold uppercase">
                          {o.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "pos" && (
            <div className="dineos-panel space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#24342a]">Order Counter (Read-Only Preview)</h2>
                <span className="text-xs text-[#6f7b72]">View menu &amp; pricing layout</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {DEMO_MENU.map((m) => (
                  <div key={m.id} className="p-4 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] space-y-2">
                    <div className="text-[10px] font-bold uppercase text-[#176B50]">{m.cat}</div>
                    <div className="text-xs font-bold text-[#24342a]">{m.name}</div>
                    <div className="text-sm font-bold text-[#176B50]">{formatINR(m.price)}</div>
                    <button
                      type="button"
                      onClick={() => notifyReadOnly(`Add ${m.name}`)}
                      className="w-full py-1.5 rounded-lg bg-white border border-[#e3e7df] text-[11px] font-semibold text-[#6f7b72] cursor-not-allowed"
                    >
                      <Lock className="w-3 h-3 inline mr-1" /> View Only
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "orders" && (
            <div className="dineos-panel space-y-3">
              <h2 className="text-sm font-bold text-[#24342a]">Orders Queue (Read-Only Preview)</h2>
              {DEMO_ORDERS.map((o) => (
                <div
                  key={o.id}
                  className="p-3.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24342a]">{o.id} • {o.table}</div>
                    <div className="text-[#6f7b72]">{o.items} • {o.pay}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#176B50]">{formatINR(o.total)}</span>
                    <button
                      type="button"
                      onClick={() => notifyReadOnly("Change Order Status")}
                      className="px-3 py-1 rounded-lg bg-white border border-[#e3e7df] text-[11px] text-[#6f7b72] cursor-not-allowed"
                    >
                      {o.status.toUpperCase()} (Locked)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "payments" && (
            <div className="dineos-panel space-y-3">
              <h2 className="text-sm font-bold text-[#24342a]">
                Take Payments &amp; YouPI-PG UPI Connector (Read-Only)
              </h2>
              <p className="text-xs text-[#6f7b72]">
                In your own workspace, connect your Merchant UPI ID (VPA) or YouPI-PG server to receive 0%-fee UPI payments directly from table QR orders and counter bills.
              </p>
              <button
                type="button"
                onClick={() => notifyReadOnly("Save UPI Configuration")}
                className="dineos-btn border border-[#e3e7df] bg-[#f8f9f5] text-[#6f7b72] cursor-not-allowed"
              >
                <Lock className="w-3.5 h-3.5" /> Editing UPI Config Locked in Demo
              </button>
            </div>
          )}

          {tab === "tables" && (
            <div className="dineos-panel space-y-3">
              <h2 className="text-sm font-bold text-[#24342a]">Table QR Ordering (Read-Only)</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {["T1", "T2", "T3", "T4"].map((t) => (
                  <div key={t} className="p-4 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] text-center space-y-1">
                    <div className="text-sm font-bold text-[#24342a]">Table {t}</div>
                    <div className="text-[11px] text-[#176B50] font-semibold">QR Active</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "menu" && (
            <div className="dineos-panel space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#24342a]">Menu Builder (Read-Only)</h2>
                <button
                  type="button"
                  onClick={() => notifyReadOnly("Add Menu Item")}
                  className="dineos-btn border border-[#e3e7df] bg-[#f8f9f5] text-[#6f7b72] cursor-not-allowed"
                >
                  <Lock className="w-3 h-3" /> Add Item (Locked)
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DEMO_MENU.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#24342a]">{m.name}</div>
                      <div className="text-[11px] text-[#6f7b72]">{m.cat} • {m.station}</div>
                    </div>
                    <div className="font-bold text-[#176B50]">{formatINR(m.price)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "kds" && (
            <div className="dineos-panel space-y-3">
              <h2 className="text-sm font-bold text-[#24342a]">Kitchen Display System (Read-Only)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DEMO_ORDERS.slice(0, 2).map((o) => (
                  <div key={o.id} className="p-4 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] space-y-2 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span>{o.id} • {o.table}</span>
                      <span className="text-[#176B50] uppercase">{o.status}</span>
                    </div>
                    <div className="text-[#4a594e]">{o.items}</div>
                    <button
                      type="button"
                      onClick={() => notifyReadOnly("Mark KOT Ready")}
                      className="w-full py-1.5 rounded-lg bg-white border border-[#e3e7df] text-[11px] text-[#6f7b72] cursor-not-allowed"
                    >
                      <Lock className="w-3 h-3 inline mr-1" /> Status Update Locked in Demo
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "branches" && (
            <div className="dineos-panel space-y-3">
              <h2 className="text-sm font-bold text-[#24342a]">Branches Management (Read-Only)</h2>
              <div className="p-4 rounded-xl bg-[#f4f8f2] border border-[#246c4f]/30 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-[#24342a]">Sample Cafe — Main Branch</div>
                  <div className="text-[#6f7b72]">Mumbai • GST 2.5% + 2.5% • 80mm</div>
                </div>
                <span className="status-pill status-completed">
                  <CheckCircle2 className="w-3 h-3" /> ACTIVE
                </span>
              </div>
            </div>
          )}

          {tab === "analytics" && (
            <div className="dineos-panel space-y-3">
              <h2 className="text-sm font-bold text-[#24342a]">Analytics &amp; Insights (Read-Only)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-[#f8f9f5] border border-[#e9ede7]">
                  <div className="text-[#6f7b72]">Top Category</div>
                  <div className="text-base font-bold text-[#176B50] mt-1">Espresso Bar (58%)</div>
                </div>
                <div className="p-4 rounded-xl bg-[#f8f9f5] border border-[#e9ede7]">
                  <div className="text-[#6f7b72]">Avg Ticket Size</div>
                  <div className="text-base font-bold text-[#24342a] mt-1">{formatINR(420)}</div>
                </div>
                <div className="p-4 rounded-xl bg-[#f8f9f5] border border-[#e9ede7]">
                  <div className="text-[#6f7b72]">QR Order Share</div>
                  <div className="text-base font-bold text-[#176B50] mt-1">64%</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

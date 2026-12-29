"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Menu,
  X,
  ChevronDown,
  Receipt,
  MonitorSmartphone,
  QrCode,
  ChefHat,
  BookOpen,
  ClipboardList,
  Users,
  Gift,
  Sparkles,
  Layers,
  PlayCircle,
  Coffee,
  UtensilsCrossed,
  BadgeIndianRupee,
  FileText,
  Scale,
  Compass,
  Newspaper,
  HelpCircle,
  Headphones,
  Store,
} from "lucide-react";

type DropdownKey = "product" | "solutions" | "resources" | null;

interface DropdownItem {
  title: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRODUCT_ITEMS: DropdownItem[] = [
  {
    title: "Digital Billing & Receipts",
    description: "Instant GST bills, WhatsApp & thermal receipts",
    href: "/features",
    icon: Receipt,
  },
  {
    title: "Point of Sale (POS)",
    description: "Fast counter billing for dine-in & takeaway",
    href: "/cafe-pos",
    icon: MonitorSmartphone,
  },
  {
    title: "QR Table Ordering",
    description: "Scan, browse & order directly from any table",
    href: "/qr-ordering-system",
    icon: QrCode,
  },
  {
    title: "Kitchen Display (KDS)",
    description: "Auto-confirmed live kitchen tickets & prep flow",
    href: "/kitchen-display-system",
    icon: ChefHat,
  },
  {
    title: "Digital QR Menu",
    description: "Photo-rich menus with variants & add-ons",
    href: "/digital-menu",
    icon: BookOpen,
  },
  {
    title: "Order Management",
    description: "Unified POS, QR & counter order tracking",
    href: "/restaurant-order-management-system",
    icon: ClipboardList,
  },
  {
    title: "Staff & Waiter App",
    description: "Role permissions & instant order-ready alerts",
    href: "/restaurant-staff-management-software",
    icon: Users,
  },
  {
    title: "Cafe Loyalty Program",
    description: "Repeat rewards, coupons & member perks",
    href: "/cafe-loyalty-program-software",
    icon: Gift,
  },
  {
    title: "AI Review Management",
    description: "Google review sync & post-visit reward links",
    href: "/ai-review-management-for-restaurants",
    icon: Sparkles,
  },
  {
    title: "Explore All 18+ Features",
    description: "Complete suite of restaurant & cafe tools",
    href: "/features",
    icon: Layers,
  },
  {
    title: "Live Demo",
    description: "Explore the read-only Findine dashboard",
    href: "/demo",
    icon: PlayCircle,
  },
];

const SOLUTIONS_ITEMS: DropdownItem[] = [
  {
    title: "Cafe Management",
    description: "Built for coffee shops, bakeries & bistros",
    href: "/cafe-management-software",
    icon: Coffee,
  },
  {
    title: "Restaurant Management",
    description: "Floor plans, kitchen flow & recipe inventory",
    href: "/restaurant-management-software",
    icon: UtensilsCrossed,
  },
  {
    title: "Free Restaurant POS",
    description: "₹0/month software subscription for all outlets",
    href: "/free-restaurant-pos",
    icon: MonitorSmartphone,
  },
  {
    title: "Free POS India Edition",
    description: "UPI QR, CGST/SGST & 58mm/80mm printing",
    href: "/best-free-pos-software-india",
    icon: BadgeIndianRupee,
  },
  {
    title: "QR Table Ordering",
    description: "Table-locked QR ordering with zero wrong tables",
    href: "/qr-table-ordering",
    icon: QrCode,
  },
  {
    title: "Free Cafe Software",
    description: "Zero upfront fee with ₹1 per order billing",
    href: "/free-cafe-management-software",
    icon: Store,
  },
];

const RESOURCES_ITEMS: DropdownItem[] = [
  {
    title: "Documentation",
    description: "Setup guides, GST & thermal printer docs",
    href: "/docs",
    icon: FileText,
  },
  {
    title: "Compare vs Others",
    description: "See how Findine saves ₹4,500+/month",
    href: "/compare",
    icon: Scale,
  },
  {
    title: "How to Use Guide",
    description: "Step-by-step walkthrough for your team",
    href: "/how-to-use",
    icon: Compass,
  },
  {
    title: "Blog & Insights",
    description: "Playbooks for modern cafe & dining growth",
    href: "/blog",
    icon: Newspaper,
  },
  {
    title: "FAQ & Answers",
    description: "Common questions on pricing & setup",
    href: "/#faq",
    icon: HelpCircle,
  },
  {
    title: "Contact & 24/7 Support",
    description: "Call 7359399121 or email our team",
    href: "/contact",
    icon: Headphones,
  },
  {
    title: "Discover Cafes",
    description: "Explore live QR ordering & cafe experiences",
    href: "/discover",
    icon: Coffee,
  },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey>(null);
  const [mobileSection, setMobileSection] = useState<DropdownKey>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justHoveredKeyRef = useRef<DropdownKey>(null);
  const hoverGuardTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      if (closeTimer.current) clearTimeout(closeTimer.current);
      if (hoverGuardTimer.current) clearTimeout(hoverGuardTimer.current);
    };
  }, []);

  const openMenu = (key: DropdownKey) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (hoverGuardTimer.current) clearTimeout(hoverGuardTimer.current);
    justHoveredKeyRef.current = key;
    hoverGuardTimer.current = setTimeout(() => {
      justHoveredKeyRef.current = null;
    }, 350);
    setActiveDropdown(key);
  };

  const scheduleClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setActiveDropdown(null), 140);
  };

  const currentItems =
    activeDropdown === "product"
      ? PRODUCT_ITEMS
      : activeDropdown === "solutions"
      ? SOLUTIONS_ITEMS
      : activeDropdown === "resources"
      ? RESOURCES_ITEMS
      : [];

  return (
    <>
      <div className="h-[72px] sm:h-[78px]" aria-hidden="true" />
      <header
        ref={headerRef}
        className="fixed top-3.5 sm:top-5 left-0 right-0 z-[70] w-full px-3.5 sm:px-6 lg:px-8 pointer-events-none"
        onMouseLeave={scheduleClose}
      >
      <div
        className="max-w-6xl mx-auto h-[58px] rounded-[29px] pointer-events-auto relative backdrop-blur-md bg-white/80"
        style={{
          boxShadow:
            "inset 0 1.5px 0 0 rgba(255,255,255,0.9), inset 0 0 0 1px rgba(255,255,255,0.4), inset 0 0 37px 0 rgba(255,255,255,0.08), inset 0 -1px 0 0 rgba(0,45,35,0.08), 0 8px 28px rgba(0,45,35,0.07)",
        }}
      >
        {/* Top gloss highlight */}
        <div
          className="absolute inset-x-0 top-0 h-[29px] rounded-t-[29px] pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.02) 65%, transparent 100%)",
          }}
        />

        <div className="relative z-20 h-full px-4 sm:px-5 flex items-center justify-between gap-2">
          {/* Left: Findine Text Wordmark */}
          <div className="flex items-center shrink-0">
            <Link
              href="/"
              className="flex items-center text-xl font-extrabold tracking-tight text-[#002D23] focus:outline-none"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              <span>Findine</span>
            </Link>
          </div>

          {/* Center: Dropdowns + Links */}
          <nav className="hidden lg:flex items-center gap-0.5 text-[13.5px] font-medium text-[#4E5C56]">
            <Link
              href="/"
              onMouseEnter={() => setActiveDropdown(null)}
              className="px-3 py-1.5 rounded-full hover:text-[#0B1714] hover:bg-[#EBF5EF]/70 transition-colors"
            >
              Home
            </Link>
            {(
              [
                { key: "product" as const, label: "Product" },
                { key: "solutions" as const, label: "Solutions" },
                { key: "resources" as const, label: "Resources" },
              ] as const
            ).map((dd) => {
              const isOpen = activeDropdown === dd.key;
              return (
                <button
                  key={dd.key}
                  type="button"
                  onMouseEnter={() => openMenu(dd.key)}
                  onClick={() => {
                    if (justHoveredKeyRef.current === dd.key) {
                      setActiveDropdown(dd.key);
                      return;
                    }
                    setActiveDropdown((prev) => (prev === dd.key ? null : dd.key));
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full transition-colors cursor-pointer ${
                    isOpen
                      ? "text-[#002D23] bg-[#EBF5EF]"
                      : "hover:text-[#0B1714] hover:bg-[#EBF5EF]/70"
                  }`}
                >
                  <span>{dd.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              );
            })}

            <Link
              href="/features"
              onMouseEnter={() => setActiveDropdown(null)}
              className="px-3 py-1.5 rounded-full hover:text-[#0B1714] hover:bg-[#EBF5EF]/70 transition-colors"
            >
              Features
            </Link>
            <Link
              href="/pricing"
              onMouseEnter={() => setActiveDropdown(null)}
              className="px-3 py-1.5 rounded-full hover:text-[#0B1714] hover:bg-[#EBF5EF]/70 transition-colors"
            >
              Pricing
            </Link>
            <Link
              href="/contact"
              onMouseEnter={() => setActiveDropdown(null)}
              className="px-3 py-1.5 rounded-full hover:text-[#0B1714] hover:bg-[#EBF5EF]/70 transition-colors"
            >
              Contact
            </Link>
          </nav>

          {/* Right CTAs */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center text-[13.5px] font-medium text-[#4E5C56] hover:text-[#0B1714] px-3 py-1.5 rounded-full hover:bg-[#EBF5EF]/70 transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4.5 py-1.5 sm:py-2 rounded-full bg-[#002D23] hover:bg-[#001F19] active:scale-[0.98] text-[#FFFEFA] text-xs sm:text-[13px] font-semibold shadow-xs hover:shadow-md transition-all duration-200"
            >
              Get started free
            </Link>
            <button
              type="button"
              onClick={() => setOpen((p) => !p)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-full text-[#0B1714] hover:bg-[#EBF5EF] focus:outline-none transition-colors ml-0.5 cursor-pointer"
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Glass Dropdown Panel (floating overlay — never pushes page content down) */}
      {activeDropdown && (
        <div className="hidden lg:block absolute left-0 right-0 top-full pt-2.5 px-3.5 sm:px-6 lg:px-8 pointer-events-none">
          <div
            onMouseEnter={() => openMenu(activeDropdown)}
            onMouseLeave={scheduleClose}
            className="max-w-4xl mx-auto rounded-3xl bg-white/95 backdrop-blur-xl border border-white/60 p-5 shadow-[0_20px_50px_rgba(0,45,35,0.12)] ring-1 ring-[#002D23]/5 pointer-events-auto"
          >
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
            {currentItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={`${activeDropdown}-${item.title}`}
                  href={item.href}
                  onClick={() => setActiveDropdown(null)}
                  className="flex items-start gap-3 p-3 rounded-2xl hover:bg-[#EBF5EF]/75 transition-colors group"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#EBF5EF] text-[#176B50] flex items-center justify-center shrink-0 group-hover:bg-[#176B50] group-hover:text-white transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#0B1714] leading-snug">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#4E5C56] leading-snug mt-0.5">
                      {item.description}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
          </div>
        </div>
      )}

      {/* Mobile Hamburger Drawer (floating overlay) */}
      {open && (
        <div className="lg:hidden absolute left-0 right-0 top-full pt-2 px-3.5 sm:px-6 pointer-events-none">
          <div className="max-w-6xl mx-auto rounded-3xl bg-white/95 backdrop-blur-xl border border-[#DCE7E1] shadow-2xl p-4 space-y-2 text-sm font-medium text-[#0B1714] pointer-events-auto max-h-[80vh] overflow-y-auto">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl hover:bg-[#EBF5EF] font-semibold"
          >
            Home
          </Link>
          {(
            [
              { key: "product" as const, label: "Product", items: PRODUCT_ITEMS },
              { key: "solutions" as const, label: "Solutions", items: SOLUTIONS_ITEMS },
              { key: "resources" as const, label: "Resources", items: RESOURCES_ITEMS },
            ] as const
          ).map((sec) => {
            const expanded = mobileSection === sec.key;
            return (
              <div key={sec.key} className="rounded-2xl border border-[#EDF2EE] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setMobileSection((prev) => (prev === sec.key ? null : sec.key))
                  }
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-left font-semibold text-[#0B1714] hover:bg-[#EBF5EF]/50"
                >
                  <span>{sec.label}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      expanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {expanded && (
                  <div className="px-2 pb-2 space-y-1 bg-[#F9FBF9]">
                    {sec.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-[#EBF5EF]"
                        >
                          <Icon className="w-4 h-4 text-[#176B50] mt-0.5 shrink-0" />
                          <div>
                            <div className="text-xs font-semibold text-[#0B1714]">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#4E5C56]">
                              {item.description}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <Link
            href="/features"
            onClick={() => setOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl hover:bg-[#EBF5EF] font-semibold"
          >
            Features
          </Link>
          <Link
            href="/pricing"
            onClick={() => setOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl hover:bg-[#EBF5EF] font-semibold"
          >
            Pricing
          </Link>
          <Link
            href="/contact"
            onClick={() => setOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl hover:bg-[#EBF5EF] font-semibold"
          >
            Contact
          </Link>

          <div className="pt-2 border-t border-[#DCE7E1] flex items-center justify-between gap-2">
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="px-4 py-2 rounded-full text-xs font-semibold text-[#4E5C56] hover:bg-[#EBF5EF]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              onClick={() => setOpen(false)}
              className="flex-1 text-center py-2.5 rounded-full bg-[#002D23] text-[#FFFEFA] text-xs font-semibold"
            >
              Get started free
            </Link>
          </div>
          </div>
        </div>
      )}
    </header>
    </>
  );
}

export function PublicFooter() {
  return (
    <footer
      className="bg-gradient-to-b from-white via-[#EDF1F4]/70 to-[#EDF1F4] pt-10 pb-12 px-4 sm:px-6 border-t border-[#DDE5ED]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="max-w-6xl mx-auto rounded-[28px] bg-gradient-to-br from-[#176B50] to-[#115E43] text-white border border-[#238564] p-8 sm:p-12 shadow-xl">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8">
          <div className="col-span-2 space-y-4">
            <div className="inline-flex items-center rounded-xl bg-white px-3.5 py-2 shadow-sm">
              <img
                src="/findine-logo.png"
                alt="Findine"
                className="h-6 w-auto object-contain"
              />
            </div>
            <p className="text-xs text-[#DDF3E8] max-w-xs leading-relaxed">
              One Platform. Direct Orders. Real Growth. ₹0/month + ₹1 per order.
            </p>
            <a
              href="mailto:support.cafeflow@gmail.com"
              className="inline-block px-4 py-2 rounded-full bg-white text-[#176B50] text-xs font-semibold hover:bg-[#DDF3E8] transition shadow-sm"
            >
              support.cafeflow@gmail.com
            </a>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-bold text-[#DDF3E8] uppercase tracking-wider text-[10px]">
              Ordering
            </div>
            <Link href="/pos" className="block text-white/85 hover:text-white transition">POS Terminal</Link>
            <Link href="/qr-ordering" className="block text-white/85 hover:text-white transition">QR Ordering</Link>
            <Link href="/tables" className="block text-white/85 hover:text-white transition">Table Management</Link>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-bold text-[#DDF3E8] uppercase tracking-wider text-[10px]">
              Operations
            </div>
            <Link href="/kds" className="block text-white/85 hover:text-white transition">Kitchen Display</Link>
            <Link href="/inventory" className="block text-white/85 hover:text-white transition">Inventory &amp; Recipes</Link>
            <Link href="/analytics" className="block text-white/85 hover:text-white transition">GST &amp; Analytics</Link>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-bold text-[#DDF3E8] uppercase tracking-wider text-[10px]">
              Resources
            </div>
            <Link href="/product" className="block text-white/85 hover:text-white transition">All Modules</Link>
            <Link href="/pricing" className="block text-white/85 hover:text-white transition">Pricing</Link>
            <Link href="/help" className="block text-white/85 hover:text-white transition">Help Center</Link>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-bold text-[#DDF3E8] uppercase tracking-wider text-[10px]">
              Company
            </div>
            <Link href="/about" className="block text-white/85 hover:text-white transition">About</Link>
            <Link href="/contact" className="block text-white/85 hover:text-white transition">Contact</Link>
            <Link href="/privacy" className="block text-white/85 hover:text-white transition">Privacy Policy</Link>
            <Link href="/terms" className="block text-white/85 hover:text-white transition">Terms &amp; Conditions</Link>
            <Link href="/admin" className="block text-[#A7F3D0] hover:text-white font-semibold transition">Admin Panel</Link>
          </div>
        </div>

        <div className="mt-10 pt-5 border-t border-white/20 flex flex-wrap items-center justify-between gap-3 text-xs text-[#DDF3E8]">
          <span>© {new Date().getFullYear()} Findine Restaurant Operating System. All rights reserved.</span>
          <span>Support: 7359399121</span>
        </div>
      </div>
    </footer>
  );
}

"use client";

import React from "react";
import {
  Home,
  ReceiptText,
  Search,
  ShoppingBag,
  ArrowRight,
  ChevronLeft,
  FileSpreadsheet,
  User,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import { RealtimeStatusBadge } from "@/components/RealtimeStatusBadge";
import type { QrBrandTheme, TableBill } from "@/types/dineos";
import type { QrScreen } from "./QrTypes";

interface QrShellProps {
  restaurantName: string;
  logoUrl?: string | null;
  tableNumber: string;
  screen: QrScreen;
  onNavigate: (s: QrScreen) => void;
  onCancel?: () => void;
  cartCount: number;
  cartSubtotal: number;
  activeBill?: TableBill | null;
  theme?: QrBrandTheme;
  isGuest?: boolean;
  children: React.ReactNode;
}

const FONT_STACK: Record<string, string> = {
  inter: "var(--font-inter), Inter, system-ui, -apple-system, sans-serif",
  jakarta: "'Plus Jakarta Sans', var(--font-inter), system-ui, -apple-system, sans-serif",
  serif: "var(--font-inter), Inter, system-ui, -apple-system, sans-serif",
};

const MAIN_TABS: { key: QrScreen; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "home", label: "Menu", icon: Home },
  { key: "history", label: "Orders", icon: ReceiptText },
  { key: "table_bill", label: "Table Bill", icon: FileSpreadsheet },
  { key: "cart", label: "Cart", icon: ShoppingBag },
];

export function QrShell({
  restaurantName,
  logoUrl,
  tableNumber,
  screen,
  onNavigate,
  cartCount,
  cartSubtotal,
  activeBill,
  theme,
  isGuest,
  children,
}: QrShellProps) {
  const showChrome = screen !== "welcome" && screen !== "register";
  const showBack =
    !["register", "welcome", "home", "history", "table_bill", "cart"].includes(screen);
  const showFloatingCart =
    cartCount > 0 &&
    ["home", "search", "history", "table_bill", "info", "reviews"].includes(screen);

  const primaryColor = theme?.primary_color || "#176B50";
  const accentColor = theme?.accent_color || "#C49A5A";
  const bgColor = theme?.bg_color || "#F6F7F5";
  const surfaceColor = theme?.surface_color || "#FFFFFF";
  const textColor = theme?.text_color || "#17211D";
  const fontFamily = FONT_STACK[theme?.font_family || "inter"] || FONT_STACK.inter;

  const themeVars = {
    "--qr-primary": primaryColor,
    "--qr-accent": accentColor,
    "--qr-bg": bgColor,
    "--qr-surface": surfaceColor,
    "--qr-text": textColor,
    fontFamily,
    backgroundColor: bgColor,
    color: textColor,
  } as React.CSSProperties;

  return (
    <div
      className="h-dvh w-full sm:max-w-md sm:mx-auto sm:shadow-2xl sm:border-x sm:border-[#E4E8E5] flex flex-col relative overflow-hidden select-none"
      style={themeVars}
    >
      {showChrome && (
        <header
          className="shrink-0 z-30 backdrop-blur-md border-b border-[#E4E8E5] px-3.5 py-2.5 flex items-center justify-between gap-2 pt-[max(0.625rem,env(safe-area-inset-top))]"
          style={{ backgroundColor: `${surfaceColor}F5` }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {showBack ? (
              <button
                type="button"
                onClick={() => onNavigate("home")}
                className="w-9 h-9 rounded-full bg-[#F6F7F5] border border-[#E4E8E5] flex items-center justify-center shrink-0 active:scale-95 transition"
                style={{ color: primaryColor }}
                aria-label="Back to menu"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <div
                className="w-9 h-9 rounded-xl text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden border border-[#E4E8E5]"
                style={{ backgroundColor: primaryColor }}
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={restaurantName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  restaurantName.charAt(0).toUpperCase()
                )}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="text-sm font-bold truncate"
                  style={{ fontFamily, color: textColor }}
                >
                  {restaurantName}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: primaryColor }}
                >
                  Table {tableNumber}
                </span>
                <span className="text-[10px] text-[#748078]">•</span>
                <img
                  src="/findine-logo.png"
                  alt="Findine"
                  className="h-3 w-auto object-contain opacity-90"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <RealtimeStatusBadge compact />
            {isGuest && (
              <button
                type="button"
                onClick={() => onNavigate("profile")}
                className="h-9 px-2.5 rounded-full bg-[#F6F7F5] border border-[#E4E8E5] text-[10px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
                style={{ color: primaryColor }}
                aria-label="Guest profile"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden min-[360px]:inline">Guest</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate("search")}
              className="w-9 h-9 rounded-full bg-[#F6F7F5] border border-[#E4E8E5] flex items-center justify-center active:scale-95 transition"
              style={{ color: textColor }}
              aria-label="Search menu"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Viewport-locked main content area: zero vertical scroll */}
      <main className="flex-1 min-h-0 min-w-0 overflow-hidden flex flex-col">
        {children}
      </main>

      {/* Compact Fixed Bottom Cart Bar */}
      {showFloatingCart && (
        <div className="shrink-0 px-3 pt-1.5 pb-1.5 bg-transparent">
          <button
            type="button"
            onClick={() => onNavigate("cart")}
            className="w-full py-2.5 px-4 rounded-2xl text-white flex items-center justify-between shadow-lg border active:scale-[0.99] transition"
            style={{ backgroundColor: primaryColor, borderColor: `${accentColor}55` }}
          >
            <span className="flex items-center gap-2 text-xs font-bold">
              <ShoppingBag className="w-4 h-4" style={{ color: accentColor }} />
              {cartCount} {cartCount === 1 ? "Item" : "Items"} | {formatINR(cartSubtotal)}
            </span>
            <span className="text-xs font-bold flex items-center gap-1">
              View Cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Fixed Bottom Navigation */}
      {showChrome && (
        <nav
          className="shrink-0 backdrop-blur-md border-t border-[#E4E8E5] px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around z-30"
          style={{ backgroundColor: `${surfaceColor}FA` }}
        >
          {MAIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = screen === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onNavigate(t.key)}
                className="relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[42px] px-2.5 py-1 rounded-xl transition active:scale-95"
                style={{ color: active ? primaryColor : `${textColor}85` }}
              >
                <Icon className="w-4 h-4" />
                {t.key === "cart" && cartCount > 0 && (
                  <span
                    className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {cartCount}
                  </span>
                )}
                {t.key === "table_bill" && activeBill && activeBill.total_amount > 0 && (
                  <span
                    className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center"
                    style={{ backgroundColor: accentColor }}
                  >
                    {activeBill.submission_count || 1}
                  </span>
                )}
                <span className="text-[10px] font-bold leading-none">{t.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

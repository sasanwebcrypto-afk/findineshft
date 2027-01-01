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
  inter: "var(--font-inter), Inter, system-ui, sans-serif",
  jakarta: "'Plus Jakarta Sans', var(--font-inter), system-ui, sans-serif",
  serif: "Georgia, 'Playfair Display', serif",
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

  const primaryColor = theme?.primary_color || "#214A35";
  const accentColor = theme?.accent_color || "#C49A5A";
  const bgColor = theme?.bg_color || "#F8F6F0";
  const surfaceColor = theme?.surface_color || "#FFFFFF";
  const textColor = theme?.text_color || "#27332B";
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
      className="min-h-dvh w-full sm:max-w-md sm:mx-auto sm:shadow-2xl sm:border-x sm:border-[#EAE7DE] flex flex-col relative overflow-x-hidden"
      style={themeVars}
    >
      {showChrome && (
        <header
          className="sticky top-0 z-30 backdrop-blur border-b border-[#EAE7DE] px-4 py-3 flex items-center justify-between gap-2"
          style={{ backgroundColor: `${bgColor}F2` }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {showBack ? (
              <button
                onClick={() => onNavigate("home")}
                className="w-8 h-8 rounded-full bg-white border border-[#EAE7DE] flex items-center justify-center shrink-0"
                style={{ color: primaryColor }}
                aria-label="Back to menu"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <div
                className="w-8 h-8 rounded-xl text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden"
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
              <div
                className="text-sm font-bold truncate"
                style={{ fontFamily, color: textColor }}
              >
                {restaurantName}
              </div>
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: primaryColor }}
              >
                Table {tableNumber} • Verified QR
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <RealtimeStatusBadge compact />
            {isGuest && (
              <button
                onClick={() => onNavigate("profile")}
                className="px-2.5 py-1 rounded-full bg-white border border-[#EAE7DE] text-[10px] font-bold inline-flex items-center gap-1"
                style={{ color: primaryColor }}
              >
                <User className="w-3 h-3" /> Guest
              </button>
            )}
            <button
              onClick={() => onNavigate("search")}
              className="w-8 h-8 rounded-full bg-white border border-[#EAE7DE] flex items-center justify-center"
              style={{ color: textColor }}
              aria-label="Search menu"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>
      )}

      <main className={`flex-1 ${showChrome ? "pb-28" : ""}`}>{children}</main>

      {/* Floating Cart Button */}
      {showFloatingCart && (
        <div className="fixed bottom-20 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[calc(100%-2rem)] sm:max-w-[26rem] z-30">
          <button
            onClick={() => onNavigate("cart")}
            className="w-full py-3.5 px-5 rounded-2xl text-white flex items-center justify-between shadow-xl border"
            style={{ backgroundColor: primaryColor, borderColor: `${accentColor}66` }}
          >
            <span className="flex items-center gap-2 text-xs font-bold">
              <ShoppingBag className="w-4 h-4" style={{ color: accentColor }} />
              {cartCount} {cartCount === 1 ? "item" : "items"} • {formatINR(cartSubtotal)}
            </span>
            <span className="text-xs font-bold flex items-center gap-1 opacity-95">
              View Cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Bottom Navigation */}
      {showChrome && (
        <nav
          className="fixed bottom-0 left-0 right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 w-full sm:max-w-md backdrop-blur border-t border-[#EAE7DE] px-4 py-2 flex items-center justify-around z-30"
          style={{ backgroundColor: `${surfaceColor}F5` }}
        >
          {MAIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = screen === t.key;
            return (
              <button
                key={t.key}
                onClick={() => onNavigate(t.key)}
                className="relative flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition"
                style={{ color: active ? primaryColor : `${textColor}80` }}
              >
                <Icon className="w-4 h-4" />
                {t.key === "cart" && cartCount > 0 && (
                  <span
                    className="absolute -top-0.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {cartCount}
                  </span>
                )}
                {t.key === "table_bill" && activeBill && activeBill.total_amount > 0 && (
                  <span
                    className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center"
                    style={{ backgroundColor: accentColor }}
                  >
                    {activeBill.submission_count || 1}
                  </span>
                )}
                <span className="text-[10px] font-bold">{t.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

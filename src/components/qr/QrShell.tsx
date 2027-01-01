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

const FONT_STACK = "var(--font-inter), Inter, system-ui, -apple-system, sans-serif";

const MAIN_TABS: { key: QrScreen; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "home", label: "Menu", icon: Home },
  { key: "history", label: "Orders", icon: ReceiptText },
  { key: "table_bill", label: "Bill", icon: FileSpreadsheet },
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
  isGuest,
  children,
}: QrShellProps) {
  const showChrome = screen !== "welcome" && screen !== "register";
  const showBack =
    !["register", "welcome", "home", "history", "table_bill", "cart"].includes(screen);
  const showFloatingCart =
    cartCount > 0 &&
    ["home", "search", "history", "table_bill", "info", "reviews"].includes(screen);

  return (
    <div
      className="h-dvh w-full sm:max-w-md sm:mx-auto sm:border-x sm:border-[#E5E7EB] flex flex-col relative overflow-hidden select-none bg-[#FAFAFA] text-[#111827]"
      style={{ fontFamily: FONT_STACK }}
    >
      {showChrome && (
        <header className="shrink-0 z-30 bg-white border-b border-[#E5E7EB] px-3.5 py-2.5 flex items-center justify-between gap-2 pt-[max(0.625rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5 min-w-0">
            {showBack ? (
              <button
                type="button"
                onClick={() => onNavigate("home")}
                className="w-9 h-9 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] text-[#111827] flex items-center justify-center shrink-0 transition-colors duration-150 hover:bg-[#E5E7EB]"
                aria-label="Back to menu"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-9 h-9 rounded-lg bg-[#111827] text-white font-semibold text-sm flex items-center justify-center shrink-0 overflow-hidden border border-[#E5E7EB]">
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
              <div className="text-sm font-semibold truncate text-[#111827]">
                {restaurantName}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium font-mono tabular-nums text-[#6B7280]">
                  Table {tableNumber}
                </span>
                <img
                  src="/findine-logo.png"
                  alt="Findine"
                  className="h-3 w-auto object-contain opacity-85"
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
                className="h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#111827] inline-flex items-center gap-1 transition-colors duration-150 hover:bg-[#F3F4F6]"
                aria-label="Guest profile"
              >
                <User className="w-3.5 h-3.5 text-[#6B7280]" />
                <span className="hidden min-[360px]:inline">Profile</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate("search")}
              className="w-9 h-9 rounded-lg bg-white border border-[#E5E7EB] text-[#111827] flex items-center justify-center transition-colors duration-150 hover:bg-[#F3F4F6]"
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

      {/* Minimalist Bottom Cart Bar */}
      {showFloatingCart && (
        <div className="shrink-0 px-3 pt-1.5 pb-1.5 bg-[#FAFAFA]">
          <button
            type="button"
            onClick={() => onNavigate("cart")}
            className="w-full py-2.5 px-4 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white flex items-center justify-between transition-colors duration-150"
          >
            <span className="flex items-center gap-2 text-xs font-semibold font-mono tabular-nums">
              <ShoppingBag className="w-4 h-4 text-[#D1D5DB]" />
              {cartCount} {cartCount === 1 ? "item" : "items"} ({formatINR(cartSubtotal)})
            </span>
            <span className="text-xs font-semibold flex items-center gap-1">
              View Cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Fixed Bottom Navigation */}
      {showChrome && (
        <nav className="shrink-0 bg-white border-t border-[#E5E7EB] px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around z-30">
          {MAIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = screen === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onNavigate(t.key)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[42px] px-2.5 py-1 rounded-lg transition-colors duration-150 ${
                  active ? "text-[#111827] bg-[#F3F4F6]" : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.key === "cart" && cartCount > 0 && (
                  <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded bg-[#111827] text-white text-[9px] font-semibold font-mono flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
                {t.key === "table_bill" && activeBill && activeBill.total_amount > 0 && (
                  <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded bg-[#4B5563] text-white text-[9px] font-semibold font-mono flex items-center justify-center">
                    {activeBill.submission_count || 1}
                  </span>
                )}
                <span className="text-[10px] font-semibold leading-none">{t.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

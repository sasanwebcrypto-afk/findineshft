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
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import type { TableBill } from "@/types/dineos";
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
  children: React.ReactNode;
}

const MAIN_TABS: { key: QrScreen; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "history", label: "My Orders", icon: ReceiptText },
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
      className="min-h-dvh w-full bg-[#F8F6F0] text-[#27332B] sm:max-w-md sm:mx-auto sm:shadow-2xl sm:border-x sm:border-[#EAE7DE] flex flex-col relative overflow-x-hidden"
      style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
    >
      {showChrome && (
        <header className="sticky top-0 z-30 bg-[#F8F6F0]/95 backdrop-blur border-b border-[#EAE7DE] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {showBack ? (
              <button
                onClick={() => onNavigate("home")}
                className="w-8 h-8 rounded-full bg-white border border-[#EAE7DE] flex items-center justify-center text-[#214A35] shrink-0"
                aria-label="Back to menu"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-xl bg-[#214A35] text-[#F8F6F0] font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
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
                className="text-sm font-bold text-[#27332B] truncate"
                style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
              >
                {restaurantName}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#214A35]">
                Table {tableNumber} • Locked QR
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => onNavigate("search")}
              className="w-8 h-8 rounded-full bg-white border border-[#EAE7DE] flex items-center justify-center text-[#27332B]"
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
            className="w-full py-3.5 px-5 rounded-2xl bg-[#214A35] text-white flex items-center justify-between shadow-xl border border-[#C49A5A]/40"
          >
            <span className="flex items-center gap-2 text-xs font-bold">
              <ShoppingBag className="w-4 h-4 text-[#C49A5A]" />
              {cartCount} {cartCount === 1 ? "item" : "items"} • {formatINR(cartSubtotal)}
            </span>
            <span className="text-xs font-bold flex items-center gap-1 text-[#E8EFE5]">
              View Cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Bottom Navigation */}
      {showChrome && (
        <nav className="fixed bottom-0 left-0 right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 w-full sm:max-w-md bg-white/95 backdrop-blur border-t border-[#EAE7DE] px-4 py-2 flex items-center justify-around z-30">
          {MAIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = screen === t.key;
            return (
              <button
                key={t.key}
                onClick={() => onNavigate(t.key)}
                className={`relative flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition ${
                  active ? "text-[#214A35]" : "text-[#27332B]/50"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.key === "cart" && cartCount > 0 && (
                  <span className="absolute -top-0.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#214A35] text-white text-[9px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
                {t.key === "table_bill" && activeBill && activeBill.total_amount > 0 && (
                  <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C49A5A] text-white text-[9px] font-bold flex items-center justify-center">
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

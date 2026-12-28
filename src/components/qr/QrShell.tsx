"use client";

import React from "react";
import {
  Home,
  ReceiptText,
  Bell,
  Search,
  ShoppingBag,
  ArrowRight,
  ChevronLeft,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import type { QrScreen } from "./QrTypes";

interface QrShellProps {
  restaurantName: string;
  tableNumber: string;
  screen: QrScreen;
  onNavigate: (s: QrScreen) => void;
  onCancel?: () => void;
  cartCount: number;
  cartSubtotal: number;
  unreadNotifs: number;
  children: React.ReactNode;
}

const MAIN_TABS: { key: QrScreen; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "history", label: "My Orders", icon: ReceiptText },
  { key: "cart", label: "Cart", icon: ShoppingBag },
];

export function QrShell({
  restaurantName,
  tableNumber,
  screen,
  onNavigate,
  cartCount,
  cartSubtotal,
  unreadNotifs,
  children,
}: QrShellProps) {
  const showChrome = screen !== "welcome" && screen !== "register";
  const showBack =
    !["register", "welcome", "home", "history", "cart"].includes(screen);
  const showFloatingCart =
    cartCount > 0 &&
    ["home", "search", "history", "info", "reviews"].includes(screen);

  return (
    <div
      className="min-h-dvh w-full bg-[#F6FAF7] text-[#191C1A] sm:max-w-md sm:mx-auto sm:shadow-2xl sm:border-x sm:border-[#E1E7E2] flex flex-col relative overflow-x-hidden"
      style={{ fontFamily: "var(--font-plus-jakarta), var(--font-dm-sans), sans-serif" }}
    >
      {showChrome && (
        <header className="sticky top-0 z-30 bg-[#F6FAF7]/95 backdrop-blur-md border-b border-[#E1E7E2] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {showBack ? (
              <button
                onClick={() => onNavigate("home")}
                className="w-9 h-9 rounded-full bg-white border border-[#DCE3DC] flex items-center justify-center text-[#146C2E] hover:bg-[#E8EFE9] transition shrink-0"
                aria-label="Back to menu"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#C4EED0] text-[#072711] font-bold text-sm flex items-center justify-center shrink-0">
                {restaurantName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#191C1A] truncate">
                {restaurantName}
              </div>
              <div className="text-[11px] font-medium text-[#146C2E]">
                Table {tableNumber} • Locked QR
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => onNavigate("search")}
              className="w-9 h-9 rounded-full bg-white border border-[#DCE3DC] flex items-center justify-center text-[#191C1A] hover:bg-[#E8EFE9] transition"
              aria-label="Search menu"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate("notifications")}
              className="relative w-9 h-9 rounded-full bg-white border border-[#DCE3DC] flex items-center justify-center text-[#191C1A] hover:bg-[#E8EFE9] transition"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#B3261E] ring-2 ring-white" />
              )}
            </button>
          </div>
        </header>
      )}

      <main className={`flex-1 ${showChrome ? "pb-28" : ""}`}>{children}</main>

      {/* Material 3 Extended Floating Action Cart Button */}
      {showFloatingCart && (
        <div className="fixed bottom-22 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[calc(100%-2rem)] sm:max-w-[26rem] z-30">
          <button
            onClick={() => onNavigate("cart")}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#146C2E] hover:bg-[#0F5323] text-white flex items-center justify-between shadow-[0_6px_20px_rgba(20,108,46,0.32)] transition cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold">
              <ShoppingBag className="w-4 h-4 text-[#C4EED0]" />
              {cartCount} {cartCount === 1 ? "item" : "items"} • {formatINR(cartSubtotal)}
            </span>
            <span className="text-xs font-semibold flex items-center gap-1 text-[#C4EED0]">
              View Cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* Material 3 Navigation Bar with Active Pill Indicator */}
      {showChrome && (
        <nav className="fixed bottom-0 left-0 right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 w-full sm:max-w-md bg-[#F0F5F1]/95 backdrop-blur-md border-t border-[#E1E7E2] px-4 py-2 flex items-center justify-around z-30">
          {MAIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = screen === t.key;
            return (
              <button
                key={t.key}
                onClick={() => onNavigate(t.key)}
                className="relative flex flex-col items-center gap-1 px-2 py-0.5 cursor-pointer"
              >
                <span
                  className={`relative px-5 py-1 rounded-full transition-colors ${
                    active ? "bg-[#C4EED0] text-[#072711]" : "text-[#424943]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.key === "cart" && cartCount > 0 && (
                    <span className="absolute -top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#146C2E] text-white text-[9px] font-bold flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    active ? "text-[#072711] font-semibold" : "text-[#424943]"
                  }`}
                >
                  {t.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

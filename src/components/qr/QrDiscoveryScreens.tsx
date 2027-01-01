"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Star,
  Clock,
  MapPin,
  ArrowRight,
  Heart,
  Search,
  Sparkles,
  Plus,
  Minus,
  Info,
  X,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import type {
  Ingredient,
  MenuCategory,
  MenuItem,
  Order,
  OrderType,
  Organization,
  Outlet,
  ProductAddon,
  QrBrandTheme,
  QrGrowthConfig,
  RecipeItem,
  TableBill,
} from "@/types/dineos";
import {
  checkItemStockAvailability,
  isItemWithinTimeWindow,
  type ResolvedMealBundle,
} from "@/lib/qrGrowthEngine";
import type { QrCartItem, QrScreen } from "./QrTypes";

const HERO_COVER =
  "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=900&q=80";

function VegIndicator({ type }: { type: "veg" | "non_veg" | "egg" }) {
  const color =
    type === "veg" ? "border-[#176B50]" : type === "egg" ? "border-amber-600" : "border-red-600";
  const dot =
    type === "veg" ? "bg-[#176B50]" : type === "egg" ? "bg-amber-600" : "bg-red-600";
  return (
    <span
      className={`w-3.5 h-3.5 rounded-[4px] border bg-white/95 flex items-center justify-center shrink-0 ${color}`}
      aria-label={type}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
    </span>
  );
}

export function QrRegisterScreen({
  org,
  tableNumber,
  onRegister,
  onSkipGuest,
}: {
  org: Organization;
  tableNumber: string;
  onRegister: (name: string, phone: string, email: string) => void | Promise<void>;
  onSkipGuest?: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setSubmitting(true);
    await onRegister(name.trim(), phone.trim(), trimmedEmail);
    setSubmitting(false);
  };

  return (
    <div className="h-full w-full overflow-hidden flex flex-col justify-between bg-[#F6F7F5] px-4 py-3">
      <header className="shrink-0 flex items-center justify-between gap-2 pb-2 border-b border-[#E4E8E5]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#176B50] text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
            {org.logo_url ? (
              <img src={org.logo_url} alt={org.name} className="w-full h-full object-cover" />
            ) : (
              org.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#17211D] truncate">{org.name}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
              Table {tableNumber} • QR Ordering
            </div>
          </div>
        </div>
        <img src="/findine-logo.png" alt="Findine" className="h-4 w-auto object-contain shrink-0" />
      </header>

      <div className="flex-1 min-h-0 flex flex-col justify-center gap-3 py-2">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F1EC] text-[#176B50] text-[10px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-[#C49A5A]" /> Table {tableNumber} • Member Perks
          </span>
          <h1 className="text-xl font-bold text-[#17211D] leading-tight">
            Unlock Table Discounts
          </h1>
          <p className="text-[11px] text-[#748078]">
            Get instant order updates and member offers at {org.name}.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#E4E8E5] p-3.5 space-y-2.5 shadow-sm"
        >
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#748078] mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] px-3 py-2 text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#748078] mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter 10-digit mobile number"
              className="w-full rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] px-3 py-2 text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#748078] mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email address"
              className="w-full rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] px-3 py-2 text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[#176B50] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
          >
            {submitting ? "Opening Menu..." : "Continue to Menu"}
            <ArrowRight className="w-4 h-4 text-[#C49A5A]" />
          </button>
        </form>
      </div>

      {onSkipGuest ? (
        <div className="shrink-0 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onSkipGuest}
            className="w-full min-h-[40px] rounded-xl border border-[#E4E8E5] bg-white text-xs font-bold text-[#176B50]"
          >
            Browse Menu as Guest
          </button>
        </div>
      ) : (
        <div className="h-1 shrink-0" />
      )}
    </div>
  );
}

export function WelcomeScreen({
  org,
  outlet,
  tableNumber,
  reviewCount,
  onOrderNow,
  onCancel,
}: {
  org: Organization;
  outlet: Outlet;
  tableNumber: string;
  reviewCount: number;
  onOrderNow: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="h-full w-full overflow-hidden flex flex-col justify-between bg-[#F6F7F5]">
      <div className="relative h-44 shrink-0">
        <img src={HERO_COVER} alt={org.name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#17211D]/85 via-[#17211D]/30 to-transparent" />
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          <div className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur flex items-center gap-1.5 shadow-sm">
            <img src="/findine-logo.png" alt="Findine" className="h-3.5 w-auto object-contain" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 rounded-full bg-white/90 text-[11px] font-bold text-[#17211D]"
          >
            Exit
          </button>
        </div>
        <div className="absolute bottom-3 left-4 right-4 flex items-end gap-3 text-white">
          <div className="w-12 h-12 rounded-2xl bg-[#176B50] border-2 border-white/80 overflow-hidden flex items-center justify-center shrink-0 shadow-md">
            {org.logo_url ? (
              <img src={org.logo_url} alt={org.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-lg font-bold">{org.name.charAt(0)}</span>
            )}
          </div>
          <div className="min-w-0">
            <span className="inline-block px-2 py-0.5 rounded-full bg-[#C49A5A] text-[10px] font-bold uppercase tracking-wider mb-1">
              Table {tableNumber}
            </span>
            <h1 className="text-xl font-bold leading-tight truncate">{org.name}</h1>
            <p className="text-[11px] text-white/85 truncate">{outlet.name}</p>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 px-4 py-3 flex flex-col justify-center gap-3">
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white border border-[#E4E8E5] p-3 text-center shadow-sm">
          <div>
            <div className="inline-flex items-center gap-1 text-xs font-bold text-[#176B50]">
              <Star className="w-3.5 h-3.5 fill-[#C49A5A] text-[#C49A5A]" />
              {reviewCount > 0 ? "4.8" : "New"}
            </div>
            <div className="text-[10px] text-[#748078] mt-0.5">
              {reviewCount > 0 ? `${reviewCount} reviews` : "Verified"}
            </div>
          </div>
          <div className="border-x border-[#E4E8E5]">
            <div className="inline-flex items-center gap-1 text-xs font-bold text-[#176B50]">
              <Clock className="w-3.5 h-3.5 text-[#C49A5A]" /> Open
            </div>
            <div className="text-[10px] text-[#748078] mt-0.5">Taking orders</div>
          </div>
          <div>
            <div className="inline-flex items-center gap-1 text-xs font-bold text-[#176B50]">
              <MapPin className="w-3.5 h-3.5 text-[#C49A5A]" /> {outlet.city || "Dine-in"}
            </div>
            <div className="text-[10px] text-[#748078] mt-0.5">Table {tableNumber}</div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#E6F1EC] border border-[#176B50]/15 p-3.5 text-xs text-[#17211D]/85 leading-relaxed">
          Browse <strong className="text-[#176B50]">{org.name}</strong>&apos;s live kitchen menu, customize your dishes, and send orders directly to the kitchen from Table <strong>{tableNumber}</strong>.
        </div>
      </div>

      <div className="shrink-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onOrderNow}
          className="w-full min-h-[48px] rounded-2xl bg-[#176B50] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.99] transition"
        >
          Browse Menu <ArrowRight className="w-4 h-4 text-[#C49A5A]" />
        </button>
      </div>
    </div>
  );
}

export function HomeMenuScreen({
  org,
  outlet,
  tableNumber,
  orderType,
  categories,
  menuItems,
  favorites,
  activeBill,
  theme,
  bestsellerIds,
  recipes,
  ingredients,
  growthConfig,
  sessionOrders,
  resolvedBundles,
  showBundlesOnHome = true,
  onAddBundle,
  onToggleFavorite,
  onSelectProduct,
  onQuickAdd,
  onNavigate,
}: {
  org: Organization;
  outlet: Outlet;
  tableNumber: string;
  orderType: OrderType;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  favorites: string[];
  activeBill?: TableBill | null;
  theme?: QrBrandTheme;
  bestsellerIds?: Set<string>;
  recipes?: RecipeItem[];
  ingredients?: Ingredient[];
  growthConfig?: QrGrowthConfig;
  sessionOrders?: Order[];
  resolvedBundles?: ResolvedMealBundle[];
  showBundlesOnHome?: boolean;
  onAddBundle?: (rb: ResolvedMealBundle) => void;
  onToggleFavorite: (id: string) => void;
  onSelectProduct: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem) => void;
  onNavigate: (s: QrScreen) => void;
}) {
  const [selectedCat, setSelectedCat] = useState("all");
  const [dietFilter, setDietFilter] = useState<
    "all" | "veg" | "egg" | "non_veg" | "bestsellers" | "combos"
  >("all");
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc">("featured");
  const [currentPage, setCurrentPage] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const primaryColor = theme?.primary_color || "#176B50";
  const accentColor = theme?.accent_color || "#C49A5A";
  const timeWindows = growthConfig?.time_windows || [];

  // Only show non-empty categories, preserving restaurant sort order
  const nonEmptyCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of menuItems) {
      counts.set(m.category_id, (counts.get(m.category_id) || 0) + 1);
    }
    return categories
      .map((c) => ({ ...c, count: counts.get(c.id) || 0 }))
      .filter((c) => c.count > 0);
  }, [categories, menuItems]);

  const filteredItems = useMemo(() => {
    return menuItems
      .filter((m) => {
        if (selectedCat !== "all" && m.category_id !== selectedCat) return false;
        if (dietFilter === "veg" && m.veg_type !== "veg") return false;
        if (dietFilter === "egg" && m.veg_type !== "egg") return false;
        if (dietFilter === "non_veg" && m.veg_type !== "non_veg") return false;
        if (
          dietFilter === "bestsellers" &&
          !bestsellerIds?.has(m.id) &&
          !m.is_bestseller &&
          !m.is_featured &&
          !m.is_chef_recommended
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aOk = checkItemStockAvailability({ item: a, recipes, ingredients }).available;
        const bOk = checkItemStockAvailability({ item: b, recipes, ingredients }).available;
        if (aOk !== bOk) return aOk ? -1 : 1;
        if (sortBy === "price_asc") return a.price - b.price;
        if (sortBy === "price_desc") return b.price - a.price;
        const aPin = bestsellerIds?.has(a.id) || a.is_featured ? 1 : 0;
        const bPin = bestsellerIds?.has(b.id) || b.is_featured ? 1 : 0;
        return bPin - aPin;
      });
  }, [menuItems, selectedCat, dietFilter, sortBy, bestsellerIds, recipes, ingredients]);

  // Adaptive cards-per-slide so categories complete in 1–3 horizontal swipes wherever achievable
  const cardsPerSlide = filteredItems.length > 12 ? 6 : 4;
  const gridColsClass = cardsPerSlide === 6 ? "grid-cols-3" : "grid-cols-2";

  const slides = useMemo(() => {
    const out: MenuItem[][] = [];
    for (let i = 0; i < filteredItems.length; i += cardsPerSlide) {
      out.push(filteredItems.slice(i, i + cardsPerSlide));
    }
    return out;
  }, [filteredItems, cardsPerSlide]);

  const recentSessionCount = useMemo(() => {
    return (sessionOrders || []).length;
  }, [sessionOrders]);

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(idx, slides.length - 1));
    const slideEl = el.children[clamped] as HTMLElement | undefined;
    if (slideEl) {
      el.scrollTo({ left: slideEl.offsetLeft, behavior: "smooth" });
      setCurrentPage(clamped);
    }
  };

  const handleCategorySelect = (catId: string) => {
    setSelectedCat(catId);
    if (dietFilter === "combos") setDietFilter("all");
    setCurrentPage(0);
    if (carouselRef.current) {
      carouselRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
  };

  return (
    <div className="h-full min-h-0 w-full overflow-hidden flex flex-col px-3 pt-2 pb-1.5 gap-2">
      {/* Compact Welcome & Status Strip */}
      <div className="shrink-0 flex items-center justify-between gap-2 rounded-2xl bg-white border border-[#E4E8E5] px-3 py-2 shadow-xs">
        <div className="min-w-0 flex items-center gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold truncate text-[#17211D]">{outlet.name}</span>
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#176B50]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Open
              </span>
            </div>
            <div className="text-[10px] text-[#748078] flex items-center gap-2 truncate">
              <span>
                {orderType === "dine_in" ? `Dine-In · T${tableNumber}` : "Takeaway"}
              </span>
              {recentSessionCount > 0 && (
                <span>• {recentSessionCount} round{recentSessionCount === 1 ? "" : "s"} placed</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeBill && activeBill.total_amount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate("table_bill")}
              className="px-2.5 py-1.5 rounded-xl bg-[#E6F1EC] text-[10px] font-bold"
              style={{ color: primaryColor }}
            >
              Bill: {formatINR(activeBill.total_amount)}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate("info")}
            className="w-8 h-8 rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] flex items-center justify-center"
            aria-label="Restaurant info"
          >
            <Info className="w-3.5 h-3.5 text-[#748078]" />
          </button>
        </div>
      </div>

      {/* Horizontal Filter & Sort Bar */}
      <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {[
          { id: "all" as const, label: "All" },
          { id: "veg" as const, label: "Veg" },
          { id: "egg" as const, label: "Egg" },
          { id: "non_veg" as const, label: "Non-Veg" },
          { id: "bestsellers" as const, label: "Bestsellers" },
          ...(showBundlesOnHome && resolvedBundles && resolvedBundles.length > 0
            ? [{ id: "combos" as const, label: `Combos (${resolvedBundles.length})` }]
            : []),
        ].map((f) => {
          const active = dietFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setDietFilter(f.id);
                setCurrentPage(0);
                carouselRef.current?.scrollTo({ left: 0, behavior: "auto" });
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 border transition-colors duration-150"
              style={
                active
                  ? { backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }
                  : { backgroundColor: "#fff", borderColor: "#E4E8E5", color: "#17211D" }
              }
            >
              {f.label}
            </button>
          );
        })}

        <div className="ml-auto shrink-0 flex items-center gap-1 bg-white border border-[#E4E8E5] rounded-lg px-2 py-1">
          <SlidersHorizontal className="w-3 h-3 text-[#748078]" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort dishes"
            className="bg-transparent text-[11px] font-semibold text-[#17211D] focus:outline-none"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Low–High</option>
            <option value="price_desc">High–Low</option>
          </select>
        </div>
      </div>

      {/* Horizontal Category Navigation */}
      <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <button
          type="button"
          onClick={() => handleCategorySelect("all")}
          className="px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 border transition-colors duration-150"
          style={
            selectedCat === "all" && dietFilter !== "combos"
              ? { backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }
              : { backgroundColor: "#fff", borderColor: "#E4E8E5", color: "#17211D" }
          }
        >
          All ({menuItems.length})
        </button>
        {nonEmptyCategories.map((c) => {
          const active = selectedCat === c.id && dietFilter !== "combos";
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handleCategorySelect(c.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 border transition-colors duration-150"
              style={
                active
                  ? { backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }
                  : { backgroundColor: "#fff", borderColor: "#E4E8E5", color: "#17211D" }
              }
            >
              {c.name} ({c.count})
            </button>
          );
        })}
      </div>

      {/* Main Horizontal Menu Area — 1 to 3 Horizontal Swipes, Zero Vertical Scroll */}
      {dietFilter === "combos" && resolvedBundles && resolvedBundles.length > 0 ? (
        <div className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden py-1">
          {resolvedBundles.map((rb) => (
            <div
              key={rb.bundle.id}
              className="w-[78%] shrink-0 snap-start rounded-2xl bg-white border border-[#E4E8E5] p-3.5 shadow-sm flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#17211D] truncate">
                    {rb.bundle.name}
                  </span>
                  {rb.savings > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
                      style={{ backgroundColor: accentColor }}
                    >
                      Save {formatINR(rb.savings)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#748078] line-clamp-3">
                  {rb.items.map((i) => i.name).join(" + ")}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#E4E8E5]">
                <div>
                  <div className="text-base font-bold" style={{ color: primaryColor }}>
                    {formatINR(rb.bundle.bundle_price)}
                  </div>
                  {rb.savings > 0 && (
                    <div className="text-[10px] line-through text-[#748078]">
                      {formatINR(rb.individualTotal)}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onAddBundle?.(rb)}
                  className="min-h-[40px] px-4 rounded-xl text-white text-xs font-bold"
                  style={{ backgroundColor: primaryColor }}
                >
                  + Add Combo
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : slides.length === 0 ? (
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <div className="rounded-2xl bg-white border border-[#E4E8E5] p-6 text-center space-y-2 max-w-xs">
            <div className="text-sm font-bold text-[#17211D]">No dishes found</div>
            <p className="text-xs text-[#748078]">
              Try switching categories or clearing your dietary filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCat("all");
                setDietFilter("all");
              }}
              className="px-4 py-2 rounded-xl text-white text-xs font-bold"
              style={{ backgroundColor: primaryColor }}
            >
              Show All Dishes
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          <div
            ref={carouselRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              const approxWidth = el.clientWidth * 0.9;
              if (approxWidth > 0) {
                const idx = Math.round(el.scrollLeft / approxWidth);
                if (idx !== currentPage && idx >= 0 && idx < slides.length) {
                  setCurrentPage(idx);
                }
              }
            }}
            className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          >
            {slides.map((slideItems, slideIdx) => (
              <div
                key={`slide-${slideIdx}`}
                className={`${
                  slides.length > 1 ? "w-[91%]" : "w-full"
                } h-full min-h-0 shrink-0 snap-start grid ${gridColsClass} grid-rows-2 gap-2`}
              >
                {slideItems.map((item) => {
                  const isFav = favorites.includes(item.id);
                  const stockInfo = checkItemStockAvailability({ item, recipes, ingredients });
                  const inWindow = isItemWithinTimeWindow(item.time_window_ids, timeWindows);
                  const itemAvailable = stockInfo.available && inWindow;
                  const hasCustomizations = Boolean(
                    (item.variants && item.variants.length > 0) ||
                      (item.addon_ids && item.addon_ids.length > 0)
                  );
                  const isBest =
                    bestsellerIds?.has(item.id) || item.is_bestseller || item.is_featured;

                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelectProduct(item)}
                      className={`min-h-0 rounded-xl bg-white border overflow-hidden flex flex-col cursor-pointer transition-colors duration-150 ${
                        itemAvailable
                          ? "border-[#E4E8E5] hover:border-[#176B50]/50"
                          : "border-[#E4E8E5] opacity-65"
                      }`}
                    >
                      {/* Food Image */}
                      <div className="relative flex-1 min-h-0 bg-[#E6F1EC] overflow-hidden">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            loading={slideIdx === 0 ? "eager" : "lazy"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] font-semibold text-[#748078]">
                            {org.name}
                          </div>
                        )}
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                          <VegIndicator type={item.veg_type} />
                          {isBest && itemAvailable && (
                            <span
                              className="px-1.5 py-0.5 rounded-full text-[9px] font-bold text-white shadow-xs"
                              style={{ backgroundColor: accentColor }}
                            >
                              Best
                            </span>
                          )}
                        </div>
                        {!itemAvailable && (
                          <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold">
                            {!inWindow ? "Closed" : "Sold Out"}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(item.id);
                          }}
                          aria-label="Favorite"
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 flex items-center justify-center shadow-xs"
                        >
                          <Heart
                            className={`w-3 h-3 ${
                              isFav ? "fill-red-500 text-red-500" : "text-[#748078]"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Card Body */}
                      <div className="shrink-0 p-2 flex flex-col gap-1 bg-white">
                        <div className="text-xs font-bold text-[#17211D] truncate leading-tight">
                          {item.name}
                        </div>
                        {cardsPerSlide === 4 && item.description && (
                          <div className="text-[10px] text-[#748078] truncate leading-tight">
                            {item.description}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <div className="min-w-0">
                            <span
                              className="text-xs font-bold"
                              style={{ color: primaryColor }}
                            >
                              {formatINR(item.price)}
                            </span>
                            {hasCustomizations && itemAvailable && (
                              <span className="block text-[9px] text-[#748078] leading-none">
                                Customizable
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!itemAvailable}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!itemAvailable) return;
                              if (hasCustomizations) {
                                onSelectProduct(item);
                              } else {
                                onQuickAdd(item);
                              }
                            }}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg text-white text-[11px] font-bold shrink-0 disabled:bg-gray-300 transition-colors duration-150"
                            style={itemAvailable ? { backgroundColor: primaryColor } : undefined}
                          >
                            {itemAvailable ? "+ Add" : "Out"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Swipe Indicator & Quick Controls */}
          {slides.length > 1 && (
            <div className="shrink-0 flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => scrollToSlide(currentPage - 1)}
                disabled={currentPage === 0}
                className="w-7 h-7 rounded-full bg-white border border-[#E4E8E5] flex items-center justify-center disabled:opacity-35"
                aria-label="Previous menu page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-1.5">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => scrollToSlide(idx)}
                    aria-label={`Go to page ${idx + 1}`}
                    className="h-1.5 rounded-full transition-all"
                    style={{
                      width: currentPage === idx ? 18 : 6,
                      backgroundColor: currentPage === idx ? primaryColor : "#CFD6D1",
                    }}
                  />
                ))}
                <span className="text-[10px] font-semibold text-[#748078] ml-1">
                  Swipe {currentPage + 1}/{slides.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => scrollToSlide(currentPage + 1)}
                disabled={currentPage >= slides.length - 1}
                className="w-7 h-7 rounded-full bg-white border border-[#E4E8E5] flex items-center justify-center disabled:opacity-35"
                aria-label="Next menu page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SearchScreen({
  menuItems,
  recentSearches,
  onSaveSearch,
  onSelectProduct,
}: {
  menuItems: MenuItem[];
  recentSearches: string[];
  onSaveSearch: (q: string) => void;
  onSelectProduct: (item: MenuItem) => void;
}) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menuItems.filter(
      (m) =>
        m.is_available &&
        (!q ||
          m.name.toLowerCase().includes(q) ||
          (m.description || "").toLowerCase().includes(q) ||
          (m.kitchen_station || "").toLowerCase().includes(q))
    );
  }, [menuItems, query]);

  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col p-3 gap-2.5">
      <div className="shrink-0 relative">
        <Search className="w-4 h-4 text-[#748078] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onBlur={() => query.trim() && onSaveSearch(query.trim())}
          placeholder="Search dishes, ingredients, or category"
          className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-white border border-[#E4E8E5] text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#748078]"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!query && recentSearches.length > 0 && (
        <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#748078] shrink-0">
            Recent:
          </span>
          {recentSearches.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="px-2.5 py-1 rounded-full bg-[#E6F1EC] text-[#176B50] text-[11px] font-semibold shrink-0"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {results.length === 0 ? (
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <div className="rounded-2xl bg-white border border-[#E4E8E5] p-6 text-center text-xs text-[#748078]">
            No dishes match &ldquo;{query}&rdquo;.
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-rows-2 grid-flow-col auto-cols-[72%] gap-2 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden pb-1">
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (query.trim()) onSaveSearch(query.trim());
                onSelectProduct(item);
              }}
              className="snap-start text-left rounded-2xl bg-white border border-[#E4E8E5] p-2.5 flex items-center gap-2.5 shadow-xs overflow-hidden"
            >
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#E6F1EC] shrink-0">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[10px] text-[#748078]">
                    Dish
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <VegIndicator type={item.veg_type} />
                  <span className="text-xs font-bold text-[#17211D] truncate">
                    {item.name}
                  </span>
                </div>
                {item.description && (
                  <div className="text-[10px] text-[#748078] line-clamp-2 mt-0.5">
                    {item.description}
                  </div>
                )}
                <div className="text-xs font-bold text-[#176B50] mt-1">
                  {formatINR(item.price)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDetailScreen({
  item,
  addons,
  recipes,
  ingredients,
  initialCartItem,
  onAddToCart,
}: {
  item: MenuItem;
  addons: ProductAddon[];
  recipes?: RecipeItem[];
  ingredients?: Ingredient[];
  initialCartItem?: QrCartItem | null;
  onAddToCart: (line: QrCartItem) => void;
}) {
  const [selectedVariant, setSelectedVariant] = useState(
    initialCartItem?.variant_name || item.variants?.[0]?.name || ""
  );
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(
    initialCartItem?.addons.map((a) => a.id) || []
  );
  const [qty, setQty] = useState(initialCartItem?.quantity || 1);
  const [note, setNote] = useState(initialCartItem?.special_instructions || "");

  const stockStatus = checkItemStockAvailability({
    item,
    quantityRequested: qty,
    recipes,
    ingredients,
  });

  const variantObj = item.variants?.find((v) => v.name === selectedVariant);
  const chosenAddons = addons.filter((a) => selectedAddonIds.includes(a.id));
  const unitPrice =
    item.price +
    (variantObj?.price_delta || 0) +
    chosenAddons.reduce((s, a) => s + a.price, 0);

  const availableAddons = item.addon_ids?.length
    ? addons.filter((a) => item.addon_ids?.includes(a.id) && a.is_active)
    : addons.filter((a) => a.is_active);

  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col bg-[#F6F7F5]">
      <div className="h-36 sm:h-44 w-full bg-[#E6F1EC] relative shrink-0">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-[#748078]">
            {item.name}
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <VegIndicator type={item.veg_type} />
          {item.prep_time_mins > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-white/95 text-[10px] font-bold text-[#17211D] inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#176B50]" /> {item.prep_time_mins}m
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden">
        <div className="shrink-0">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-lg font-bold text-[#17211D] leading-tight">{item.name}</h1>
            <div className="text-base font-bold text-[#176B50] shrink-0">
              {formatINR(unitPrice)}
            </div>
          </div>
          {item.description && (
            <p className="text-[11px] text-[#748078] mt-1 line-clamp-2 leading-snug">
              {item.description}
            </p>
          )}
        </div>

        <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden justify-center">
          {item.variants && item.variants.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#E4E8E5] p-2.5 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
                Size / Variant (Required)
              </div>
              <div className="flex gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {item.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariant(v.name)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold shrink-0 transition ${
                      selectedVariant === v.name
                        ? "bg-[#E6F1EC] border-[#176B50] text-[#176B50]"
                        : "bg-[#F6F7F5] border-[#E4E8E5] text-[#17211D]"
                    }`}
                  >
                    {v.name}{" "}
                    {v.price_delta > 0 ? `(+${formatINR(v.price_delta)})` : ""}
                  </button>
                ))}
              </div>
            </div>
          )}

          {availableAddons.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#E4E8E5] p-2.5 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
                Add-ons &amp; Extras (Optional)
              </div>
              <div className="flex gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                {availableAddons.map((a) => {
                  const active = selectedAddonIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        setSelectedAddonIds((prev) =>
                          active ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                        )
                      }
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold shrink-0 transition ${
                        active
                          ? "bg-[#E6F1EC] border-[#176B50] text-[#176B50]"
                          : "bg-[#F6F7F5] border-[#E4E8E5] text-[#17211D]"
                      }`}
                    >
                      {a.name} (+{formatINR(a.price)})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-[#E4E8E5] p-2.5 space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
              Special Instructions (Optional)
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add cooking or spice instructions"
              className="w-full rounded-xl bg-[#F6F7F5] border border-[#E4E8E5] px-3 py-2 text-xs text-[#17211D] focus:outline-none focus:border-[#176B50]"
            />
          </div>
        </div>
      </div>

      {/* Fixed Bottom Add Bar */}
      <div className="shrink-0 bg-white border-t border-[#E4E8E5] px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-[#F6F7F5] border border-[#E4E8E5] rounded-xl px-1.5 py-1">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="w-8 h-8 rounded-lg bg-white flex items-center justify-center"
            aria-label="Decrease quantity"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-bold w-6 text-center">{qty}</span>
          <button
            type="button"
            onClick={() => setQty((q) => q + 1)}
            className="w-8 h-8 rounded-lg bg-white flex items-center justify-center"
            aria-label="Increase quantity"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          disabled={!stockStatus.available}
          onClick={() =>
            stockStatus.available &&
            onAddToCart({
              key:
                initialCartItem?.key ||
                `${item.id}_${selectedVariant}_${[...selectedAddonIds].sort().join(",")}_${note}`,
              menu_item_id: item.id,
              name: item.name,
              image_url: item.image_url,
              veg_type: item.veg_type,
              base_price: item.price,
              unit_price: unitPrice,
              quantity: qty,
              variant_name: selectedVariant || undefined,
              addons: chosenAddons.map((a) => ({ id: a.id, name: a.name, price: a.price })),
              special_instructions: note.trim() || undefined,
            })
          }
          className="flex-1 min-h-[44px] rounded-lg bg-[#176B50] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:bg-gray-400 transition-colors duration-150"
        >
          {!stockStatus.available
            ? "Currently Unavailable"
            : `${initialCartItem ? "Update Item" : "Add to Cart"} • ${formatINR(unitPrice * qty)}`}
        </button>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import type {
  MenuCategory,
  MenuItem,
  OrderType,
  Organization,
  Outlet,
  ProductAddon,
  TableBill,
} from "@/types/dineos";
import type { QrCartItem, QrScreen } from "./QrTypes";

const HERO_COVER =
  "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=900&q=80";

export function QrRegisterScreen({
  org,
  tableNumber,
  onRegister,
}: {
  org: Organization;
  tableNumber: string;
  onRegister: (name: string, phone: string, email: string) => void | Promise<void>;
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
    <div className="min-h-dvh w-full flex flex-col justify-between bg-[#F8F6F0]">
      <header className="sticky top-0 z-20 bg-[#F8F6F0]/95 backdrop-blur border-b border-[#EAE7DE] px-4 py-3 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-[#214A35] text-[#F8F6F0] font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
          {org.logo_url ? (
            <img src={org.logo_url} alt={org.name} className="w-full h-full object-cover" />
          ) : (
            org.name.charAt(0).toUpperCase()
          )}
        </div>
        <div className="min-w-0">
          <div
            className="text-sm font-bold text-[#27332B] truncate"
            style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
          >
            {org.name}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#214A35]">
            Table {tableNumber} • QR Ordering
          </div>
        </div>
      </header>

      <div className="flex-1 px-4 py-4 space-y-5">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EFE5] text-[#214A35] text-[10px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-[#C49A5A]" /> Table {tableNumber} • Exclusive Member Offer
          </span>
          <h1
            className="text-2xl sm:text-3xl font-bold text-[#27332B] leading-tight"
            style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
          >
            Register for Maximum Discount
          </h1>
          <p className="text-xs text-[#27332B]/70 leading-relaxed">
            Unlock exclusive table discounts, special offers, and instant order updates at {org.name}.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-[#EAE7DE] p-5 space-y-4 shadow-sm">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60 mb-1.5">
              Full Name *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3.5 py-2.5 text-base text-[#27332B]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60 mb-1.5">
              Phone Number *
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile Number"
              className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3.5 py-2.5 text-base text-[#27332B]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60 mb-1.5">
              Email Address *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3.5 py-2.5 text-base text-[#27332B]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-[#214A35] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#193A29] transition disabled:opacity-50"
          >
            {submitting ? "Unlocking Discounts..." : "Register & Unlock Discount"} <ArrowRight className="w-4 h-4 text-[#C49A5A]" />
          </button>
        </form>
      </div>

      <div className="px-4 py-3 text-center text-[11px] text-[#27332B]/50">
        {org.name} • Direct Table Ordering
      </div>
    </div>
  );
}

export function WelcomeScreen({
  org,
  outlet,
  tableNumber,
  reviewCount,
  onOrderNow,
}: {
  org: Organization;
  outlet: Outlet;
  tableNumber: string;
  reviewCount: number;
  onOrderNow: () => void;
  onCancel?: () => void;
}) {
  return (
    <div className="min-h-dvh w-full flex flex-col justify-between bg-[#F8F6F0]">
      <div>
        <div className="relative h-72 w-full overflow-hidden">
          <img
            src={HERO_COVER}
            alt={org.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#214A35] via-[#214A35]/40 to-transparent" />
          <div className="absolute top-3.5 left-4 flex items-center gap-2 bg-[#F8F6F0]/95 backdrop-blur px-3 py-1.5 rounded-full shadow-sm">
            <div className="w-5 h-5 rounded-full bg-[#214A35] text-white text-[10px] font-bold flex items-center justify-center overflow-hidden">
              {org.logo_url ? (
                <img src={org.logo_url} alt={org.name} className="w-full h-full object-cover" />
              ) : (
                org.name.charAt(0).toUpperCase()
              )}
            </div>
            <span className="text-xs font-bold text-[#27332B]">{org.name}</span>
          </div>
          <div className="absolute bottom-5 left-5 right-5 text-white space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C49A5A] text-white text-[11px] font-bold tracking-wide">
              TABLE {tableNumber} • QR VERIFIED
            </span>
            <h1
              className="text-3xl font-bold leading-tight"
              style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
            >
              {org.name}
            </h1>
            <p className="text-xs text-white/85">
              {org.business_category} • {outlet.name}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 grid grid-cols-3 gap-2 text-center shadow-sm">
            <div>
              <div className="inline-flex items-center gap-1 text-xs font-bold text-[#214A35]">
                <Star className="w-3.5 h-3.5 fill-[#C49A5A] text-[#C49A5A]" /> 4.9
              </div>
              <div className="text-[10px] text-[#27332B]/60 mt-0.5">
                {reviewCount + 120} reviews
              </div>
            </div>
            <div className="border-x border-[#EAE7DE]">
              <div className="inline-flex items-center gap-1 text-xs font-bold text-[#214A35]">
                <Clock className="w-3.5 h-3.5 text-[#C49A5A]" /> 8 AM – 11 PM
              </div>
              <div className="text-[10px] text-[#27332B]/60 mt-0.5">Open today</div>
            </div>
            <div>
              <div className="inline-flex items-center gap-1 text-xs font-bold text-[#214A35]">
                <MapPin className="w-3.5 h-3.5 text-[#C49A5A]" /> {outlet.city}
              </div>
              <div className="text-[10px] text-[#27332B]/60 mt-0.5">Dine-in &amp; Pickup</div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#E8EFE5] border border-[#EAE7DE] p-4 text-xs text-[#27332B]/80 leading-relaxed">
            Welcome to <strong className="text-[#214A35]">{org.name}</strong>. Browse our curated kitchen &amp; espresso menu, customize your order, and send it straight to our kitchen from Table <strong>{tableNumber}</strong>.
          </div>
        </div>
      </div>

      <div className="p-5">
        <button
          onClick={onOrderNow}
          className="w-full py-4 rounded-2xl bg-[#214A35] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg hover:bg-[#193A29] transition"
        >
          Order Now <ArrowRight className="w-4 h-4 text-[#C49A5A]" />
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
  onToggleFavorite: (id: string) => void;
  onSelectProduct: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem) => void;
  onNavigate: (s: QrScreen) => void;
}) {
  const [selectedCat, setSelectedCat] = useState("all");
  const [expandedImageByCat, setExpandedImageByCat] = useState<Record<string, string>>({});

  const visibleItems = menuItems.filter((m) => {
    if (!m.is_available) return false;
    if (selectedCat !== "all" && m.category_id !== selectedCat) return false;
    return true;
  });

  const featured = menuItems.filter((m) => m.is_available && m.is_featured);

  // Group visible items by category so each category initially expands ONLY its first item's image.
  const groupedSections: { id: string; name: string; items: MenuItem[] }[] = [];
  if (selectedCat === "all") {
    for (const c of categories) {
      const catItems = visibleItems.filter((m) => m.category_id === c.id);
      if (catItems.length > 0) {
        groupedSections.push({ id: c.id, name: c.name, items: catItems });
      }
    }
    const knownCatIds = new Set(categories.map((c) => c.id));
    const uncategorized = visibleItems.filter((m) => !knownCatIds.has(m.category_id));
    if (uncategorized.length > 0) {
      groupedSections.push({ id: "other", name: "More Items", items: uncategorized });
    }
  } else {
    const activeCatObj = categories.find((c) => c.id === selectedCat);
    groupedSections.push({
      id: selectedCat,
      name: activeCatObj?.name || "Menu",
      items: visibleItems,
    });
  }

  return (
    <div className="p-4 space-y-5">
      {activeBill && activeBill.total_amount > 0 && (
        <button
          onClick={() => onNavigate("table_bill")}
          className="w-full rounded-2xl bg-[#E8EFE5] border border-[#214A35]/20 px-4 py-3 flex items-center justify-between text-left hover:bg-[#dfe9dc] transition"
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#214A35]">
              Active Table Bill · {activeBill.bill_number}
            </div>
            <div className="text-xs text-[#27332B]/80 mt-0.5">
              Table {tableNumber} • {activeBill.submission_count || 1} round{(activeBill.submission_count || 1) === 1 ? "" : "s"} • New orders add to this bill
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-sm font-bold text-[#214A35]">{formatINR(activeBill.total_amount)}</div>
            <div className="text-[10px] font-semibold text-[#214A35] underline">View Bill →</div>
          </div>
        </button>
      )}

      {/* Editorial Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-[#EAE7DE] bg-white shadow-sm">
        <div className="h-32 w-full relative">
          <img src={HERO_COVER} alt={org.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#214A35]/90 via-[#214A35]/60 to-transparent" />
          <div className="absolute inset-0 p-4 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-[#C49A5A] text-[10px] font-bold uppercase">
                {orderType === "dine_in" ? `Dine-In • Table ${tableNumber}` : "Takeaway"}
              </span>
              <button
                onClick={() => onNavigate("info")}
                className="w-7 h-7 rounded-full bg-white/20 backdrop-blur flex items-center justify-center"
                aria-label="Restaurant info"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              <h2
                className="text-xl font-bold"
                style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
              >
                {outlet.name}
              </h2>
              <div className="text-[11px] text-white/85 flex items-center gap-3 mt-0.5">
                <span>★ 4.9</span>
                <span>• Prep ~12 mins</span>
                <button
                  onClick={() => onNavigate("checkout_type")}
                  className="underline text-[#E8EFE5] font-semibold"
                >
                  Change mode
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Category Pills (No scrollbar) */}
      <div className="flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <button
          onClick={() => setSelectedCat("all")}
          className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition ${
            selectedCat === "all"
              ? "bg-[#214A35] text-white"
              : "bg-white border border-[#EAE7DE] text-[#27332B]"
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCat(c.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition ${
              selectedCat === c.id
                ? "bg-[#214A35] text-white"
                : "bg-white border border-[#EAE7DE] text-[#27332B]"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Chef's Specials / Bestsellers */}
      {selectedCat === "all" && featured.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3
              className="text-base font-bold text-[#27332B] flex items-center gap-1.5"
              style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
            >
              <Sparkles className="w-4 h-4 text-[#C49A5A]" /> Chef&apos;s Specials
            </h3>
            <button
              onClick={() => onNavigate("coupons")}
              className="text-xs font-bold text-[#214A35] underline"
            >
              View Offers
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {featured.map((item) => (
              <div
                key={`feat-${item.id}`}
                onClick={() => onSelectProduct(item)}
                className="w-44 shrink-0 rounded-2xl bg-white border border-[#EAE7DE] overflow-hidden shadow-sm cursor-pointer"
              >
                <div className="h-24 w-full bg-[#E8EFE5] relative">
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#214A35] text-white text-[9px] font-bold">
                    Bestseller
                  </span>
                </div>
                <div className="p-2.5">
                  <div className="text-xs font-bold truncate">{item.name}</div>
                  <div className="text-xs font-bold text-[#214A35] mt-1">
                    {formatINR(item.price)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Menu Cards — Accordion Image per Category (1st item image open by default) */}
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h3
            className="text-base font-bold text-[#27332B]"
            style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
          >
            Curated Menu ({visibleItems.length})
          </h3>
          <span className="text-[10px] font-semibold text-[#27332B]/55">
            Tap an item to view photo
          </span>
        </div>

        {groupedSections.map((section) => {
          const activeItemId =
            expandedImageByCat[section.id] &&
            section.items.some((i) => i.id === expandedImageByCat[section.id])
              ? expandedImageByCat[section.id]
              : section.items[0]?.id;

          return (
            <div key={section.id} className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h4
                  className="text-sm font-bold text-[#214A35]"
                  style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
                >
                  {section.name}
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8EFE5] text-[#214A35]">
                  {section.items.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {section.items.map((item) => {
                  const isFav = favorites.includes(item.id);
                  const isImageOpen = activeItemId === item.id;
                  const hasCustomizations = Boolean(
                    (item.variants && item.variants.length > 0) ||
                      (item.addon_ids && item.addon_ids.length > 0)
                  );

                  return (
                    <div
                      key={item.id}
                      onClick={() =>
                        setExpandedImageByCat((prev) => ({
                          ...prev,
                          [section.id]: item.id,
                        }))
                      }
                      className={`rounded-2xl bg-white border overflow-hidden shadow-sm flex flex-col cursor-pointer transition-all ${
                        isImageOpen ? "border-[#214A35]/35" : "border-[#EAE7DE]"
                      }`}
                    >
                      {isImageOpen && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectProduct(item);
                          }}
                          className="h-44 w-full bg-[#E8EFE5] relative"
                        >
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs text-[#27332B]/50">
                              No Image
                            </div>
                          )}
                          <span
                            className={`absolute top-3 left-3 w-4 h-4 rounded border bg-white/95 flex items-center justify-center ${
                              item.veg_type === "veg" ? "border-[#214A35]" : "border-red-600"
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                item.veg_type === "veg" ? "bg-[#214A35]" : "bg-red-600"
                              }`}
                            />
                          </span>
                          {item.is_featured && (
                            <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-[#C49A5A] text-white text-[10px] font-bold">
                              Chef&apos;s Special
                            </span>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(item.id);
                            }}
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center shadow"
                            aria-label="Favorite"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isFav ? "fill-red-500 text-red-500" : "text-[#27332B]/60"
                              }`}
                            />
                          </button>
                        </div>
                      )}

                      <div className="p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {!isImageOpen && (
                              <span
                                className={`w-3.5 h-3.5 rounded border bg-white shrink-0 flex items-center justify-center ${
                                  item.veg_type === "veg" ? "border-[#214A35]" : "border-red-600"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    item.veg_type === "veg" ? "bg-[#214A35]" : "bg-red-600"
                                  }`}
                                />
                              </span>
                            )}
                            <div
                              className="text-sm font-bold text-[#27332B] truncate"
                              style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
                            >
                              {item.name}
                            </div>
                          </div>
                          {item.description && (
                            <p className="text-xs text-[#27332B]/65 mt-0.5 line-clamp-2">
                              {item.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2.5 mt-1.5">
                            <span className="text-sm font-bold text-[#214A35]">
                              {formatINR(item.price)}
                            </span>
                            {hasCustomizations && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectProduct(item);
                                }}
                                className="text-[10px] font-semibold text-[#C49A5A] underline"
                              >
                                Customize
                              </button>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (hasCustomizations) {
                              onSelectProduct(item);
                            } else {
                              onQuickAdd(item);
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-[#214A35] text-white text-xs font-bold shrink-0 hover:bg-[#193A29] transition"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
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
  const suggestions = ["Cortado", "Tartine", "Cheesecake", "Iced Brew"];

  const results = menuItems.filter(
    (m) =>
      m.is_available &&
      (m.name.toLowerCase().includes(query.toLowerCase()) ||
        (m.description || "").toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="p-4 space-y-4">
      <div className="relative">
        <Search className="w-4 h-4 text-[#27332B]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onBlur={() => query.trim() && onSaveSearch(query.trim())}
          placeholder="Search menu"
          className="w-full pl-10 pr-9 py-3 rounded-2xl bg-white border border-[#EAE7DE] text-sm focus:outline-none focus:border-[#214A35]"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#27332B]/50"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!query && (
        <div className="space-y-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60 mb-2">
              Suggested Searches
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => setQuery(s)}
                  className="px-3 py-1.5 rounded-full bg-white border border-[#EAE7DE] text-xs font-semibold"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          {recentSearches.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#27332B]/60 mb-2">
                Recent
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((s) => (
                  <button
                    key={s}
                    onClick={() => setQuery(s)}
                    className="px-3 py-1.5 rounded-full bg-[#E8EFE5] text-[#214A35] text-xs font-semibold"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        {results.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#EAE7DE] p-8 text-center text-xs text-[#27332B]/60">
            No dishes match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          results.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                if (query.trim()) onSaveSearch(query.trim());
                onSelectProduct(item);
              }}
              className="w-full text-left p-3 rounded-2xl bg-white border border-[#EAE7DE] flex items-center gap-3"
            >
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#E8EFE5] shrink-0">
                {item.image_url && (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold truncate">{item.name}</div>
                <div className="text-xs text-[#214A35] font-bold mt-0.5">
                  {formatINR(item.price)}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function ProductDetailScreen({
  item,
  addons,
  initialCartItem,
  onAddToCart,
}: {
  item: MenuItem;
  addons: ProductAddon[];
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
    <div className="pb-24">
      <div className="h-60 w-full bg-[#E8EFE5] relative">
        {item.image_url && (
          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
        )}
      </div>

      <div className="p-5 space-y-5">
        <div>
          <h1
            className="text-2xl font-bold text-[#27332B]"
            style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
          >
            {item.name}
          </h1>
          {item.description && (
            <p className="text-xs text-[#27332B]/70 mt-1.5 leading-relaxed">
              {item.description}
            </p>
          )}
          <div className="text-lg font-bold text-[#214A35] mt-2">
            {formatINR(item.price)}
          </div>
        </div>

        {item.variants && item.variants.length > 0 && (
          <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#214A35]">
              Select Size / Variant (Required)
            </div>
            {item.variants.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedVariant(v.name)}
                className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-semibold ${
                  selectedVariant === v.name
                    ? "bg-[#E8EFE5] border-[#214A35] text-[#214A35]"
                    : "bg-[#F8F6F0] border-[#EAE7DE]"
                }`}
              >
                <span>{v.name}</span>
                <span>{v.price_delta > 0 ? `+${formatINR(v.price_delta)}` : "Included"}</span>
              </button>
            ))}
          </div>
        )}

        {availableAddons.length > 0 && (
          <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#214A35]">
              Add-ons &amp; Extras (Optional)
            </div>
            {availableAddons.map((a) => {
              const active = selectedAddonIds.includes(a.id);
              return (
                <button
                  key={a.id}
                  onClick={() =>
                    setSelectedAddonIds((prev) =>
                      active ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                    )
                  }
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-semibold ${
                    active
                      ? "bg-[#E8EFE5] border-[#214A35] text-[#214A35]"
                      : "bg-[#F8F6F0] border-[#EAE7DE]"
                  }`}
                >
                  <span>{a.name}</span>
                  <span>+{formatINR(a.price)}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#214A35]">
            Special Instructions
          </label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Special Instructions"
            className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-2.5 text-xs"
          />
        </div>
      </div>

      {/* Sticky Bottom Add Bar */}
      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-[#EAE7DE] px-4 py-3 flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-2 bg-[#F8F6F0] border border-[#EAE7DE] rounded-xl px-2 py-1.5">
          <button
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="w-7 h-7 rounded-lg bg-white flex items-center justify-center"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-bold w-5 text-center">{qty}</span>
          <button
            onClick={() => setQty((q) => q + 1)}
            className="w-7 h-7 rounded-lg bg-white flex items-center justify-center"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={() =>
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
          className="flex-1 py-3 rounded-xl bg-[#214A35] text-white text-xs font-bold flex items-center justify-center gap-2"
        >
          {initialCartItem ? "Update Item" : "Add to Cart"} • {formatINR(unitPrice * qty)}
        </button>
      </div>
    </div>
  );
}

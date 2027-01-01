"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Palette,
  Layers,
  Clock,
  FlaskConical,
  QrCode,
  Tag,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import type { MealBundle, MenuTimeWindow, ProductPairingRule, QrFontChoice } from "@/types/dineos";

const PRESET_THEMES = [
  {
    name: "Forest & Ivory",
    primary: "#214A35",
    accent: "#C49A5A",
    bg: "#F8F6F0",
    surface: "#FFFFFF",
    text: "#27332B",
  },
  {
    name: "Espresso & Amber",
    primary: "#3D2B1F",
    accent: "#D97706",
    bg: "#FAF7F2",
    surface: "#FFFFFF",
    text: "#2B1E16",
  },
  {
    name: "Midnight Bistro",
    primary: "#1E293B",
    accent: "#10B981",
    bg: "#F4F6F8",
    surface: "#FFFFFF",
    text: "#0F172A",
  },
  {
    name: "Terracotta Kitchen",
    primary: "#9A3412",
    accent: "#EAB308",
    bg: "#FFFBF7",
    surface: "#FFFFFF",
    text: "#292524",
  },
];

export default function GrowthStudioPage() {
  const {
    growthConfig,
    updateGrowthConfig,
    branchCategories: categories,
    branchMenuItems: menuItems,
    branchTables: tables,
    updateMenuItem,
    updateTableMeta,
  } = useDineos();

  const [tab, setTab] = useState<
    "brand" | "pairings" | "bundles" | "catalog" | "experiments"
  >("brand");
  const [savedNotice, setSavedNotice] = useState("");

  // New Pairing Rule Form
  const [ruleName, setRuleName] = useState("");
  const [ruleSourceType, setRuleSourceType] = useState<"item" | "category">("item");
  const [ruleSourceId, setRuleSourceId] = useState("");
  const [ruleTargetIds, setRuleTargetIds] = useState<string[]>([]);
  const [ruleReason, setRuleReason] = useState("");

  // New Meal Bundle Form
  const [bundleName, setBundleName] = useState("");
  const [bundleDesc, setBundleDesc] = useState("");
  const [bundleItemIds, setBundleItemIds] = useState<string[]>([]);
  const [bundlePrice, setBundlePrice] = useState("");

  // New Time Window Form
  const [winName, setWinName] = useState("");
  const [winStart, setWinStart] = useState("08:00");
  const [winEnd, setWinEnd] = useState("11:30");

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(""), 2500);
  };

  const effectiveSourceId =
    ruleSourceType === "item"
      ? menuItems.some((m) => m.id === ruleSourceId)
        ? ruleSourceId
        : menuItems[0]?.id || ""
      : categories.some((c) => c.id === ruleSourceId)
      ? ruleSourceId
      : categories[0]?.id || "";

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSourceId || ruleTargetIds.length === 0) return;
    const rule: ProductPairingRule = {
      id: `pair-${Date.now()}`,
      name: ruleName.trim() || "Smart Pairing Rule",
      source_type: ruleSourceType,
      source_id: effectiveSourceId,
      target_item_ids: ruleTargetIds,
      reason_label: ruleReason.trim() || "Recommended pairing",
      is_active: true,
      priority: 5,
    };
    updateGrowthConfig({
      pairing_rules: [rule, ...growthConfig.pairing_rules],
    });
    setRuleName("");
    setRuleTargetIds([]);
    setRuleReason("");
    flashSaved("Pairing rule saved!");
  };

  const handleAddBundle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundleName.trim() || bundleItemIds.length === 0 || !Number(bundlePrice)) return;
    const b: MealBundle = {
      id: `bnd-${Date.now()}`,
      name: bundleName.trim(),
      description: bundleDesc.trim() || undefined,
      item_ids: bundleItemIds,
      bundle_price: Number(bundlePrice),
      is_active: true,
    };
    updateGrowthConfig({
      bundles: [b, ...growthConfig.bundles],
    });
    setBundleName("");
    setBundleDesc("");
    setBundleItemIds([]);
    setBundlePrice("");
    flashSaved("Meal bundle created!");
  };

  const handleAddWindow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!winName.trim()) return;
    const [sh, sm] = winStart.split(":").map((x) => Number(x) || 0);
    const [eh, em] = winEnd.split(":").map((x) => Number(x) || 0);
    const w: MenuTimeWindow = {
      id: `win-${Date.now()}`,
      name: winName.trim(),
      start_hour: sh,
      start_minute: sm,
      end_hour: eh,
      end_minute: em,
      is_active: true,
    };
    updateGrowthConfig({
      time_windows: [...growthConfig.time_windows, w],
    });
    setWinName("");
    flashSaved("Menu time window added!");
  };

  const bundleIndivSum = bundleItemIds.reduce((sum, id) => {
    const it = menuItems.find((m) => m.id === id);
    return sum + Number(it?.price || 0);
  }, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#246c4f]" /> QR Restaurant Growth Studio
          </h1>
          <p className="text-xs text-[#6f7b72]">
            Control QR branding, cross-selling pairings, meal combos, bestsellers, time menus, and A/B experiments.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs font-bold text-[#2c7957]">
            <CheckCircle2 className="w-3.5 h-3.5" /> {savedNotice}
          </span>
        )}
      </div>

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "brand" as const, label: "Theme, Checkout & Rules", icon: Palette },
          { key: "pairings" as const, label: `Pairings (${growthConfig.pairing_rules.length})`, icon: Tag },
          { key: "bundles" as const, label: `Meal Combos (${growthConfig.bundles.length})`, icon: Layers },
          { key: "catalog" as const, label: "Bestsellers, Tags & Hours", icon: Clock },
          { key: "experiments" as const, label: "A/B Test & QR Controls", icon: FlaskConical },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                tab === t.key
                  ? "bg-[#246c4f] text-white"
                  : "bg-white border border-[#e9ede7] text-[#59665c] hover:bg-[#f8f9f5]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BRANDING, CHECKOUT & RECOMMENDATION STRATEGY */}
      {tab === "brand" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="dineos-panel space-y-4">
            <div className="panel-kicker">STOREFRONT BRANDING &amp; TYPOGRAPHY</div>
            <div className="flex flex-wrap gap-2">
              {PRESET_THEMES.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    updateGrowthConfig({
                      theme: {
                        ...growthConfig.theme,
                        primary_color: p.primary,
                        accent_color: p.accent,
                        bg_color: p.bg,
                        surface_color: p.surface,
                        text_color: p.text,
                      },
                    });
                    flashSaved(`Applied ${p.name}`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs font-semibold flex items-center gap-2 hover:border-[#246c4f]"
                >
                  <span
                    className="w-3 h-3 rounded-full inline-block"
                    style={{ backgroundColor: p.primary }}
                  />
                  {p.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Primary Color
                </label>
                <input
                  type="color"
                  value={growthConfig.theme.primary_color}
                  onChange={(e) =>
                    updateGrowthConfig({
                      theme: { ...growthConfig.theme, primary_color: e.target.value },
                    })
                  }
                  className="w-full h-9 rounded-lg border border-[#e9ede7] cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Accent Color
                </label>
                <input
                  type="color"
                  value={growthConfig.theme.accent_color}
                  onChange={(e) =>
                    updateGrowthConfig({
                      theme: { ...growthConfig.theme, accent_color: e.target.value },
                    })
                  }
                  className="w-full h-9 rounded-lg border border-[#e9ede7] cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72]">
                Typography Style
              </label>
              <select
                value={growthConfig.theme.font_family}
                onChange={(e) =>
                  updateGrowthConfig({
                    theme: {
                      ...growthConfig.theme,
                      font_family: e.target.value as QrFontChoice,
                    },
                  })
                }
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs"
              >
                <option value="inter">Inter Clean Modern</option>
                <option value="jakarta">Plus Jakarta Rounded</option>
                <option value="serif">Editorial Bistro Serif</option>
              </select>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72]">
                Hero Tagline
              </label>
              <input
                value={growthConfig.theme.hero_tagline || ""}
                onChange={(e) =>
                  updateGrowthConfig({
                    theme: { ...growthConfig.theme, hero_tagline: e.target.value },
                  })
                }
                placeholder="Restaurant Tagline"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs"
              />
            </div>

            <div className="space-y-2 text-xs">
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72]">
                Custom Hero Image URL (Optional)
              </label>
              <input
                value={growthConfig.theme.hero_image_url || ""}
                onChange={(e) =>
                  updateGrowthConfig({
                    theme: {
                      ...growthConfig.theme,
                      hero_image_url: e.target.value.trim() || null,
                    },
                  })
                }
                placeholder="Hero Image URL"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="dineos-panel space-y-4">
            <div className="panel-kicker">CHECKOUT &amp; RECOMMENDATION ENGINE SETTINGS</div>
            <div className="space-y-2.5 text-xs">
              {[
                {
                  label: "Allow Pay at Counter / Pay Later",
                  checked: growthConfig.theme.enable_pay_at_counter,
                  onChange: (v: boolean) =>
                    updateGrowthConfig({
                      theme: { ...growthConfig.theme, enable_pay_at_counter: v },
                    }),
                },
                {
                  label: "Enable Instant YouPI-PG UPI Checkout",
                  checked: growthConfig.theme.enable_upi_now,
                  onChange: (v: boolean) =>
                    updateGrowthConfig({
                      theme: { ...growthConfig.theme, enable_upi_now: v },
                    }),
                },
                {
                  label: "Smart Cart Recommendations Enabled",
                  checked: growthConfig.smart_recommendations_enabled,
                  onChange: (v: boolean) =>
                    updateGrowthConfig({ smart_recommendations_enabled: v }),
                },
                {
                  label: "Frequently Bought Together (Real Order History)",
                  checked: growthConfig.fbt_enabled,
                  onChange: (v: boolean) => updateGrowthConfig({ fbt_enabled: v }),
                },
                {
                  label: "Auto-Suggest Beverages When Cart Has None",
                  checked: growthConfig.beverage_attach_enabled,
                  onChange: (v: boolean) =>
                    updateGrowthConfig({ beverage_attach_enabled: v }),
                },
                {
                  label: "Auto-Suggest Desserts When Cart Has None",
                  checked: growthConfig.dessert_attach_enabled,
                  onChange: (v: boolean) =>
                    updateGrowthConfig({ dessert_attach_enabled: v }),
                },
              ].map((row) => (
                <label
                  key={row.label}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] cursor-pointer"
                >
                  <span className="font-semibold text-[#24342a]">{row.label}</span>
                  <input
                    type="checkbox"
                    checked={row.checked}
                    onChange={(e) => {
                      row.onChange(e.target.checked);
                      flashSaved("Settings updated");
                    }}
                    className="w-4 h-4 accent-[#246c4f]"
                  />
                </label>
              ))}

              <div className="p-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex items-center justify-between">
                <span className="font-semibold text-[#24342a]">
                  Max Recommendations Shown per Screen
                </span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={growthConfig.max_recommendations_per_view}
                  onChange={(e) =>
                    updateGrowthConfig({
                      max_recommendations_per_view: Math.max(
                        1,
                        Math.min(6, Number(e.target.value) || 3)
                      ),
                    })
                  }
                  className="w-16 rounded-lg bg-white border border-[#e9ede7] px-2 py-1 text-center font-bold"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PAIRING RULES */}
      {tab === "pairings" && (
        <div className="space-y-4">
          <form onSubmit={handleAddRule} className="dineos-panel space-y-3">
            <div className="panel-kicker">ADD PRODUCT PAIRING RULE (E.G. BURGER → FRIES + DRINK)</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
              <input
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Rule Name"
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
              <select
                value={ruleSourceType}
                onChange={(e) => setRuleSourceType(e.target.value as "item" | "category")}
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              >
                <option value="item">Trigger: Menu Item</option>
                <option value="category">Trigger: Category</option>
              </select>
              <select
                value={effectiveSourceId}
                onChange={(e) => setRuleSourceId(e.target.value)}
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              >
                {ruleSourceType === "item"
                  ? menuItems.map((m) => (
                      <option key={m.id} value={m.id}>
                        When ordered: {m.name}
                      </option>
                    ))
                  : categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        When category: {c.name}
                      </option>
                    ))}
              </select>
              <input
                value={ruleReason}
                onChange={(e) => setRuleReason(e.target.value)}
                placeholder="Display Label (e.g. Pairs with Burger)"
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#6f7b72]">
                Select Suggested Items to Recommend:
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {menuItems.map((m) => {
                  const active = ruleTargetIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setRuleTargetIds((prev) =>
                          active ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                        active
                          ? "bg-[#246c4f] border-[#246c4f] text-white"
                          : "bg-[#f8f9f5] border-[#e9ede7] text-[#24342a]"
                      }`}
                    >
                      {m.name} ({formatINR(m.price)})
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="dineos-btn dineos-btn-primary">
              <Plus className="w-3.5 h-3.5" /> Save Pairing Rule
            </button>
          </form>

          <div className="dineos-panel space-y-2.5">
            <div className="panel-kicker">ACTIVE RULES ({growthConfig.pairing_rules.length})</div>
            {growthConfig.pairing_rules.length === 0 ? (
              <div className="text-xs text-[#8a948c] py-4">No custom pairing rules yet.</div>
            ) : (
              growthConfig.pairing_rules.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#24342a]">
                      {r.name} • <span className="text-[#246c4f]">{r.reason_label}</span>
                    </div>
                    <div className="text-[11px] text-[#6f7b72]">
                      Suggests:{" "}
                      {r.target_item_ids
                        .map((id) => menuItems.find((m) => m.id === id)?.name || id)
                        .join(", ")}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateGrowthConfig({
                          pairing_rules: growthConfig.pairing_rules.map((x) =>
                            x.id === r.id ? { ...x, is_active: !x.is_active } : x
                          ),
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                        r.is_active
                          ? "bg-[#edf6ef] text-[#2c7957]"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {r.is_active ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateGrowthConfig({
                          pairing_rules: growthConfig.pairing_rules.filter((x) => x.id !== r.id),
                        })
                      }
                      className="p-1 text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MEAL COMBO BUNDLES */}
      {tab === "bundles" && (
        <div className="space-y-4">
          <form onSubmit={handleAddBundle} className="dineos-panel space-y-3">
            <div className="panel-kicker">CREATE MEAL BUNDLE / VALUE COMBO</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <input
                value={bundleName}
                onChange={(e) => setBundleName(e.target.value)}
                placeholder="Combo Name"
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
              <input
                value={bundleDesc}
                onChange={(e) => setBundleDesc(e.target.value)}
                placeholder="Description"
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
              <input
                type="number"
                min={1}
                step="0.01"
                value={bundlePrice}
                onChange={(e) => setBundlePrice(e.target.value)}
                placeholder="Bundle Price (₹)"
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#6f7b72]">
                Select Items Included (Individual value: {formatINR(bundleIndivSum)}):
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {menuItems.map((m) => {
                  const active = bundleItemIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setBundleItemIds((prev) =>
                          active ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                        active
                          ? "bg-[#246c4f] border-[#246c4f] text-white"
                          : "bg-[#f8f9f5] border-[#e9ede7] text-[#24342a]"
                      }`}
                    >
                      {m.name} ({formatINR(m.price)})
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="dineos-btn dineos-btn-primary">
              <Plus className="w-3.5 h-3.5" /> Create Meal Combo
            </button>
          </form>

          <div className="dineos-panel space-y-2.5">
            <div className="panel-kicker">CONFIGURED BUNDLES ({growthConfig.bundles.length})</div>
            {growthConfig.bundles.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-[#24342a]">
                    {b.name} • <span className="text-[#246c4f]">{formatINR(b.bundle_price)}</span>
                  </div>
                  <div className="text-[11px] text-[#6f7b72]">
                    {b.item_ids.map((id) => menuItems.find((m) => m.id === id)?.name || id).join(" + ")}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateGrowthConfig({
                        bundles: growthConfig.bundles.map((x) =>
                          x.id === b.id ? { ...x, is_active: !x.is_active } : x
                        ),
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                      b.is_active ? "bg-[#edf6ef] text-[#2c7957]" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {b.is_active ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateGrowthConfig({
                        bundles: growthConfig.bundles.filter((x) => x.id !== b.id),
                      })
                    }
                    className="p-1 text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: BESTSELLERS, CHEF PICKS, BEVERAGE/DESSERT TAGS & TIME WINDOWS */}
      {tab === "catalog" && (
        <div className="space-y-4">
          <form onSubmit={handleAddWindow} className="dineos-panel space-y-3">
            <div className="panel-kicker">TIME-BASED MENU WINDOWS</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
              <input
                value={winName}
                onChange={(e) => setWinName(e.target.value)}
                placeholder="Window Name (e.g. Breakfast)"
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
              <input
                type="time"
                value={winStart}
                onChange={(e) => setWinStart(e.target.value)}
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
              <input
                type="time"
                value={winEnd}
                onChange={(e) => setWinEnd(e.target.value)}
                className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
              <button type="submit" className="dineos-btn dineos-btn-primary">
                <Plus className="w-3.5 h-3.5" /> Add Time Window
              </button>
            </div>
            {growthConfig.time_windows.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {growthConfig.time_windows.map((w) => (
                  <span
                    key={w.id}
                    className="px-2.5 py-1 rounded-full bg-[#edf6ef] border border-[#dce9df] text-[11px] font-bold text-[#246c4f] inline-flex items-center gap-1.5"
                  >
                    {w.name} ({String(w.start_hour).padStart(2, "0")}:{String(w.start_minute).padStart(2, "0")}–
                    {String(w.end_hour).padStart(2, "0")}:{String(w.end_minute).padStart(2, "0")})
                    <button
                      type="button"
                      onClick={() =>
                        updateGrowthConfig({
                          time_windows: growthConfig.time_windows.filter((x) => x.id !== w.id),
                        })
                      }
                      className="text-red-600 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </form>

          <div className="dineos-panel space-y-3">
            <div className="panel-kicker">DISH TAGS, AVAILABILITY &amp; SERVING WINDOWS</div>
            <div className="overflow-x-auto">
              <table className="dineos-table">
                <thead>
                  <tr>
                    <th>Dish</th>
                    <th>Price</th>
                    <th>Available</th>
                    <th>Bestseller</th>
                    <th>Chef Pick</th>
                    <th>Beverage</th>
                    <th>Dessert</th>
                    <th>Time Window</th>
                  </tr>
                </thead>
                <tbody>
                  {menuItems.map((m) => (
                    <tr key={m.id}>
                      <td className="font-semibold text-[#24342a]">{m.name}</td>
                      <td>{formatINR(m.price)}</td>
                      <td>
                        <input
                          type="checkbox"
                          checked={m.is_available}
                          onChange={(e) =>
                            updateMenuItem(m.id, { is_available: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#246c4f]"
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(m.is_bestseller)}
                          onChange={(e) =>
                            updateMenuItem(m.id, { is_bestseller: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#246c4f]"
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(m.is_chef_recommended)}
                          onChange={(e) =>
                            updateMenuItem(m.id, { is_chef_recommended: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#246c4f]"
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(m.is_beverage)}
                          onChange={(e) =>
                            updateMenuItem(m.id, { is_beverage: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#246c4f]"
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(m.is_dessert)}
                          onChange={(e) =>
                            updateMenuItem(m.id, { is_dessert: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#246c4f]"
                        />
                      </td>
                      <td>
                        <select
                          value={m.time_window_ids?.[0] || ""}
                          onChange={(e) =>
                            updateMenuItem(m.id, {
                              time_window_ids: e.target.value ? [e.target.value] : [],
                            })
                          }
                          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2 py-1 text-xs"
                        >
                          <option value="">All Hours</option>
                          {growthConfig.time_windows.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: A/B TESTING & TABLE QR CONTROLS */}
      {tab === "experiments" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="dineos-panel space-y-3 text-xs">
            <div className="panel-kicker">A/B EXPERIMENTATION</div>
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] cursor-pointer">
              <span className="font-bold text-[#24342a]">Enable Split A/B Experiment</span>
              <input
                type="checkbox"
                checked={growthConfig.ab_test.enabled}
                onChange={(e) =>
                  updateGrowthConfig({
                    ab_test: { ...growthConfig.ab_test, enabled: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-[#246c4f]"
              />
            </label>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Experiment Name
              </label>
              <input
                value={growthConfig.ab_test.experiment_name}
                onChange={(e) =>
                  updateGrowthConfig({
                    ab_test: { ...growthConfig.ab_test, experiment_name: e.target.value },
                  })
                }
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                  Variant B Max Recs
                </label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={growthConfig.ab_test.variant_b_max_recommendations}
                  onChange={(e) =>
                    updateGrowthConfig({
                      ab_test: {
                        ...growthConfig.ab_test,
                        variant_b_max_recommendations: Math.max(1, Number(e.target.value) || 4),
                      },
                    })
                  }
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2"
                />
              </div>
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] cursor-pointer mt-4">
                <input
                  type="checkbox"
                  checked={growthConfig.ab_test.variant_b_show_bundles_on_home}
                  onChange={(e) =>
                    updateGrowthConfig({
                      ab_test: {
                        ...growthConfig.ab_test,
                        variant_b_show_bundles_on_home: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-[#246c4f]"
                />
                <span className="font-semibold">Show Combos on Variant B Home</span>
              </label>
            </div>
          </div>

          <div className="dineos-panel space-y-3 text-xs">
            <div className="panel-kicker flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" /> TABLE QR LIFECYCLE CONTROLS
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {tables.map((t) => {
                const isEnabled = t.qr_enabled !== false;
                return (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[#24342a]">Table {t.table_number}</div>
                      <div className="text-[10px] text-[#6f7b72]">
                        {t.qr_expires_at ? `Expires: ${new Date(t.qr_expires_at).toLocaleString()}` : "Permanent QR (No Expiry)"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateTableMeta(t.id, { qr_enabled: !isEnabled })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          isEnabled
                            ? "bg-[#edf6ef] text-[#2c7957]"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {isEnabled ? "Active" : "Paused"}
                      </button>
                      {t.qr_expires_at ? (
                        <button
                          type="button"
                          onClick={() => updateTableMeta(t.id, { qr_expires_at: null })}
                          className="px-2 py-1 rounded-lg bg-white border border-[#e9ede7] text-[10px] font-semibold"
                        >
                          Make Permanent
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

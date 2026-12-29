"use client";

import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Sparkles,
  Link as LinkIcon,
  ImagePlus,
  ChefHat,
  X,
  Pencil,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import {
  SmartAutocompleteInput,
  type AutocompleteSuggestion,
} from "@/components/SmartAutocompleteInput";
import type { MenuItem } from "@/types/dineos";

function compressDishImage(
  file: File,
  onDone: (dataUrl: string) => void
) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result !== "string") return;
    const rawUrl = reader.result;
    const img = new Image();
    img.onload = () => {
      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        onDone(canvas.toDataURL("image/jpeg", 0.82));
      } else {
        onDone(rawUrl);
      }
    };
    img.onerror = () => onDone(rawUrl);
    img.src = rawUrl;
  };
  reader.readAsDataURL(file);
}

export default function MenuManagementPage() {
  const {
    branchCategories,
    branchMenuItems,
    addons,
    branchIngredients,
    recipes,
    addCategory,
    deleteCategory,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    addAddon,
    addIngredient,
    linkRecipe,
    unlinkRecipe,
  } = useDineos();

  const [tab, setTab] = useState<"items" | "addons">("items");
  const [selectedCategoryView, setSelectedCategoryView] = useState<string>("all");
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  // Category creation state
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [catNotice, setCatNotice] = useState("");

  // Add item state
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCat, setItemCat] = useState(branchCategories[0]?.id || "");
  const [itemVegType, setItemVegType] = useState<"veg" | "non_veg" | "egg">("veg");
  const [itemStation, setItemStation] = useState("Main Kitchen");
  const [itemImageUrl, setItemImageUrl] = useState("");
  const [itemError, setItemError] = useState("");
  const [itemSuccess, setItemSuccess] = useState("");

  // Recipe draft modal for new dish
  const [recipePadOpen, setRecipePadOpen] = useState(false);
  const [recipeDrafts, setRecipeDrafts] = useState<
    { name: string; quantity: number; unit: "g" | "ml" | "pcs" | "kg" }[]
  >([]);
  const [draftIngName, setDraftIngName] = useState("");
  const [draftIngQty, setDraftIngQty] = useState("15");
  const [draftIngUnit, setDraftIngUnit] = useState<"g" | "ml" | "pcs" | "kg">("g");
  const [recipeNotes, setRecipeNotes] = useState("");

  // Edit existing dish modal
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCat, setEditCat] = useState("");
  const [editVeg, setEditVeg] = useState<"veg" | "non_veg" | "egg">("veg");
  const [editStation, setEditStation] = useState("");
  const [editImage, setEditImage] = useState("");
  const [editIngName, setEditIngName] = useState("");
  const [editIngQty, setEditIngQty] = useState("15");
  const [editIngUnit, setEditIngUnit] = useState<"g" | "ml" | "pcs" | "kg">("g");

  // Add-ons
  const [addonName, setAddonName] = useState("");
  const [addonPrice, setAddonPrice] = useState("");

  // Inline quick link on card
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [linkIngId, setLinkIngId] = useState("");
  const [linkQty, setLinkQty] = useState("15");

  const effectiveItemCat = branchCategories.some((c) => c.id === itemCat)
    ? itemCat
    : branchCategories[0]?.id || "";

  const effectiveLinkIngId = branchIngredients.some((i) => i.id === linkIngId)
    ? linkIngId
    : branchIngredients[0]?.id || "";

  const handleSelectCategorySuggestion = (s: AutocompleteSuggestion) => {
    if (s.description && !catDescription.trim()) {
      setCatDescription(s.description);
    }
  };

  const handleAddCat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) return;
    const existing = branchCategories.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    const created = existing || addCategory(trimmed, catDescription.trim());
    setItemCat(created.id);
    setSelectedCategoryView("all");
    setCollapsedCats((p) => ({ ...p, [created.id]: false }));
    setCatName("");
    setCatDescription("");
    setCatNotice(
      existing
        ? `Selected existing category "${trimmed}"`
        : `Created category "${trimmed}" — now add dishes inside it!`
    );
    setTimeout(() => setCatNotice(""), 3000);
  };

  const handleSelectDishSuggestion = (s: AutocompleteSuggestion) => {
    if (s.description && !itemDescription.trim()) {
      setItemDescription(s.description);
    }
    if (s.price && !itemPrice.trim()) {
      setItemPrice(String(s.price));
    }
    if (s.veg_type) {
      setItemVegType(s.veg_type);
    }
    if (s.kitchen_station) {
      setItemStation(s.kitchen_station);
    }
    if (s.category && !effectiveItemCat) {
      const matched = branchCategories.find(
        (c) => c.name.toLowerCase() === s.category?.toLowerCase()
      );
      if (matched) setItemCat(matched.id);
    }
    if (s.ingredients && s.ingredients.length > 0 && recipeDrafts.length === 0) {
      setRecipeDrafts(s.ingredients);
    }
    setItemError("");
  };

  const handleAddDraftIngredient = () => {
    const clean = draftIngName.trim();
    const qty = Number(draftIngQty);
    if (!clean || !qty || qty <= 0) return;
    setRecipeDrafts((prev) => [
      ...prev,
      { name: clean, quantity: qty, unit: draftIngUnit },
    ]);
    setDraftIngName("");
    setDraftIngQty("15");
    setItemError("");
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !itemPrice) {
      setItemError("Please enter dish name and price.");
      return;
    }

    let targetCatId = effectiveItemCat;
    if (!targetCatId) {
      const autoCat = addCategory(
        "General Menu",
        "All restaurant signature dishes and beverages"
      );
      targetCatId = autoCat.id;
      setItemCat(autoCat.id);
    }

    setItemError("");
    const combinedDesc =
      itemDescription.trim() || recipeNotes.trim() || undefined;

    const createdItem = addMenuItem({
      category_id: targetCatId,
      name: itemName.trim(),
      description: combinedDesc,
      price: Number(itemPrice),
      cost_price: Math.round(Number(itemPrice) * 0.3),
      image_url: itemImageUrl || undefined,
      veg_type: itemVegType,
      hsn_code: "996331",
      tax_rate: 5,
      kitchen_station: itemStation.trim() || "Main Kitchen",
      prep_time_mins: 10,
      is_available: true,
    });

    const localIngMap = new Map(
      branchIngredients.map((i) => [i.name.toLowerCase(), i])
    );
    for (const row of recipeDrafts) {
      const key = row.name.toLowerCase();
      let ing = localIngMap.get(key);
      if (!ing) {
        ing = addIngredient({
          name: row.name,
          unit: row.unit,
          current_stock: 1000,
          min_stock_alert: 100,
          cost_per_unit: 1,
        });
        localIngMap.set(key, ing);
      }
      linkRecipe(createdItem.id, ing.id, row.quantity);
    }

    setCollapsedCats((p) => ({ ...p, [targetCatId]: false }));
    setItemSuccess(
      `Added "${createdItem.name}" — synced live to Order Counter & Mobile Menu!`
    );
    setTimeout(() => setItemSuccess(""), 3000);

    setItemName("");
    setItemDescription("");
    setItemPrice("");
    setItemImageUrl("");
    setRecipeDrafts([]);
    setRecipeNotes("");
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditDescription(item.description || "");
    setEditPrice(String(item.price));
    setEditCat(item.category_id);
    setEditVeg(item.veg_type);
    setEditStation(item.kitchen_station);
    setEditImage(item.image_url || "");
    setEditIngName("");
    setEditIngQty("15");
    setEditIngUnit("g");
  };

  const handleSaveEditItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editName.trim() || !editPrice) return;
    updateMenuItem(editingItem.id, {
      name: editName.trim(),
      description: editDescription.trim() || undefined,
      price: Number(editPrice) || editingItem.price,
      category_id: editCat || editingItem.category_id,
      veg_type: editVeg,
      kitchen_station: editStation.trim() || "Main Kitchen",
      image_url: editImage || undefined,
    });
    setEditingItem(null);
    setItemSuccess(
      `Updated "${editName.trim()}" across Menu, Order Counter & Mobile Menu!`
    );
    setTimeout(() => setItemSuccess(""), 3000);
  };

  const handleAddRecipeInEditModal = () => {
    if (!editingItem || !editIngName.trim()) return;
    const qty = Number(editIngQty) || 1;
    const existing = branchIngredients.find(
      (i) => i.name.toLowerCase() === editIngName.trim().toLowerCase()
    );
    const ing =
      existing ||
      addIngredient({
        name: editIngName.trim(),
        unit: editIngUnit,
        current_stock: 1000,
        min_stock_alert: 100,
        cost_per_unit: 1,
      });
    linkRecipe(editingItem.id, ing.id, qty);
    setEditIngName("");
    setEditIngQty("15");
  };

  const handleAddAddon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addonName.trim()) return;
    addAddon(addonName.trim(), Number(addonPrice) || 0);
    setAddonName("");
    setAddonPrice("");
  };

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const visibleCategories =
    selectedCategoryView === "all"
      ? branchCategories
      : branchCategories.filter((c) => c.id === selectedCategoryView);

  const orphanItems = branchMenuItems.filter(
    (m) => !branchCategories.some((c) => c.id === m.category_id)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">Menu Management</h1>
          <p className="text-xs text-[#6f7b72]">
            Instant first-letter suggestions, dish descriptions, and recipes — synced live with Order Counter &amp; Mobile QR Menu.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTab("items")}
            className={`px-4 py-2 rounded-lg text-xs font-bold ${
              tab === "items"
                ? "bg-[#246c4f] text-white"
                : "bg-white border border-[#e9ede7] text-[#59665c]"
            }`}
          >
            Categories &amp; Products ({branchMenuItems.length})
          </button>
          <button
            onClick={() => setTab("addons")}
            className={`px-4 py-2 rounded-lg text-xs font-bold ${
              tab === "addons"
                ? "bg-[#246c4f] text-white"
                : "bg-white border border-[#e9ede7] text-[#59665c]"
            }`}
          >
            Reusable Add-ons ({addons.length})
          </button>
        </div>
      </div>

      {tab === "items" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* CREATE CATEGORY */}
            <form onSubmit={handleAddCat} className="dineos-panel space-y-3">
              <div className="panel-kicker">CREATE CATEGORY</div>
              <SmartAutocompleteInput
                type="category"
                value={catName}
                onChange={setCatName}
                onSelectSuggestion={handleSelectCategorySuggestion}
                localPool={branchCategories.map((c) => ({
                  name: c.name,
                  description: c.description,
                  source: "catalog" as const,
                }))}
                placeholder="Type 1st letter (e.g. Fast Food, Starters...)"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] focus:outline-none focus:border-[#246c4f]"
              />
              <input
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
                placeholder="Category description (optional)"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] focus:outline-none focus:border-[#246c4f]"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
              >
                Add Category
              </button>
              {catNotice && (
                <div className="text-[11px] font-semibold text-[#1f694c] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{catNotice}</span>
                </div>
              )}
            </form>

            {/* ADD MENU ITEM */}
            <form onSubmit={handleAddItem} className="lg:col-span-2 dineos-panel space-y-3">
              <div className="panel-kicker">ADD MENU ITEM</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div className="sm:col-span-2">
                  <SmartAutocompleteInput
                    type="food"
                    value={itemName}
                    onChange={setItemName}
                    onSelectSuggestion={handleSelectDishSuggestion}
                    localPool={branchMenuItems.map((m) => ({
                      name: m.name,
                      description: m.description,
                      price: m.price,
                      veg_type: m.veg_type,
                      kitchen_station: m.kitchen_station,
                      source: "catalog" as const,
                    }))}
                    placeholder="Dish Name * (type 1st letter e.g. S -> Sandwich)"
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] focus:outline-none focus:border-[#246c4f]"
                  />
                </div>
                <input
                  type="number"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="Price (INR) *"
                  className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
                <select
                  value={effectiveItemCat}
                  onChange={(e) => setItemCat(e.target.value)}
                  className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                >
                  {branchCategories.length === 0 ? (
                    <option value="">General Menu (Auto)</option>
                  ) : (
                    branchCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (
                        {branchMenuItems.filter((m) => m.category_id === c.id).length})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <textarea
                  rows={2}
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  placeholder="Dish description (shown on Menu, Order Counter & Mobile QR menu)..."
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] focus:outline-none focus:border-[#246c4f]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <select
                    value={itemVegType}
                    onChange={(e) =>
                      setItemVegType(e.target.value as "veg" | "non_veg" | "egg")
                    }
                    className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-2 text-xs text-[#202a24]"
                  >
                    <option value="veg">Veg</option>
                    <option value="non_veg">Non-Veg</option>
                    <option value="egg">Egg</option>
                  </select>
                  <input
                    value={itemStation}
                    onChange={(e) => setItemStation(e.target.value)}
                    placeholder="Kitchen Station"
                    className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-36"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#f8f9f5] border border-dashed border-[#cfd8cd] text-xs font-semibold text-[#59665c] hover:border-[#246c4f] hover:text-[#1f694c] cursor-pointer transition">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{itemImageUrl ? "Change Image" : "Upload Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) compressDishImage(f, setItemImageUrl);
                      }}
                      className="hidden"
                    />
                  </label>
                  {itemImageUrl && (
                    <img
                      src={itemImageUrl}
                      alt="Preview"
                      className="w-8 h-8 rounded-lg object-cover border border-[#e9ede7]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setRecipePadOpen(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition ${
                      recipeDrafts.length > 0
                        ? "bg-[#edf6ef] border-[#246c4f] text-[#1f694c]"
                        : "bg-[#f8f9f5] border-dashed border-[#cfd8cd] text-[#59665c] hover:border-[#246c4f] hover:text-[#1f694c]"
                    }`}
                  >
                    <ChefHat className="w-3.5 h-3.5" />
                    <span>
                      {recipeDrafts.length > 0
                        ? `Recipe (${recipeDrafts.length} added)`
                        : "Add Recipe"}
                    </span>
                  </button>
                </div>
                <button type="submit" className="dineos-btn dineos-btn-primary">
                  <Plus className="w-3.5 h-3.5" /> Add Product
                </button>
              </div>

              {itemError && (
                <div className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {itemError}
                </div>
              )}
              {itemSuccess && (
                <div className="text-xs font-semibold text-[#1f694c] bg-[#edf6ef] border border-[#dce9df] rounded-lg px-3 py-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{itemSuccess}</span>
                </div>
              )}
            </form>
          </div>

          {/* Clickable Category Filter Strip with live item counts */}
          {branchCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategoryView("all")}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                  selectedCategoryView === "all"
                    ? "bg-[#246c4f] border-[#246c4f] text-white"
                    : "bg-white border-[#e9ede7] text-[#59665c] hover:border-[#246c4f]"
                }`}
              >
                All Categories ({branchMenuItems.length})
              </button>
              {branchCategories.map((cat) => {
                const count = branchMenuItems.filter(
                  (m) => m.category_id === cat.id
                ).length;
                const active = selectedCategoryView === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryView(active ? "all" : cat.id);
                      setCollapsedCats((p) => ({ ...p, [cat.id]: false }));
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                      active
                        ? "bg-[#246c4f] border-[#246c4f] text-white"
                        : "bg-white border-[#e9ede7] text-[#59665c] hover:border-[#246c4f]"
                    }`}
                  >
                    {cat.name} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Category Accordions */}
          <div className="space-y-4">
            {visibleCategories.map((cat) => {
              const items = branchMenuItems.filter((m) => m.category_id === cat.id);
              const isCollapsed = Boolean(collapsedCats[cat.id]);
              return (
                <div key={cat.id} className="dineos-panel space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCategoryCollapse(cat.id)}
                      className="flex items-center gap-2 text-left group flex-1"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-[#6f7b72] group-hover:text-[#246c4f]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#246c4f]" />
                      )}
                      <div>
                        <h2 className="text-sm font-bold text-[#24342a] flex items-center gap-2">
                          <span>{cat.name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#eaf3ec] text-[#1f694c] text-[11px] font-bold">
                            {items.length} {items.length === 1 ? "item" : "items"}
                          </span>
                        </h2>
                        {cat.description && (
                          <p className="text-xs text-[#8a948c]">{cat.description}</p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCategory(cat.id)}
                      className="text-xs text-red-600 hover:underline font-semibold shrink-0"
                    >
                      Delete Category
                    </button>
                  </div>

                  {!isCollapsed && (
                    items.length === 0 ? (
                      <div className="rounded-xl bg-[#f8f9f5] border border-dashed border-[#dce4d9] p-4 text-xs text-[#6f7b72] flex items-center justify-between">
                        <span>
                          No dishes added to <strong>{cat.name}</strong> yet.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setItemCat(cat.id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="text-xs font-bold text-[#246c4f] hover:underline"
                        >
                          + Add item to {cat.name}
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {items.map((item) => {
                          const itemRecipes = recipes.filter(
                            (r) => r.menu_item_id === item.id
                          );
                          return (
                            <div
                              key={item.id}
                              className="rounded-xl bg-[#fbfcf9] border border-[#e9ede7] overflow-hidden flex flex-col justify-between"
                            >
                              <div>
                                <div className="h-32 w-full bg-[#f2f5f0] overflow-hidden relative">
                                  {item.image_url ? (
                                    <img
                                      src={item.image_url}
                                      alt={item.name}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-xs text-[#8a948c]">
                                      {item.name}
                                    </div>
                                  )}
                                  <span
                                    className={`absolute top-2 left-2 w-3 h-3 rounded-sm border ${
                                      item.veg_type === "veg"
                                        ? "border-[#246c4f] bg-[#eaf3ec]"
                                        : item.veg_type === "egg"
                                        ? "border-amber-500 bg-amber-100"
                                        : "border-red-500 bg-red-100"
                                    }`}
                                  />
                                  <button
                                    onClick={() =>
                                      updateMenuItem(item.id, {
                                        is_available: !item.is_available,
                                      })
                                    }
                                    className={`absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${
                                      item.is_available
                                        ? "bg-[#edf6ef] text-[#2c7957]"
                                        : "bg-white/90 text-[#8a948c]"
                                    }`}
                                  >
                                    {item.is_available ? "AVAILABLE" : "OUT OF STOCK"}
                                  </button>
                                </div>

                                <div className="p-3 space-y-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="text-xs font-bold text-[#24342a]">
                                      {item.name}
                                    </div>
                                    <div className="text-xs font-bold text-[#1f694c] tabular-nums shrink-0">
                                      {formatINR(item.price)}
                                    </div>
                                  </div>
                                  {item.description && (
                                    <p className="text-[11px] text-[#6f7b72] line-clamp-2">
                                      {item.description}
                                    </p>
                                  )}
                                  <div className="text-[10px] text-[#8a948c] pt-0.5">
                                    {item.kitchen_station}
                                  </div>
                                </div>
                              </div>

                              <div className="px-3 pb-3 space-y-2">
                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#edf0eb]">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setLinkingId(linkingId === item.id ? null : item.id)
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-white border border-[#e5eae3] text-[10px] font-semibold text-[#59665c] inline-flex items-center gap-1 hover:border-[#246c4f]"
                                    >
                                      <LinkIcon className="w-3 h-3" /> Recipe ({itemRecipes.length})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(item)}
                                      className="px-2.5 py-1 rounded-lg bg-white border border-[#e5eae3] text-[10px] font-semibold text-[#176B50] inline-flex items-center gap-1 hover:border-[#246c4f]"
                                    >
                                      <Pencil className="w-3 h-3" /> Edit
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => deleteMenuItem(item.id)}
                                    className="p-1 text-[#8a948c] hover:text-red-600"
                                    title="Delete item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {linkingId === item.id && (
                                  <div className="pt-2 border-t border-[#e9ede7] space-y-2">
                                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#2c7957] font-bold">
                                      <span>LINKED INGREDIENTS</span>
                                      <span>AUTO-SYNC ACTIVE</span>
                                    </div>
                                    {itemRecipes.map((r) => {
                                      const ing = branchIngredients.find(
                                        (i) => i.id === r.ingredient_id
                                      );
                                      return (
                                        <div
                                          key={r.id}
                                          className="text-[11px] text-[#59665c] flex justify-between items-center"
                                        >
                                          <span>{ing?.name}</span>
                                          <div className="flex items-center gap-2">
                                            <span>
                                              {r.quantity_required} {ing?.unit} / order
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                unlinkRecipe(item.id, r.ingredient_id)
                                              }
                                              className="text-red-500 hover:underline text-[10px]"
                                            >
                                              ×
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                    {branchIngredients.length > 0 && (
                                      <div className="flex gap-1.5">
                                        <select
                                          value={effectiveLinkIngId}
                                          onChange={(e) => setLinkIngId(e.target.value)}
                                          className="flex-1 rounded-lg bg-white border border-[#e9ede7] px-2 py-1 text-xs text-[#202a24]"
                                        >
                                          {branchIngredients.map((i) => (
                                            <option key={i.id} value={i.id}>
                                              {i.name} ({i.unit})
                                            </option>
                                          ))}
                                        </select>
                                        <input
                                          type="number"
                                          value={linkQty}
                                          onChange={(e) => setLinkQty(e.target.value)}
                                          className="w-16 rounded-lg bg-white border border-[#e9ede7] px-2 py-1 text-xs text-[#202a24]"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            linkRecipe(
                                              item.id,
                                              effectiveLinkIngId,
                                              Number(linkQty) || 1
                                            )
                                          }
                                          className="px-2.5 py-1 rounded-lg bg-[#246c4f] text-white text-[11px] font-bold"
                                        >
                                          + Link
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  )}
                </div>
              );
            })}

            {selectedCategoryView === "all" && orphanItems.length > 0 && (
              <div className="dineos-panel space-y-3">
                <h2 className="text-sm font-bold text-[#24342a]">
                  Uncategorized Items ({orphanItems.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {orphanItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#fbfcf9] border border-[#e9ede7] p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#24342a]">{item.name}</div>
                        <div className="text-[11px] text-[#1f694c] font-bold">
                          {formatINR(item.price)}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#e5eae3] text-[10px] font-semibold text-[#176B50]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMenuItem(item.id)}
                          className="p-1 text-[#8a948c] hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleAddAddon} className="dineos-panel space-y-3">
            <div className="panel-kicker">CREATE REUSABLE ADD-ON</div>
            <input
              value={addonName}
              onChange={(e) => setAddonName(e.target.value)}
              placeholder="Add-on Name (e.g. Extra Cheese)"
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
            <input
              type="number"
              value={addonPrice}
              onChange={(e) => setAddonPrice(e.target.value)}
              placeholder="Base Price (INR)"
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" /> Create &amp; Deploy Add-on
            </button>
          </form>

          <div className="dineos-panel space-y-2.5">
            <div className="panel-kicker">ACTIVE REUSABLE ADD-ONS ({addons.length})</div>
            {addons.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex items-center justify-between text-xs"
              >
                <span className="font-bold text-[#24342a]">{a.name}</span>
                <span className="font-bold text-[#1f694c]">+{formatINR(a.price)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recipe Pad Modal (New Dish) */}
      {recipePadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#e9ede7] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-[#246c4f]" />
                <h3 className="text-sm font-bold text-[#24342a]">
                  Recipe &amp; Ingredients Pad
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRecipePadOpen(false)}
                className="text-[#8a948c] hover:text-[#202a24]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#6f7b72]">
              Type the 1st letter of any raw material to fetch live ingredient suggestions and map quantities for auto-deduction.
            </p>

            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-6">
                <SmartAutocompleteInput
                  type="ingredient"
                  value={draftIngName}
                  onChange={setDraftIngName}
                  onSelectSuggestion={(s) => {
                    if (s.unit) setDraftIngUnit(s.unit);
                  }}
                  localPool={branchIngredients.map((i) => ({
                    name: i.name,
                    unit: (i.unit as "g" | "ml" | "pcs" | "kg") || "g",
                    source: "catalog" as const,
                  }))}
                  placeholder="Type 1st letter (e.g. Cheese, Bread)"
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
              </div>
              <input
                type="number"
                min="0.1"
                step="any"
                value={draftIngQty}
                onChange={(e) => setDraftIngQty(e.target.value)}
                placeholder="Qty"
                className="col-span-2 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-2 text-xs text-[#202a24]"
              />
              <select
                value={draftIngUnit}
                onChange={(e) =>
                  setDraftIngUnit(e.target.value as "g" | "ml" | "pcs" | "kg")
                }
                className="col-span-2 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2 py-2 text-xs text-[#202a24]"
              >
                <option value="g">g</option>
                <option value="ml">ml</option>
                <option value="pcs">pcs</option>
                <option value="kg">kg</option>
              </select>
              <button
                type="button"
                onClick={handleAddDraftIngredient}
                className="col-span-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
              >
                + Add
              </button>
            </div>

            <div className="rounded-xl bg-[#f8f9f5] border border-[#e9ede7] p-3 space-y-2 max-h-44 overflow-y-auto">
              {recipeDrafts.length === 0 ? (
                <div className="text-xs text-[#8a948c] text-center py-3">
                  No ingredients added yet. Type an ingredient and quantity above.
                </div>
              ) : (
                recipeDrafts.map((r, idx) => (
                  <div
                    key={`${r.name}-${idx}`}
                    className="flex items-center justify-between bg-white border border-[#e9ede7] rounded-lg px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#24342a]">{r.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-[#1f694c]">
                        {r.quantity} {r.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRecipeDrafts((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#8a948c] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
                RECIPE / PREPARATION NOTES (OPTIONAL)
              </label>
              <textarea
                rows={2}
                value={recipeNotes}
                onChange={(e) => setRecipeNotes(e.target.value)}
                placeholder="Preparation steps or plating notes..."
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRecipePadOpen(false)}
                className="dineos-btn dineos-btn-primary"
              >
                Save Recipe ({recipeDrafts.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Dish & Recipe Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEditItem}
            className="w-full max-w-xl rounded-2xl bg-white border border-[#e9ede7] p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#24342a]">
                Edit Menu Item: {editingItem.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-[#8a948c] hover:text-[#202a24]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                  Dish Name *
                </label>
                <SmartAutocompleteInput
                  type="food"
                  value={editName}
                  onChange={setEditName}
                  onSelectSuggestion={(s) => {
                    if (s.description && !editDescription.trim()) {
                      setEditDescription(s.description);
                    }
                  }}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                  Price (INR) *
                </label>
                <input
                  type="number"
                  required
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                  Category
                </label>
                <select
                  value={editCat}
                  onChange={(e) => setEditCat(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                >
                  {branchCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                    Type
                  </label>
                  <select
                    value={editVeg}
                    onChange={(e) =>
                      setEditVeg(e.target.value as "veg" | "non_veg" | "egg")
                    }
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-2 text-xs text-[#202a24]"
                  >
                    <option value="veg">Veg</option>
                    <option value="non_veg">Non-Veg</option>
                    <option value="egg">Egg</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                    Station
                  </label>
                  <input
                    value={editStation}
                    onChange={(e) => setEditStation(e.target.value)}
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-2 text-xs text-[#202a24]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                Dish Description
              </label>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Describe taste, ingredients, and serving..."
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f8f9f5] border border-dashed border-[#cfd8cd] text-xs font-semibold text-[#59665c] cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{editImage ? "Replace Image" : "Upload Image"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) compressDishImage(f, setEditImage);
                  }}
                  className="hidden"
                />
              </label>
              {editImage && (
                <img
                  src={editImage}
                  alt="Preview"
                  className="w-10 h-10 rounded-lg object-cover border border-[#e9ede7]"
                />
              )}
            </div>

            {/* Manage Recipe Ingredients right inside Edit modal */}
            <div className="rounded-xl bg-[#f8f9f5] border border-[#e9ede7] p-3 space-y-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#246c4f]">
                Recipe Raw Materials
              </div>
              {recipes
                .filter((r) => r.menu_item_id === editingItem.id)
                .map((r) => {
                  const ing = branchIngredients.find((i) => i.id === r.ingredient_id);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between bg-white border border-[#e9ede7] rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-[#24342a]">
                        {ing?.name || "Ingredient"}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#1f694c]">
                          {r.quantity_required} {ing?.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            unlinkRecipe(editingItem.id, r.ingredient_id)
                          }
                          className="text-red-500 text-xs font-bold"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              <div className="grid grid-cols-12 gap-1.5">
                <div className="col-span-6">
                  <SmartAutocompleteInput
                    type="ingredient"
                    value={editIngName}
                    onChange={setEditIngName}
                    onSelectSuggestion={(s) => {
                      if (s.unit) setEditIngUnit(s.unit);
                    }}
                    localPool={branchIngredients.map((i) => ({
                      name: i.name,
                      unit: (i.unit as "g" | "ml" | "pcs" | "kg") || "g",
                      source: "catalog" as const,
                    }))}
                    placeholder="Add ingredient..."
                    className="w-full rounded-lg bg-white border border-[#e9ede7] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <input
                  type="number"
                  value={editIngQty}
                  onChange={(e) => setEditIngQty(e.target.value)}
                  className="col-span-2 rounded-lg bg-white border border-[#e9ede7] px-2 py-1.5 text-xs"
                />
                <select
                  value={editIngUnit}
                  onChange={(e) =>
                    setEditIngUnit(e.target.value as "g" | "ml" | "pcs" | "kg")
                  }
                  className="col-span-2 rounded-lg bg-white border border-[#e9ede7] px-1.5 py-1.5 text-xs"
                >
                  <option value="g">g</option>
                  <option value="ml">ml</option>
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddRecipeInEditModal}
                  className="col-span-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold"
                >
                  + Link
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="dineos-btn dineos-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="dineos-btn dineos-btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

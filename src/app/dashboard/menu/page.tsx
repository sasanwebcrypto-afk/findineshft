"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Sparkles, Link as LinkIcon, ImagePlus, ChefHat, X } from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";

export default function MenuManagementPage() {
  const {
    org,
    tables,
    categories,
    menuItems,
    addons,
    ingredients,
    recipes,
    addCategory,
    deleteCategory,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    addAddon,
    addIngredient,
    linkRecipe,
  } = useDineos();

  const [tab, setTab] = useState<"items" | "addons">("items");
  const [catName, setCatName] = useState("");
  const [catNotice, setCatNotice] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCat, setItemCat] = useState(categories[0]?.id || "");
  const [itemStation, setItemStation] = useState("Main Kitchen");
  const [itemImageUrl, setItemImageUrl] = useState("");
  const [itemError, setItemError] = useState("");
  const [recipePadOpen, setRecipePadOpen] = useState(false);
  const [recipeDrafts, setRecipeDrafts] = useState<
    { name: string; quantity: number; unit: string }[]
  >([]);
  const [draftIngName, setDraftIngName] = useState("");
  const [draftIngQty, setDraftIngQty] = useState("15");
  const [draftIngUnit, setDraftIngUnit] = useState("g");
  const [recipeNotes, setRecipeNotes] = useState("");
  const [addonName, setAddonName] = useState("");
  const [addonPrice, setAddonPrice] = useState("");
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [linkIngId, setLinkIngId] = useState(ingredients[0]?.id || "");
  const [linkQty, setLinkQty] = useState("15");

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === itemCat)) {
      setItemCat(categories[0].id);
    }
  }, [categories, itemCat]);

  const handleAddCat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) return;
    addCategory(trimmed);
    setCatName("");
    setCatNotice(`Added "${trimmed}"`);
    setTimeout(() => setCatNotice(""), 2000);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
          setItemImageUrl(canvas.toDataURL("image/jpeg", 0.82));
        } else {
          setItemImageUrl(rawUrl);
        }
        setItemError("");
      };
      img.onerror = () => {
        setItemImageUrl(rawUrl);
        setItemError("");
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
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
      setItemError("Please enter item name and price.");
      return;
    }
    if (!itemImageUrl) {
      setItemError("Please upload a dish image before adding the product.");
      return;
    }
    if (recipeDrafts.length === 0) {
      setItemError("Recipe is required: please open Recipe and add at least one ingredient and quantity.");
      return;
    }
    setItemError("");
    const createdItem = addMenuItem({
      category_id: itemCat,
      name: itemName.trim(),
      description: recipeNotes.trim() || undefined,
      price: Number(itemPrice),
      cost_price: Math.round(Number(itemPrice) * 0.3),
      image_url: itemImageUrl,
      veg_type: "veg",
      hsn_code: "996331",
      tax_rate: 5,
      kitchen_station: itemStation,
      prep_time_mins: 10,
      is_available: true,
    });

    for (const row of recipeDrafts) {
      const existing = ingredients.find(
        (i) => i.name.toLowerCase() === row.name.toLowerCase()
      );
      const ing =
        existing ||
        addIngredient({
          name: row.name,
          unit: row.unit,
          current_stock: 1000,
          min_stock_alert: 100,
          cost_per_unit: 1,
        });
      linkRecipe(createdItem.id, ing.id, row.quantity);
    }

    setItemName("");
    setItemPrice("");
    setItemImageUrl("");
    setRecipeDrafts([]);
    setRecipeNotes("");
  };

  const handleAddAddon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addonName.trim()) return;
    addAddon(addonName.trim(), Number(addonPrice) || 0);
    setAddonName("");
    setAddonPrice("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">Menu Management</h1>
          <p className="text-xs text-[#6f7b72]">
            Categories, products, variants, reusable add-ons, and recipe auto-sync.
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
            Categories & Products ({menuItems.length})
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
            <form onSubmit={handleAddCat} className="dineos-panel space-y-3">
              <div className="panel-kicker">CREATE CATEGORY</div>
              <input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Specialty Espresso"
                autoComplete="off"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] focus:outline-none focus:border-[#246c4f]"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40]"
              >
                Add Category
              </button>
              {catNotice && (
                <div className="text-[11px] font-semibold text-[#1f694c]">
                  {catNotice}
                </div>
              )}
            </form>

            <form onSubmit={handleAddItem} className="lg:col-span-2 dineos-panel space-y-3">
              <div className="panel-kicker">ADD MENU ITEM</div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Item Name *"
                  className="sm:col-span-2 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
                <input
                  type="number"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="Price (INR) *"
                  className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
                <select
                  value={itemCat}
                  onChange={(e) => setItemCat(e.target.value)}
                  className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <input
                    value={itemStation}
                    onChange={(e) => setItemStation(e.target.value)}
                    placeholder="Kitchen Station"
                    className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-44"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#f8f9f5] border border-dashed border-[#cfd8cd] text-xs font-semibold text-[#59665c] hover:border-[#246c4f] hover:text-[#1f694c] cursor-pointer transition">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{itemImageUrl ? "Change Image" : "Upload Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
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
                        : "Recipe *"}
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
            </form>
          </div>

          <div className="space-y-4">
            {categories.map((cat) => {
              const items = menuItems.filter((m) => m.category_id === cat.id);
              return (
                <div key={cat.id} className="dineos-panel space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-[#24342a]">
                        {cat.name} ({items.length})
                      </h2>
                      {cat.description && (
                        <p className="text-xs text-[#8a948c]">{cat.description}</p>
                      )}
                    </div>
                    <button
                      onClick={() => deleteCategory(cat.id)}
                      className="text-xs text-red-600 hover:underline font-semibold"
                    >
                      Delete Category
                    </button>
                  </div>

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
                                  No Image
                                </div>
                              )}
                              <span
                                className={`absolute top-2 left-2 w-3 h-3 rounded-sm border ${
                                  item.veg_type === "veg"
                                    ? "border-[#246c4f] bg-[#eaf3ec]"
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
                                <div className="text-xs font-bold text-[#24342a]">{item.name}</div>
                                <div className="text-xs font-bold text-[#1f694c] tabular-nums shrink-0">
                                  {formatINR(item.price)}
                                </div>
                              </div>
                              {item.description && (
                                <p className="text-[11px] text-[#8a948c] line-clamp-2">
                                  {item.description}
                                </p>
                              )}
                              <div className="text-[10px] text-[#6f7b72] pt-0.5">
                                {item.kitchen_station}
                              </div>
                            </div>
                          </div>

                          <div className="px-3 pb-3 space-y-2">
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#edf0eb]">
                              <button
                                onClick={() =>
                                  setLinkingId(linkingId === item.id ? null : item.id)
                                }
                                className="px-2.5 py-1 rounded-lg bg-white border border-[#e5eae3] text-[10px] font-semibold text-[#59665c] inline-flex items-center gap-1 hover:border-[#246c4f]"
                              >
                                <LinkIcon className="w-3 h-3" /> Ingredients ({itemRecipes.length})
                              </button>
                              <button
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
                                const ing = ingredients.find(
                                  (i) => i.id === r.ingredient_id
                                );
                                return (
                                  <div
                                    key={r.id}
                                    className="text-[11px] text-[#59665c] flex justify-between"
                                  >
                                    <span>{ing?.name}</span>
                                    <span>
                                      {r.quantity_required} {ing?.unit} / order
                                    </span>
                                  </div>
                                );
                              })}
                              <div className="flex gap-1.5">
                                <select
                                  value={linkIngId}
                                  onChange={(e) => setLinkIngId(e.target.value)}
                                  className="flex-1 rounded-lg bg-white border border-[#e9ede7] px-2 py-1 text-xs text-[#202a24]"
                                >
                                  {ingredients.map((i) => (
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
                                  onClick={() =>
                                    linkRecipe(item.id, linkIngId, Number(linkQty) || 1)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#246c4f] text-white text-[11px] font-bold"
                                >
                                  + Link
                                </button>
                              </div>
                            </div>
                          )}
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
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleAddAddon} className="dineos-panel space-y-3">
            <div className="panel-kicker">CREATE REUSABLE ADD-ON</div>
            <input
              value={addonName}
              onChange={(e) => setAddonName(e.target.value)}
              placeholder="Add-on Name (e.g. Almond Milk)"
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
              <Sparkles className="w-3.5 h-3.5" /> Create & Deploy Add-on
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

      {/* Recipe Pad Modal */}
      {recipePadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#e9ede7] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-[#246c4f]" />
                <h3 className="text-sm font-bold text-[#24342a]">
                  Recipe & Ingredients Pad *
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
              Type each ingredient and quantity required per serving. At least one ingredient is required before saving the product.
            </p>

            {/* Ingredient + Quantity Input Row */}
            <div className="grid grid-cols-12 gap-2">
              <input
                list="dineos-ingredients-list"
                value={draftIngName}
                onChange={(e) => setDraftIngName(e.target.value)}
                placeholder="Type ingredient (e.g. Espresso Beans)"
                className="col-span-6 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
              <datalist id="dineos-ingredients-list">
                {ingredients.map((i) => (
                  <option key={i.id} value={i.name} />
                ))}
              </datalist>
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
                onChange={(e) => setDraftIngUnit(e.target.value)}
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

            {/* Added Ingredients List */}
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

            {/* Recipe / Prep Notes Pad */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
                RECIPE / PREPARATION PAD (OPTIONAL)
              </label>
              <textarea
                rows={3}
                value={recipeNotes}
                onChange={(e) => setRecipeNotes(e.target.value)}
                placeholder="Type preparation steps, plating notes, or allergen info..."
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
    </div>
  );
}

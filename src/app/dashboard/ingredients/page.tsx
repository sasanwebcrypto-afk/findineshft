"use client";

import React, { useState } from "react";
import { FlaskConical, Link as LinkIcon, Trash2, CheckCircle2 } from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";

export default function IngredientsRecipesPage() {
  const {
    branchMenuItems,
    branchIngredients,
    recipes,
    linkRecipe,
    unlinkRecipe,
  } = useDineos();
  const [selectedItemId, setSelectedItemId] = useState(branchMenuItems[0]?.id || "");
  const [selectedIngId, setSelectedIngId] = useState(branchIngredients[0]?.id || "");
  const [qty, setQty] = useState("15");
  const [notice, setNotice] = useState("");

  const effectiveItemId = branchMenuItems.some((m) => m.id === selectedItemId)
    ? selectedItemId
    : branchMenuItems[0]?.id || "";
  const effectiveIngId = branchIngredients.some((i) => i.id === selectedIngId)
    ? selectedIngId
    : branchIngredients[0]?.id || "";

  const handleLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveItemId || !effectiveIngId) return;
    linkRecipe(effectiveItemId, effectiveIngId, Number(qty) || 1);
    const dish = branchMenuItems.find((m) => m.id === effectiveItemId)?.name || "Dish";
    const ing = branchIngredients.find((i) => i.id === effectiveIngId)?.name || "Ingredient";
    setNotice(`Linked ${ing} (${Number(qty) || 1}) to ${dish}.`);
    setTimeout(() => setNotice(""), 2500);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">
          Ingredients &amp; Recipe Costing
        </h1>
        <p className="text-xs text-[#6f7b72]">
          Map exact raw ingredient quantities to menu items for automatic stock deduction and food-cost margins.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs font-semibold text-[#176B50] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form
        onSubmit={handleLink}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            MENU PRODUCT
          </label>
          <select
            value={effectiveItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          >
            {branchMenuItems.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            INGREDIENT
          </label>
          <select
            value={effectiveIngId}
            onChange={(e) => setSelectedIngId(e.target.value)}
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          >
            {branchIngredients.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.unit})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            QTY PER SERVING
          </label>
          <input
            type="number"
            step="any"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
        </div>
        <button
          type="submit"
          className="dineos-btn dineos-btn-primary justify-center"
        >
          <LinkIcon className="w-3.5 h-3.5" /> Link Recipe
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {branchMenuItems.map((item) => {
          const itemRecs = recipes.filter((r) => r.menu_item_id === item.id);
          const recipeCost = itemRecs.reduce((sum, r) => {
            const ing = branchIngredients.find((i) => i.id === r.ingredient_id);
            return sum + (ing ? ing.cost_per_unit * r.quantity_required : 0);
          }, 0);

          return (
            <div key={item.id} className="dineos-panel space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[#246c4f]" />
                  <span className="text-sm font-bold text-[#24342a]">{item.name}</span>
                </div>
                <span className="text-xs text-[#1f694c] font-semibold">
                  Sell: {formatINR(item.price)} • Cost: {formatINR(recipeCost)}
                </span>
              </div>
              {itemRecs.length === 0 ? (
                <div className="text-xs text-[#8a948c]">No ingredients linked yet.</div>
              ) : (
                <div className="space-y-1">
                  {itemRecs.map((r) => {
                    const ing = branchIngredients.find((i) => i.id === r.ingredient_id);
                    return (
                      <div
                        key={r.id}
                        className="flex justify-between items-center text-xs text-[#59665c] bg-[#f8f9f5] border border-[#e9ede7] px-3 py-1.5 rounded-lg"
                      >
                        <span>{ing?.name || "Removed ingredient"}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {r.quantity_required} {ing?.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => unlinkRecipe(item.id, r.ingredient_id)}
                            className="text-[#8a948c] hover:text-red-600"
                            title="Unlink"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

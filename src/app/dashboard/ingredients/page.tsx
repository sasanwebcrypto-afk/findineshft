"use client";

import React, { useState } from "react";
import { FlaskConical, Link as LinkIcon } from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";

export default function IngredientsRecipesPage() {
  const { menuItems, ingredients, recipes, linkRecipe } = useDineos();
  const [selectedItemId, setSelectedItemId] = useState(menuItems[0]?.id || "");
  const [selectedIngId, setSelectedIngId] = useState(ingredients[0]?.id || "");
  const [qty, setQty] = useState("15");

  const handleLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId || !selectedIngId) return;
    linkRecipe(selectedItemId, selectedIngId, Number(qty) || 1);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">Ingredients & Recipe Costing</h1>
        <p className="text-xs text-[#6f7b72]">
          Map exact raw ingredient quantities to menu items for automatic stock deduction and food-cost margins.
        </p>
      </div>

      <form
        onSubmit={handleLink}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            MENU PRODUCT
          </label>
          <select
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          >
            {menuItems.map((m) => (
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
            value={selectedIngId}
            onChange={(e) => setSelectedIngId(e.target.value)}
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          >
            {ingredients.map((i) => (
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
        {menuItems.map((item) => {
          const itemRecs = recipes.filter((r) => r.menu_item_id === item.id);
          const recipeCost = itemRecs.reduce((sum, r) => {
            const ing = ingredients.find((i) => i.id === r.ingredient_id);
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
                    const ing = ingredients.find((i) => i.id === r.ingredient_id);
                    return (
                      <div
                        key={r.id}
                        className="flex justify-between text-xs text-[#59665c] bg-[#f8f9f5] border border-[#e9ede7] px-3 py-1.5 rounded-lg"
                      >
                        <span>{ing?.name}</span>
                        <span className="font-semibold">
                          {r.quantity_required} {ing?.unit}
                        </span>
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

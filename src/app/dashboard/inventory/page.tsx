"use client";

import React, { useState } from "react";
import { Plus, Search, AlertTriangle } from "lucide-react";
import { useDineos } from "@/lib/store";

export default function InventoryPage() {
  const { ingredients, recipes, addIngredient, adjustIngredientStock } = useDineos();
  const [name, setName] = useState("");
  const [stock, setStock] = useState("");
  const [unit, setUnit] = useState("g");
  const [minAlert, setMinAlert] = useState("100");
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addIngredient({
      name: name.trim(),
      unit,
      current_stock: Number(stock) || 0,
      min_stock_alert: Number(minAlert) || 10,
      cost_per_unit: 1,
    });
    setName("");
    setStock("");
  };

  const filtered = ingredients.filter((i) => {
    if (search && !i.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (lowOnly && i.current_stock > i.min_stock_alert) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">Inventory Stock Room</h1>
          <p className="text-xs text-[#6f7b72]">
            Real-time raw material ledger with automatic recipe deductions on completed orders.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#edf6ef] border border-[#dce9df] text-[#2c7957] text-[11px] font-bold">
          AUTO-DEDUCT ACTIVE
        </span>
      </div>

      {/* Add Stock Item */}
      <form
        onSubmit={handleAdd}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
      >
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            INGREDIENT NAME *
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Caramel Syrup"
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            STOCK QTY
          </label>
          <input
            type="number"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            placeholder="1000"
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            UNIT & ALERT
          </label>
          <div className="flex gap-1.5">
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2 py-2 text-xs text-[#202a24]"
            >
              <option value="g">g</option>
              <option value="ml">ml</option>
              <option value="pcs">pcs</option>
              <option value="kg">kg</option>
            </select>
            <input
              type="number"
              value={minAlert}
              onChange={(e) => setMinAlert(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2 py-2 text-xs text-[#202a24]"
            />
          </div>
        </div>
        <button
          type="submit"
          className="dineos-btn dineos-btn-primary justify-center"
        >
          <Plus className="w-3.5 h-3.5" /> Add Stock Item
        </button>
      </form>

      {/* Filter & Table */}
      <div className="dineos-panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#8a948c] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ingredient by name..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs text-[#202a24]"
            />
          </div>
          <button
            onClick={() => setLowOnly((p) => !p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              lowOnly
                ? "bg-[#fff4e9] border-[#f3dfc9] text-[#b77a42]"
                : "bg-white border-[#e9ede7] text-[#59665c]"
            }`}
          >
            Filter Low Stock
          </button>
        </div>

        <div className="dineos-table-wrap">
          <table className="dineos-table">
            <thead>
              <tr>
                <th>INGREDIENT</th>
                <th>CURRENT STOCK</th>
                <th>SERVINGS LEFT</th>
                <th>MIN ALERT</th>
                <th>STATUS</th>
                <th className="text-right">QUICK ADJUST</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ing) => {
                const linked = recipes.filter((r) => r.ingredient_id === ing.id);
                const maxReq = linked.length
                  ? Math.max(...linked.map((r) => r.quantity_required))
                  : 0;
                const servingsLeft =
                  maxReq > 0 ? Math.floor(ing.current_stock / maxReq) : null;
                const isLow =
                  ing.current_stock <= ing.min_stock_alert ||
                  (servingsLeft !== null && servingsLeft < 3);
                return (
                  <tr key={ing.id}>
                    <td className="font-bold text-[#24342a]">{ing.name}</td>
                    <td className="tabular-nums">
                      {ing.current_stock} {ing.unit}
                    </td>
                    <td className="tabular-nums">
                      {servingsLeft !== null ? (
                        <span
                          className={`font-bold ${
                            servingsLeft < 3 ? "text-[#b77a42]" : "text-[#1f694c]"
                          }`}
                        >
                          {servingsLeft} servings
                        </span>
                      ) : (
                        <span className="text-[#8a948c]">No recipe</span>
                      )}
                    </td>
                    <td className="text-[#8a948c]">
                      {ing.min_stock_alert} {ing.unit}
                    </td>
                    <td>
                      {isLow ? (
                        <span className="status-pill status-preparing">
                          <AlertTriangle className="w-3 h-3" /> LOW STOCK
                        </span>
                      ) : (
                        <span className="status-pill status-completed">
                          <i /> HEALTHY
                        </span>
                      )}
                    </td>
                    <td className="text-right space-x-1.5">
                      <button
                        onClick={() => adjustIngredientStock(ing.id, -10)}
                        className="px-2.5 py-1 rounded bg-[#f5f6f2] border border-[#e9ede7] text-[#59665c] font-semibold"
                      >
                        -10
                      </button>
                      <button
                        onClick={() => adjustIngredientStock(ing.id, 50)}
                        className="px-2.5 py-1 rounded bg-[#eaf3ec] text-[#1f694c] font-bold"
                      >
                        +50
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

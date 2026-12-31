"use client";

import React, { useState } from "react";
import {
  Plus,
  Search,
  AlertTriangle,
  Pencil,
  Trash2,
  CheckCircle2,
  X,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { SmartAutocompleteInput } from "@/components/SmartAutocompleteInput";
import type { Ingredient } from "@/types/dineos";

export default function InventoryPage() {
  const {
    branchIngredients,
    branchInventoryTransactions: invTransactions,
    recipes,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    adjustIngredientStock,
  } = useDineos();

  const [name, setName] = useState("");
  const [stock, setStock] = useState("");
  const [unit, setUnit] = useState("g");
  const [minAlert, setMinAlert] = useState("100");
  const [costPerUnit, setCostPerUnit] = useState("1");
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [notice, setNotice] = useState("");

  // Edit raw material state
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [editName, setEditName] = useState("");
  const [editStock, setEditStock] = useState("");
  const [editUnit, setEditUnit] = useState("g");
  const [editMinAlert, setEditMinAlert] = useState("");
  const [editCost, setEditCost] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = addIngredient({
      name: name.trim(),
      unit,
      current_stock: Number(stock) || 0,
      min_stock_alert: Number(minAlert) || 10,
      cost_per_unit: Number(costPerUnit) || 1,
    });
    setSearch("");
    setLowOnly(false);
    setNotice(
      `Saved "${created.name}" (${created.current_stock} ${created.unit}) to live Inventory!`
    );
    setTimeout(() => setNotice(""), 3000);
    setName("");
    setStock("");
  };

  const openEdit = (ing: Ingredient) => {
    setEditing(ing);
    setEditName(ing.name);
    setEditStock(String(ing.current_stock));
    setEditUnit(ing.unit);
    setEditMinAlert(String(ing.min_stock_alert));
    setEditCost(String(ing.cost_per_unit));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editName.trim()) return;
    updateIngredient(editing.id, {
      name: editName.trim(),
      current_stock: Number(editStock) || 0,
      unit: editUnit,
      min_stock_alert: Number(editMinAlert) || 10,
      cost_per_unit: Number(editCost) || 1,
    });
    setNotice(`Updated raw material "${editName.trim()}".`);
    setTimeout(() => setNotice(""), 3000);
    setEditing(null);
  };

  const filtered = branchIngredients.filter((i) => {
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
            Real-time raw material ledger with first-letter internet suggestions, easy editing, and automatic recipe deductions.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#edf6ef] border border-[#dce9df] text-[#2c7957] text-[11px] font-bold">
          AUTO-DEDUCT ACTIVE
        </span>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs font-semibold text-[#176B50] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Add Stock Item with 1st-letter Internet Autocomplete */}
      <form
        onSubmit={handleAdd}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
      >
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            RAW MATERIAL / INGREDIENT *
          </label>
          <SmartAutocompleteInput
            type="ingredient"
            value={name}
            onChange={setName}
            onSelectSuggestion={(s) => {
              if (s.unit) setUnit(s.unit);
              if (s.min_stock_alert !== undefined) {
                setMinAlert(String(s.min_stock_alert));
              }
              if (s.cost_per_unit !== undefined) {
                setCostPerUnit(String(s.cost_per_unit));
              }
            }}
            localPool={branchIngredients.map((i) => ({
              name: i.name,
              unit: (i.unit as "g" | "ml" | "pcs" | "kg") || "g",
              source: "catalog" as const,
            }))}
            placeholder="Raw Material Name"
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] focus:outline-none focus:border-[#246c4f]"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            STOCK QTY
          </label>
          <input
            type="number"
            step="any"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            placeholder="Stock Quantity"
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            UNIT &amp; MIN ALERT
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
              step="any"
              value={minAlert}
              onChange={(e) => setMinAlert(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2 py-2 text-xs text-[#202a24]"
            />
          </div>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
            COST / UNIT (₹)
          </label>
          <input
            type="number"
            step="any"
            value={costPerUnit}
            onChange={(e) => setCostPerUnit(e.target.value)}
            placeholder="Cost per Unit"
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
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
              placeholder="Search raw materials"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs text-[#202a24]"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#6f7b72]">
              Showing {filtered.length} raw materials
            </span>
            <button
              type="button"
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
                <th className="text-right">EDIT / ADJUST</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-6 text-xs text-[#8a948c]">
                    No raw materials found. Add an item above to start tracking stock!
                  </td>
                </tr>
              ) : (
                filtered.map((ing) => {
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
                      <td className="text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => adjustIngredientStock(ing.id, -10)}
                          className="px-2 py-1 rounded bg-[#f5f6f2] border border-[#e9ede7] text-[#59665c] font-semibold"
                        >
                          -10
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustIngredientStock(ing.id, 50)}
                          className="px-2 py-1 rounded bg-[#eaf3ec] text-[#1f694c] font-bold"
                        >
                          +50
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(ing)}
                          className="px-2.5 py-1 rounded bg-white border border-[#e3e7df] text-[#176B50] font-semibold inline-flex items-center gap-1 hover:border-[#246c4f]"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteIngredient(ing.id)}
                          className="p-1 text-[#8a948c] hover:text-red-600 align-middle"
                          title="Delete raw material"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement Audit Trail */}
      <div className="dineos-panel space-y-3">
        <div className="flex items-center justify-between">
          <div className="panel-kicker">
            STOCK MOVEMENT &amp; AUDIT LEDGER ({invTransactions.length})
          </div>
          <span className="text-[11px] text-[#6f7b72]">
            Automatic recipe deductions, cancellation reversals &amp; purchase receipts
          </span>
        </div>
        {invTransactions.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#8a948c]">
            No stock movements logged yet. Complete an order with linked recipes, receive a PO, or adjust stock above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dineos-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Event</th>
                  <th>Reference / Reason</th>
                  <th>Change</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {invTransactions.slice(0, 25).map((tx) => (
                  <tr key={tx.id}>
                    <td className="font-semibold text-[#24342a]">{tx.ingredient_name}</td>
                    <td>
                      <span className="px-2 py-0.5 rounded bg-[#f5f6f2] border border-[#e9ede7] text-[10px] font-bold uppercase text-[#59665c]">
                        {tx.type.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="text-xs text-[#6f7b72]">
                      {tx.reference_id ? `${tx.reference_id} • ` : ""}
                      {tx.reason || "-"}
                    </td>
                    <td
                      className={`font-bold tabular-nums ${
                        tx.quantity_delta >= 0 ? "text-[#2c7957]" : "text-red-600"
                      }`}
                    >
                      {tx.quantity_delta >= 0 ? `+${tx.quantity_delta}` : tx.quantity_delta}
                    </td>
                    <td className="tabular-nums text-[#24342a]">{tx.balance_after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Raw Material Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl bg-white border border-[#e9ede7] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#24342a]">
                Edit Raw Material: {editing.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-[#8a948c] hover:text-[#202a24]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                  Raw Material Name *
                </label>
                <SmartAutocompleteInput
                  type="ingredient"
                  value={editName}
                  onChange={setEditName}
                  onSelectSuggestion={(s) => {
                    if (s.unit) setEditUnit(s.unit);
                  }}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                    Current Stock
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                    Unit
                  </label>
                  <select
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                  >
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                    <option value="pcs">pcs</option>
                    <option value="kg">kg</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                    Min Stock Alert
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editMinAlert}
                    onChange={(e) => setEditMinAlert(e.target.value)}
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#8a948c] mb-1">
                    Cost / Unit (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editCost}
                    onChange={(e) => setEditCost(e.target.value)}
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="dineos-btn dineos-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="dineos-btn dineos-btn-primary">
                Save Raw Material
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

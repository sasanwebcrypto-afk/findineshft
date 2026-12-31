"use client";

import React, { useState } from "react";
import { Truck, Plus, CheckCircle2 } from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";

export default function SuppliersPage() {
  const {
    suppliers,
    branchIngredients: ingredients,
    purchaseOrders,
    addSupplier,
    createPurchaseOrder,
    receivePurchaseOrder,
  } = useDineos();

  const [supName, setSupName] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [poSupId, setPoSupId] = useState("");
  const [poIngId, setPoIngId] = useState("");
  const [poQty, setPoQty] = useState("500");

  const effectivePoSupId = suppliers.some((s) => s.id === poSupId)
    ? poSupId
    : suppliers[0]?.id || "";
  const effectivePoIngId = ingredients.some((i) => i.id === poIngId)
    ? poIngId
    : ingredients[0]?.id || "";

  const handleAddSup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    addSupplier({ name: supName.trim(), phone: supPhone.trim() });
    setSupName("");
    setSupPhone("");
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    const ing = ingredients.find((i) => i.id === effectivePoIngId);
    if (!ing) return;
    const qty = Number(poQty) || 100;
    createPurchaseOrder({
      supplier_id: effectivePoSupId,
      status: "ordered",
      total_amount: Number((qty * ing.cost_per_unit).toFixed(2)),
      items: [
        {
          ingredient_id: ing.id,
          ingredient_name: ing.name,
          quantity: qty,
          unit_cost: ing.cost_per_unit,
        },
      ],
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">Suppliers & Purchase Orders</h1>
        <p className="text-xs text-[#6f7b72]">
          Manage vendor relationships and receive purchase orders directly into inventory stock.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleAddSup} className="dineos-panel space-y-3">
          <div className="panel-kicker">ADD SUPPLIER</div>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Vendor Name"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
            <input
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder="Phone"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <button type="submit" className="dineos-btn dineos-btn-secondary">
            <Plus className="w-3.5 h-3.5" /> Add Supplier
          </button>
        </form>

        <form onSubmit={handleCreatePo} className="dineos-panel space-y-3">
          <div className="panel-kicker">CREATE PURCHASE ORDER</div>
          <div className="grid sm:grid-cols-3 gap-2">
            <select
              value={effectivePoSupId}
              onChange={(e) => setPoSupId(e.target.value)}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={effectivePoIngId}
              onChange={(e) => setPoIngId(e.target.value)}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            >
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={poQty}
              onChange={(e) => setPoQty(e.target.value)}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <button type="submit" className="dineos-btn dineos-btn-primary">
            <Truck className="w-3.5 h-3.5" /> Issue Purchase Order
          </button>
        </form>
      </div>

      {/* PO List */}
      <div className="dineos-panel space-y-3">
        <div className="panel-kicker">PURCHASE ORDERS ({purchaseOrders.length})</div>
        <div className="space-y-2.5">
          {purchaseOrders.map((po) => {
            const sup = suppliers.find((s) => s.id === po.supplier_id);
            return (
              <div
                key={po.id}
                className="p-3.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[#24342a]">
                    {po.po_number} • {sup?.name || "Vendor"}
                  </div>
                  <div className="text-[11px] text-[#6f7b72]">
                    {po.items.map((it) => `${it.quantity}× ${it.ingredient_name}`).join(", ")} •{" "}
                    {formatINR(po.total_amount)}
                  </div>
                </div>
                {po.status === "received" ? (
                  <span className="status-pill status-completed">
                    <CheckCircle2 className="w-3.5 h-3.5" /> RECEIVED IN STOCK
                  </span>
                ) : (
                  <button
                    onClick={() => receivePurchaseOrder(po.id)}
                    className="dineos-btn dineos-btn-primary"
                  >
                    Mark Received & Restock
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

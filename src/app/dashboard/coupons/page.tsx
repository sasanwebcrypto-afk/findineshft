"use client";

import React, { useState } from "react";
import { TicketPercent, Plus } from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";

export default function CouponsPage() {
  const { coupons, addCoupon, toggleCoupon } = useDineos();
  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "flat">("percent");
  const [value, setValue] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [maxDisc, setMaxDisc] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    addCoupon({
      code: code.trim().toUpperCase(),
      discount_type: type,
      discount_value: Number(value) || 10,
      min_order_amount: Number(minOrder) || 0,
      max_discount: Number(maxDisc) || 200,
      is_active: true,
    });
    setCode("");
    setValue("");
    setMinOrder("");
    setMaxDisc("");
  };

  const sampleSubtotal = 500;
  const simDiscount =
    type === "percent"
      ? Math.min((sampleSubtotal * (Number(value) || 0)) / 100, Number(maxDisc) || 999)
      : Number(value) || 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">Coupons & Promotions</h1>
        <p className="text-xs text-[#6f7b72]">
          Create promo codes with live checkout preview for POS and QR ordering.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleCreate} className="dineos-panel space-y-3">
          <div className="panel-kicker">CREATE CAMPAIGN PROMO</div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Coupon Code *"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] uppercase"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "percent" | "flat")}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            >
              <option value="percent">Percentage (%)</option>
              <option value="flat">Flat Amount (₹)</option>
            </select>
            <input
              type="number"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Discount Value"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
            <input
              type="number"
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              placeholder="Min Order (INR)"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <input
            type="number"
            value={maxDisc}
            onChange={(e) => setMaxDisc(e.target.value)}
            placeholder="Max Discount Cap (INR)"
            className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-[#1b5b40]"
          >
            <Plus className="w-3.5 h-3.5" /> Create Campaign Code
          </button>
        </form>

        <div className="dineos-panel border-[#dce9df] space-y-3">
          <div className="panel-kicker text-[#2c7957]">LIVE CHECKOUT SIMULATOR</div>
          <div className="rounded-xl bg-[#f8f9f5] border border-[#e9ede7] p-4 space-y-2 text-xs">
            <div className="flex justify-between text-[#6f7b72]">
              <span>Sample Cart Subtotal</span>
              <span>{formatINR(sampleSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[#2c7957] font-semibold">
              <span>Promo ({code.toUpperCase() || "PREVIEW"})</span>
              <span>-{formatINR(simDiscount)}</span>
            </div>
            <div className="flex justify-between text-[#24342a] font-bold pt-2 border-t border-[#e9ede7]">
              <span>Customer Pays</span>
              <span className="text-[#1f694c]">
                {formatINR(Math.max(0, sampleSubtotal - simDiscount))}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {coupons.map((c) => (
          <div
            key={c.id}
            className="dineos-panel flex items-center justify-between"
          >
            <div>
              <div className="flex items-center gap-2">
                <TicketPercent className="w-4 h-4 text-[#246c4f]" />
                <span className="text-sm font-bold text-[#24342a]">{c.code}</span>
              </div>
              <div className="text-xs text-[#6f7b72] mt-1">
                {c.discount_type === "percent"
                  ? `${c.discount_value}% OFF`
                  : `${formatINR(c.discount_value)} OFF`}{" "}
                • Min {formatINR(c.min_order_amount)} • Used {c.used_count}×
              </div>
            </div>
            <button
              onClick={() => toggleCoupon(c.id)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                c.is_active
                  ? "bg-[#edf6ef] text-[#2c7957]"
                  : "bg-[#f0f2ee] text-[#8a948c]"
              }`}
            >
              {c.is_active ? "ACTIVE" : "PAUSED"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

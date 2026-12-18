"use client";

import React, { useState } from "react";
import { Store, Plus, CheckCircle2 } from "lucide-react";
import { useDineos } from "@/lib/store";

export default function OutletsPage() {
  const { outlets, activeOutletId, setActiveOutletId, addOutlet } = useDineos();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addOutlet({
      name: name.trim(),
      city: city.trim() || "Mumbai",
      address: address.trim() || "Main Street",
      phone: "+91 98000 00000",
      cgst_rate: 2.5,
      sgst_rate: 2.5,
      igst_rate: 5.0,
      tax_inclusive: false,
      printer_width: "80mm",
      is_active: true,
    });
    setName("");
    setCity("");
    setAddress("");
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">Multi-Outlet Management</h1>
        <p className="text-xs text-[#6f7b72]">
          Switch active branch or launch a new restaurant outlet under your organization.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-4 gap-2.5"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Outlet Name *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Address"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <button type="submit" className="dineos-btn dineos-btn-primary justify-center">
          <Plus className="w-3.5 h-3.5" /> Add Outlet
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {outlets.map((o) => {
          const isActive = o.id === activeOutletId;
          return (
            <div
              key={o.id}
              className={`dineos-panel transition ${
                isActive ? "border-[#246c4f] bg-[#f4f8f2]" : ""
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="outlet-avatar">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#24342a]">{o.name}</div>
                    <div className="text-xs text-[#6f7b72]">
                      {o.address}, {o.city}
                    </div>
                  </div>
                </div>
                {isActive ? (
                  <span className="status-pill status-completed">
                    <CheckCircle2 className="w-3 h-3" /> ACTIVE
                  </span>
                ) : (
                  <button
                    onClick={() => setActiveOutletId(o.id)}
                    className="dineos-btn dineos-btn-primary"
                  >
                    Switch
                  </button>
                )}
              </div>
              <div className="mt-3 text-[11px] text-[#6f7b72]">
                GST: {o.cgst_rate}% CGST + {o.sgst_rate}% SGST • Printer: {o.printer_width}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

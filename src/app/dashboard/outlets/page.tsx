"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Store,
  Plus,
  CheckCircle2,
  MapPin,
  Phone,
  Receipt,
  ArrowUpRight,
} from "lucide-react";
import { useDineos } from "@/lib/store";

export default function BranchesPage() {
  const router = useRouter();
  const {
    org,
    outlets,
    activeOutletId,
    orders,
    tables,
    menuItems,
    setActiveOutletId,
    addOutlet,
    updateOutlet,
  } = useDineos();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [cgst, setCgst] = useState("2.5");
  const [sgst, setSgst] = useState("2.5");
  const [printer, setPrinter] = useState<"80mm" | "58mm">("80mm");
  const [createdOutletId, setCreatedOutletId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const primaryId = outlets[0]?.id;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedCgst = cgst.trim() === "" ? 2.5 : Number(cgst);
    const parsedSgst = sgst.trim() === "" ? 2.5 : Number(sgst);
    const cgstNum = Number.isFinite(parsedCgst) && parsedCgst >= 0 ? parsedCgst : 2.5;
    const sgstNum = Number.isFinite(parsedSgst) && parsedSgst >= 0 ? parsedSgst : 2.5;
    const created = addOutlet({
      name: name.trim(),
      city: city.trim() || "Mumbai",
      address: address.trim() || "Main Street",
      phone: phone.trim() || org.phone || "",
      gstin: gstin.trim() || org.gstin || "",
      cgst_rate: cgstNum,
      sgst_rate: sgstNum,
      igst_rate: cgstNum + sgstNum,
      tax_inclusive: false,
      printer_width: printer,
      is_active: true,
    });
    setActiveOutletId(created.id);
    setCreatedOutletId(created.id);
    setNotice(
      `Branch "${created.name}" created with its own clean isolated workspace (0 orders, 0 tables).`
    );
    setName("");
    setCity("");
    setAddress("");
    setPhone("");
    setGstin("");
  };

  const openBranchDashboard = (outletId: string) => {
    setActiveOutletId(outletId);
    router.push("/dashboard");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">
            Branches &amp; Outlets
          </h1>
          <p className="text-xs text-[#6f7b72]">
            Add new restaurant branches under <strong>{org.name}</strong>. Every new branch opens a completely clean, isolated dashboard with zero cross-branch data bleed.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#eaf3ec] text-[#176B50] text-xs font-bold">
          {outlets.length} {outlets.length === 1 ? "Branch" : "Branches"}
        </span>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#eaf3ec] border border-[#dce9df] text-xs font-semibold text-[#176B50] flex flex-wrap items-center justify-between gap-2">
          <span>{notice}</span>
          {createdOutletId && (
            <button
              type="button"
              onClick={() => openBranchDashboard(createdOutletId)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#176B50] text-white text-xs font-bold hover:bg-[#115E43]"
            >
              Open Clean Branch Dashboard <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleAdd} className="dineos-panel space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[#176B50]">
          Add New Branch
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Branch Name (e.g. Koramangala Branch) *"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (e.g. Bengaluru) *"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Full Branch Address *"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Branch Phone Number"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            value={gstin}
            onChange={(e) => setGstin(e.target.value)}
            placeholder="Branch GSTIN (optional)"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              step="0.5"
              value={cgst}
              onChange={(e) => setCgst(e.target.value)}
              placeholder="CGST %"
              title="CGST %"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-2 text-xs text-[#202a24]"
            />
            <input
              type="number"
              step="0.5"
              value={sgst}
              onChange={(e) => setSgst(e.target.value)}
              placeholder="SGST %"
              title="SGST %"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2.5 py-2 text-xs text-[#202a24]"
            />
            <select
              value={printer}
              onChange={(e) => setPrinter(e.target.value as "80mm" | "58mm")}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-2 py-2 text-xs text-[#202a24]"
            >
              <option value="80mm">80mm</option>
              <option value="58mm">58mm</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="dineos-btn dineos-btn-primary">
            <Plus className="w-3.5 h-3.5" /> Create Clean Branch
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {outlets.map((o) => {
          const isActive = o.id === activeOutletId;
          const isPrimary = o.id === primaryId;
          const oOrders = orders.filter((x) =>
            x.outlet_id ? x.outlet_id === o.id : isPrimary
          ).length;
          const oTables = tables.filter((x) =>
            x.outlet_id ? x.outlet_id === o.id : isPrimary
          ).length;
          const oDishes = menuItems.filter((x) =>
            x.outlet_id ? x.outlet_id === o.id : isPrimary
          ).length;
          return (
            <div
              key={o.id}
              className={`dineos-panel transition space-y-3 ${
                isActive ? "border-[#246c4f] bg-[#f4f8f2]" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="outlet-avatar">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#24342a]">
                      {o.name}
                    </div>
                    <div className="text-xs text-[#6f7b72] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>
                        {o.address || "Address not set"}
                        {o.city ? `, ${o.city}` : ""}
                      </span>
                    </div>
                  </div>
                </div>
                {isActive && (
                  <span className="status-pill status-completed shrink-0">
                    <CheckCircle2 className="w-3 h-3" /> ACTIVE
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#24342a]">
                <span className="px-2 py-0.5 rounded bg-white border border-[#e3e7df]">
                  {oOrders} Orders
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-[#e3e7df]">
                  {oTables} Tables
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-[#e3e7df]">
                  {oDishes} Dishes
                </span>
              </div>

              <div className="pt-3 border-t border-[#edf0eb] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6f7b72]">
                <span className="inline-flex items-center gap-1">
                  <Receipt className="w-3 h-3" /> GST: {o.cgst_rate}% +{" "}
                  {o.sgst_rate}% • {o.printer_width}
                </span>
                {o.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {o.phone}
                  </span>
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => updateOutlet(o.id, { is_active: !o.is_active })}
                    className="text-[11px] font-semibold text-[#176B50] underline"
                  >
                    {o.is_active ? "Open" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openBranchDashboard(o.id)}
                    className="dineos-btn dineos-btn-primary text-[11px] py-1.5 px-3"
                  >
                    Open Dashboard <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

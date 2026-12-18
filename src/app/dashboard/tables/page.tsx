"use client";

import React, { useState, useEffect } from "react";
import { Plus, Printer, Users } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useDineos } from "@/lib/store";
import type { TableStatus } from "@/types/dineos";

export default function TablesPage() {
  const { tables, addTable, updateTableStatus } = useDineos();
  const [tableNum, setTableNum] = useState("");
  const [floorName, setFloorName] = useState("Main Floor");
  const [capacity, setCapacity] = useState("4");
  const [origin, setOrigin] = useState("https://dineos.app");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNum.trim()) return;
    addTable(tableNum.trim(), floorName.trim() || "Main Floor", Number(capacity) || 4);
    setTableNum("");
  };

  return (
    <div className="space-y-5">
      {/* Header & Add Table */}
      <div className="dineos-panel flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-[#24342a]">Visual Floor Planner & Table QR</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#eaf3ec] border border-[#dce9df] text-[#1f694c] text-[11px] font-bold">
              {tables.length} TABLES
            </span>
          </div>
          <p className="text-xs text-[#6f7b72] mt-1">
            Manage table status and open live customer QR ordering links per table.
          </p>
        </div>

        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
          <input
            value={tableNum}
            onChange={(e) => setTableNum(e.target.value)}
            placeholder="Table # (e.g. T7)"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-32"
          />
          <input
            value={floorName}
            onChange={(e) => setFloorName(e.target.value)}
            placeholder="Floor"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-28"
          />
          <input
            type="number"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="Seats"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-20"
          />
          <button
            type="submit"
            className="dineos-btn dineos-btn-primary"
          >
            <Plus className="w-3.5 h-3.5" /> Add Table
          </button>
        </form>
      </div>

      {/* Table Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tables.map((t) => (
          <div
            key={t.id}
            className="dineos-panel flex flex-col justify-between space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-base font-bold text-[#24342a]">Table {t.table_number}</div>
                <div className="text-xs text-[#6f7b72] flex items-center gap-2 mt-0.5">
                  <span>{t.floor_name}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3" /> {t.capacity} seats
                  </span>
                </div>
              </div>
              <select
                value={t.status}
                onChange={(e) => updateTableStatus(t.id, e.target.value as TableStatus)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase border ${
                  t.status === "available"
                    ? "bg-[#edf6ef] border-[#dce9df] text-[#2c7957]"
                    : t.status === "occupied"
                    ? "bg-[#fff4e9] border-[#f3dfc9] text-[#b77a42]"
                    : t.status === "reserved"
                    ? "bg-[#edf3fb] border-[#d6e4f4] text-[#436892]"
                    : "bg-[#f5f6f2] border-[#e9ede7] text-[#6f7b72]"
                }`}
              >
                <option value="available">Available</option>
                <option value="occupied">Occupied</option>
                <option value="reserved">Reserved</option>
                <option value="cleaning">Cleaning</option>
              </select>
            </div>

            <div className="flex items-center gap-4 p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7]">
              <div className="bg-white p-2 rounded-lg border border-[#e9ede7] shrink-0">
                <QRCodeSVG value={`${origin}/qr/${t.qr_token}`} size={72} />
              </div>
              <div className="min-w-0 space-y-2">
                <div className="text-[11px] text-[#6f7b72] truncate">/qr/{t.qr_token}</div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#e5eae3] text-[#59665c] text-[11px] font-semibold"
                  >
                    <Printer className="w-3 h-3" /> Print
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

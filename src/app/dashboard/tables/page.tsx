"use client";

import React, { useState, useEffect } from "react";
import { Check, Download, Plus, Printer, Users } from "lucide-react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { useDineos } from "@/lib/store";
import type { DiningTable, TableStatus } from "@/types/dineos";

export default function TablesPage() {
  const { org, tables, addTable, updateTableStatus } = useDineos();
  const [tableNum, setTableNum] = useState("");
  const [floorName, setFloorName] = useState("Main Floor");
  const [capacity, setCapacity] = useState("4");
  const [origin, setOrigin] = useState("https://findine-two.vercel.app");
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNum.trim()) return;
    addTable(tableNum.trim(), floorName.trim() || "Main Floor", Number(capacity) || 4);
    setTableNum("");
  };

  const handleDownloadQr = (table: DiningTable) => {
    const sourceCanvas = document.getElementById(
      `table-qr-canvas-${table.id}`
    ) as HTMLCanvasElement | null;
    if (!sourceCanvas) return;

    const slugPart = (org?.name || "findine")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const tablePart = table.table_number
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const filename = `${slugPart || "findine"}-table-${tablePart || table.id}-qr.png`;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = 760;
    exportCanvas.height = 940;
    const ctx = exportCanvas.getContext("2d");

    let dataUrl = "";
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

      ctx.strokeStyle = "#e3e7df";
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, exportCanvas.width - 48, exportCanvas.height - 48);

      ctx.textAlign = "center";
      ctx.fillStyle = "#24342a";
      ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
      ctx.fillText((org?.name || "Findine").slice(0, 28), exportCanvas.width / 2, 98);

      ctx.fillStyle = "#176B50";
      ctx.font = "bold 46px system-ui, -apple-system, sans-serif";
      ctx.fillText(`Table ${table.table_number}`, exportCanvas.width / 2, 162);

      ctx.fillStyle = "#6f7b72";
      ctx.font = "500 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${table.floor_name} • ${table.capacity} seats`,
        exportCanvas.width / 2,
        202
      );

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sourceCanvas, 120, 240, 520, 520);

      ctx.fillStyle = "#24342a";
      ctx.font = "600 26px system-ui, -apple-system, sans-serif";
      ctx.fillText("Scan to View Menu & Order", exportCanvas.width / 2, 816);

      ctx.fillStyle = "#6f7b72";
      ctx.font = "500 18px system-ui, -apple-system, sans-serif";
      ctx.fillText("Powered by Findine", exportCanvas.width / 2, 862);

      dataUrl = exportCanvas.toDataURL("image/png");
    } else {
      dataUrl = sourceCanvas.toDataURL("image/png");
    }

    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadedId(table.id);
    setTimeout(() => {
      setDownloadedId((prev) => (prev === table.id ? null : prev));
    }, 2000);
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
            Manage table status, download printable QR standees, and open live customer QR ordering links per table.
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
        {tables.map((t) => {
          const qrUrl = `${origin}/qr/${t.qr_token}`;
          const isSaved = downloadedId === t.id;
          return (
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
                  <QRCodeSVG value={qrUrl} size={72} />
                  <div className="hidden" aria-hidden="true">
                    <QRCodeCanvas
                      id={`table-qr-canvas-${t.id}`}
                      value={qrUrl}
                      size={520}
                      level="H"
                      includeMargin
                    />
                  </div>
                </div>
                <div className="min-w-0 space-y-2">
                  <div className="text-[11px] text-[#6f7b72] truncate">/qr/{t.qr_token}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadQr(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#002D23] text-white text-[11px] font-semibold hover:bg-[#001F19] transition cursor-pointer"
                    >
                      {isSaved ? (
                        <>
                          <Check className="w-3 h-3" /> Saved PNG
                        </>
                      ) : (
                        <>
                          <Download className="w-3 h-3" /> Download QR
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#e5eae3] text-[#59665c] text-[11px] font-semibold hover:bg-[#f8f9f5] transition cursor-pointer"
                    >
                      <Printer className="w-3 h-3" /> Print
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

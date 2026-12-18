"use client";

import React, { useState } from "react";
import { Save, RotateCcw, CheckCircle2 } from "lucide-react";
import { useDineos } from "@/lib/store";

export default function SettingsPage() {
  const { org, activeOutlet, updateOrg, updateOutlet, resetDemoData } = useDineos();
  const [name, setName] = useState(org.name);
  const [gstin, setGstin] = useState(org.gstin || "");
  const [upiId, setUpiId] = useState(activeOutlet.upi_id || "");
  const [cgst, setCgst] = useState(String(activeOutlet.cgst_rate));
  const [sgst, setSgst] = useState(String(activeOutlet.sgst_rate));
  const [taxInclusive, setTaxInclusive] = useState(activeOutlet.tax_inclusive);
  const [printerWidth, setPrinterWidth] = useState<"58mm" | "80mm">(activeOutlet.printer_width);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrg({ name, gstin });
    updateOutlet(activeOutlet.id, {
      upi_id: upiId,
      cgst_rate: Number(cgst) || 2.5,
      sgst_rate: Number(sgst) || 2.5,
      tax_inclusive: taxInclusive,
      printer_width: printerWidth,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">Restaurant Settings</h1>
        <p className="text-xs text-[#6f7b72]">
          Business profile, GST rates, merchant UPI VPA, and thermal printer configuration.
        </p>
      </div>

      <form onSubmit={handleSave} className="dineos-panel space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Restaurant Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              GSTIN
            </label>
            <input
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Merchant UPI VPA ({activeOutlet.name})
            </label>
            <input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Thermal Printer Width
            </label>
            <select
              value={printerWidth}
              onChange={(e) => setPrinterWidth(e.target.value as "58mm" | "80mm")}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            >
              <option value="80mm">80mm Thermal Roll</option>
              <option value="58mm">58mm Compact Roll</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              CGST Rate (%)
            </label>
            <input
              type="number"
              step="0.1"
              value={cgst}
              onChange={(e) => setCgst(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              SGST Rate (%)
            </label>
            <input
              type="number"
              step="0.1"
              value={sgst}
              onChange={(e) => setSgst(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#59665c] cursor-pointer">
          <input
            type="checkbox"
            checked={taxInclusive}
            onChange={(e) => setTaxInclusive(e.target.checked)}
            className="rounded accent-[#246c4f]"
          />
          Menu prices are tax-inclusive (GST included in item price)
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#edf0eb]">
          <button
            type="button"
            onClick={resetDemoData}
            className="dineos-btn dineos-btn-secondary"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Demo State
          </button>

          <button type="submit" className="dineos-btn dineos-btn-primary">
            <Save className="w-3.5 h-3.5" /> Save Settings
          </button>
        </div>

        {saved && (
          <div className="text-xs text-[#2c7957] font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Settings saved successfully.
          </div>
        )}
      </form>
    </div>
  );
}

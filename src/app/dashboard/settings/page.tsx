"use client";

import React, { useState } from "react";
import { Save, RotateCcw, CheckCircle2 } from "lucide-react";
import { useDineos } from "@/lib/store";
import type { DiningTable, Organization, Outlet } from "@/types/dineos";

function SettingsForm({
  org,
  activeOutlet,
  tables,
  updateOrg,
  updateOutlet,
  resetDemoData,
}: {
  org: Organization;
  activeOutlet: Outlet;
  tables: DiningTable[];
  updateOrg: (patch: Partial<Organization>) => void;
  updateOutlet: (id: string, patch: Partial<Outlet>) => void;
  resetDemoData: () => void;
}) {
  const [name, setName] = useState(org.name);
  const [phone, setPhone] = useState(org.phone || "");
  const [email, setEmail] = useState(org.email || "");
  const [businessCategory, setBusinessCategory] = useState(
    org.business_category || "Cafe & Bistro"
  );
  const [gstin, setGstin] = useState(org.gstin || "");
  const [fssai, setFssai] = useState(org.fssai_license || "");
  const [googlePlaceId, setGooglePlaceId] = useState(org.google_place_id || "");
  const [googleMapsUrl, setGoogleMapsUrl] = useState(org.google_maps_url || "");

  const [branchName, setBranchName] = useState(activeOutlet.name);
  const [branchAddress, setBranchAddress] = useState(activeOutlet.address);
  const [branchCity, setBranchCity] = useState(activeOutlet.city);
  const [branchPhone, setBranchPhone] = useState(activeOutlet.phone);
  const [upiId, setUpiId] = useState(activeOutlet.upi_id || "");
  const [cgst, setCgst] = useState(String(activeOutlet.cgst_rate));
  const [sgst, setSgst] = useState(String(activeOutlet.sgst_rate));
  const [taxInclusive, setTaxInclusive] = useState(activeOutlet.tax_inclusive);
  const [printerWidth, setPrinterWidth] = useState<"58mm" | "80mm">(
    activeOutlet.printer_width
  );
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || org.name;
    const cleanPlaceId = googlePlaceId.trim();
    const cleanMapsUrl = googleMapsUrl.trim();
    const cleanReviewUrl = cleanPlaceId
      ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
          cleanPlaceId
        )}`
      : cleanMapsUrl || undefined;

    updateOrg({
      name: cleanName,
      phone: phone.trim() || null,
      email: email.trim() || org.email,
      business_category: businessCategory.trim() || "Cafe & Bistro",
      gstin: gstin.trim() || null,
      fssai_license: fssai.trim() || null,
      google_place_id: cleanPlaceId || null,
      google_maps_url: cleanMapsUrl || null,
      google_review_url: cleanReviewUrl || null,
    });

    const cgstNum = Number(cgst);
    const sgstNum = Number(sgst);
    updateOutlet(activeOutlet.id, {
      name: branchName.trim() || activeOutlet.name,
      address: branchAddress.trim() || activeOutlet.address,
      city: branchCity.trim() || activeOutlet.city,
      phone: branchPhone.trim() || phone.trim(),
      gstin: gstin.trim() || null,
      upi_id: upiId.trim() || null,
      cgst_rate: Number.isFinite(cgstNum) ? cgstNum : 2.5,
      sgst_rate: Number.isFinite(sgstNum) ? sgstNum : 2.5,
      igst_rate:
        (Number.isFinite(cgstNum) ? cgstNum : 2.5) +
        (Number.isFinite(sgstNum) ? sgstNum : 2.5),
      tax_inclusive: taxInclusive,
      printer_width: printerWidth,
    });

    if (upiId.trim() && org.id) {
      fetch("/api/payments/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: org.id,
          tenant_code: org.tenant_code,
          qr_tokens: tables.map((t) => t.qr_token),
          upi_vpa: upiId.trim(),
          merchant_name: cleanName,
          enabled: true,
        }),
      }).catch(() => {});
    }

    if (org.email && org.tenant_code !== "FN-000000") {
      fetch("/api/admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: org.id,
          tenant_code: org.tenant_code,
          restaurant_name: cleanName,
          email: email.trim() || org.email,
          phone: phone.trim(),
          city: branchCity.trim() || activeOutlet.city,
        }),
      }).catch(() => {});
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 3500);
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">Restaurant Settings</h1>
        <p className="text-xs text-[#6f7b72]">
          Changes saved here sync live across Dashboard Header, Order Counter, Receipts, Mobile App, Google Reviews, and Customer QR Menu.
        </p>
      </div>

      <form onSubmit={handleSave} className="dineos-panel space-y-4">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
          Brand &amp; Legal Profile
        </div>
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
              Business Category
            </label>
            <input
              value={businessCategory}
              onChange={(e) => setBusinessCategory(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Contact Phone
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Contact Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
              FSSAI License Number
            </label>
            <input
              value={fssai}
              onChange={(e) => setFssai(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#edf0eb] text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
          Active Branch ({activeOutlet.name}) • Tax &amp; Billing
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Branch Name
            </label>
            <input
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Branch City
            </label>
            <input
              value={branchCity}
              onChange={(e) => setBranchCity(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Branch Address
            </label>
            <input
              value={branchAddress}
              onChange={(e) => setBranchAddress(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Branch Phone
            </label>
            <input
              value={branchPhone}
              onChange={(e) => setBranchPhone(e.target.value)}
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
              placeholder="merchant@okicici"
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
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Google Place ID (Reviews)
            </label>
            <input
              value={googlePlaceId}
              onChange={(e) => setGooglePlaceId(e.target.value)}
              placeholder="ChIJ..."
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1">
              Google Maps Profile URL
            </label>
            <input
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
              placeholder="https://maps.google.com/?cid=..."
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
            <Save className="w-3.5 h-3.5" /> Save Settings Live
          </button>
        </div>

        {saved && (
          <div className="text-xs text-[#2c7957] font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Settings saved &amp; synced live everywhere!
          </div>
        )}
      </form>
    </div>
  );
}

export default function SettingsPage() {
  const {
    org,
    activeOutlet,
    tables,
    updateOrg,
    updateOutlet,
    resetDemoData,
  } = useDineos();

  const syncKey = `${org.id}|${org.name}|${org.phone || ""}|${activeOutlet.id}|${activeOutlet.name}|${activeOutlet.upi_id || ""}|${activeOutlet.cgst_rate}`;

  return (
    <SettingsForm
      key={syncKey}
      org={org}
      activeOutlet={activeOutlet}
      tables={tables}
      updateOrg={updateOrg}
      updateOutlet={updateOutlet}
      resetDemoData={resetDemoData}
    />
  );
}

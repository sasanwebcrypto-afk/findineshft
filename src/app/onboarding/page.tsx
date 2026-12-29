"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ArrowRight, ArrowLeft, SkipForward, Sparkles, Lock } from "lucide-react";
import { useDineos } from "@/lib/store";

const STEPS = [
  "Owner Details",
  "Restaurant Details",
  "Outlet Configuration",
  "Business Category",
  "GST Configuration",
  "Menu Categories",
  "Menu Products",
  "Ingredient Setup",
  "Staff Setup",
  "Kitchen Stations",
  "Tables & Floors",
  "QR Generation",
];

export default function OnboardingPage() {
  const router = useRouter();
  const {
    org,
    activeOutlet,
    categories,
    updateOrg,
    updateOutlet,
    addCategory,
    addMenuItem,
    addIngredient,
    addStaff,
    addTable,
  } = useDineos();

  const [step, setStep] = useState<number>(Math.min(org.onboarding_step || 1, 12));
  const [ownerName, setOwnerName] = useState("");
  const [restName, setRestName] = useState(org.name);
  const [outletName, setOutletName] = useState(activeOutlet.name);
  const [outletCity, setOutletCity] = useState(activeOutlet.city);
  const [category, setCategory] = useState(org.business_category);
  const [gstin, setGstin] = useState(org.gstin || "");
  const [cgst, setCgst] = useState(String(activeOutlet.cgst_rate));
  const [sgst, setSgst] = useState(String(activeOutlet.sgst_rate));
  const [waiterBlocked, setWaiterBlocked] = useState(false);

  useEffect(() => {
    fetch("/api/auth/login", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated && d?.session?.role === "waiter") {
          setWaiterBlocked(true);
        }
      })
      .catch(() => {});
  }, []);
  const [menuCatName, setMenuCatName] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("240");
  const [ingName, setIngName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [stationName, setStationName] = useState("Main Kitchen");
  const [tableNum, setTableNum] = useState("");

  const saveAndNext = (skip = false) => {
    if (!skip) {
      if (step === 2) updateOrg({ name: restName });
      if (step === 3) updateOutlet(activeOutlet.id, { name: outletName, city: outletCity });
      if (step === 4) updateOrg({ business_category: category });
      if (step === 5) {
        updateOrg({ gstin });
        updateOutlet(activeOutlet.id, {
          gstin,
          cgst_rate: Number(cgst) || 2.5,
          sgst_rate: Number(sgst) || 2.5,
        });
      }
      if (step === 6 && menuCatName.trim()) {
        addCategory(menuCatName.trim());
        setMenuCatName("");
      }
      if (step === 7 && prodName.trim()) {
        addMenuItem({
          category_id:
            categories[categories.length - 1]?.id || categories[0]?.id || "cat-1",
          name: prodName.trim(),
          price: Number(prodPrice) || 200,
          cost_price: 60,
          veg_type: "veg",
          hsn_code: "996331",
          tax_rate: 5,
          kitchen_station: stationName,
          prep_time_mins: 10,
          is_available: true,
        });
        setProdName("");
      }
      if (step === 8 && ingName.trim()) {
        addIngredient({
          name: ingName.trim(),
          unit: "g",
          current_stock: 1000,
          min_stock_alert: 200,
          cost_per_unit: 0.5,
        });
        setIngName("");
      }
      if (step === 9 && staffEmail.trim()) {
        addStaff({
          name: staffEmail.split("@")[0],
          email: staffEmail.trim(),
          role: "waiter",
          permissions: { pos: true, orders: true },
          is_active: true,
        });
        setStaffEmail("");
      }
      if (step === 11 && tableNum.trim()) {
        addTable(tableNum.trim(), "Main Floor", 4);
        setTableNum("");
      }
    }

    if (step >= 12) {
      updateOrg({ onboarding_step: 12, onboarding_completed: true });
      router.push("/dashboard");
      return;
    }
    const next = step + 1;
    setStep(next);
    updateOrg({ onboarding_step: next });
  };

  if (waiterBlocked) {
    return (
      <div className="min-h-screen bg-[#f5f6f2] text-[#202a24] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white border border-[#e9ede7] p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#fff4e9] text-[#b77a42] flex items-center justify-center mx-auto">
            <Lock size={22} />
          </div>
          <h1 className="text-xl font-bold text-[#24342a]">Access Controlled</h1>
          <p className="text-xs text-[#6f7b72] leading-relaxed">
            Waiter accounts can only open the <strong>Order Counter</strong> page. Onboarding and setup pages are restricted.
          </p>
          <Link
            href="/dashboard/pos"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] transition"
          >
            Open Order Counter →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f6f2] text-[#202a24] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#e9ede7] p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eaf3ec] border border-[#dce9df] text-[#1f694c] text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> Step {step} of 12
            </span>
            <h1 className="text-xl font-bold text-[#24342a] mt-2">{STEPS[step - 1]}</h1>
          </div>
          <button
            onClick={() => router.push("/dashboard")}
            className="text-xs font-semibold text-[#6f7b72] hover:text-[#202a24]"
          >
            Save & Exit
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-[#edf0eb] mb-6 overflow-hidden">
          <div
            className="h-full bg-[#246c4f] transition-all"
            style={{ width: `${(step / 12) * 100}%` }}
          />
        </div>

        {/* Step Body */}
        <div className="space-y-4 min-h-[160px]">
          {step === 1 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Owner Full Name
              </label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              />
            </div>
          )}
          {step === 2 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Restaurant / Brand Name
              </label>
              <input
                value={restName}
                onChange={(e) => setRestName(e.target.value)}
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              />
            </div>
          )}
          {step === 3 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                  Primary Outlet Name
                </label>
                <input
                  value={outletName}
                  onChange={(e) => setOutletName(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                  City
                </label>
                <input
                  value={outletCity}
                  onChange={(e) => setOutletCity(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
                />
              </div>
            </div>
          )}
          {step === 4 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Business Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              >
                <option>Cafe & Bistro</option>
                <option>Fine Dining</option>
                <option>Quick Service (QSR)</option>
                <option>Cloud Kitchen</option>
                <option>Bakery & Patisserie</option>
              </select>
            </div>
          )}
          {step === 5 && (
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                  GSTIN
                </label>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="27AABCR1234F1Z5"
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-sm text-[#202a24]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                  CGST (%)
                </label>
                <input
                  value={cgst}
                  onChange={(e) => setCgst(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-sm text-[#202a24]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                  SGST (%)
                </label>
                <input
                  value={sgst}
                  onChange={(e) => setSgst(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-sm text-[#202a24]"
                />
              </div>
            </div>
          )}
          {step === 6 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Add a Menu Category (Optional)
              </label>
              <input
                value={menuCatName}
                onChange={(e) => setMenuCatName(e.target.value)}
                placeholder="e.g. Signature Mocktails"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              />
            </div>
          )}
          {step === 7 && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                  Add a Menu Product (Optional)
                </label>
                <input
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="e.g. Iced Matcha Latte"
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-sm text-[#202a24]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                  Price (INR)
                </label>
                <input
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-sm text-[#202a24]"
                />
              </div>
            </div>
          )}
          {step === 8 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Add Raw Ingredient (Optional)
              </label>
              <input
                value={ingName}
                onChange={(e) => setIngName(e.target.value)}
                placeholder="e.g. Uji Matcha Powder"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              />
            </div>
          )}
          {step === 9 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Invite Staff Member Email (Optional)
              </label>
              <input
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="cashier@restaurant.in"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              />
            </div>
          )}
          {step === 10 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Default Kitchen Station
              </label>
              <input
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              />
            </div>
          )}
          {step === 11 && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#8a948c] mb-1.5">
                Add Table Number (Optional)
              </label>
              <input
                value={tableNum}
                onChange={(e) => setTableNum(e.target.value)}
                placeholder="e.g. T7"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3.5 py-2.5 text-sm text-[#202a24]"
              />
            </div>
          )}
          {step === 12 && (
            <div className="p-4 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-sm text-[#1f694c] font-medium">
              Your restaurant workspace, GST rules, POS terminal, KDS, and Table QR codes are ready.
              Remember: ₹0/month subscription — only ₹1 per eligible completed order!
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between pt-6 border-t border-[#edf0eb] mt-6">
          <button
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#e5eae3] text-xs font-semibold text-[#59665c] disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Previous
          </button>

          <div className="flex items-center gap-2">
            {step >= 6 && step <= 11 && (
              <button
                onClick={() => saveAndNext(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#6f7b72] hover:text-[#202a24]"
              >
                <SkipForward className="w-3.5 h-3.5" /> Skip
              </button>
            )}
            <button
              onClick={() => saveAndNext(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] transition"
            >
              {step === 12 ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Launch Dashboard
                </>
              ) : (
                <>
                  Save & Continue <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

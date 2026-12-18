"use client";

import React from "react";
import Link from "next/link";
import { Smartphone, Check, ArrowRight, ShieldCheck } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

export default function DownloadPage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center space-y-4">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EBF5EF] text-[#176B50] text-xs font-bold uppercase tracking-wider">
            Mobile POS &amp; Store Manager
          </span>
          <h1
            className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Manage your cafe <span className="text-[#176B50]">from anywhere.</span>
          </h1>
          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto">
            Launch the Findine web app on any Android tablet, iPad, Windows PC, or Mac for instant thermal printing, offline cash sales, and real-time order alerts.
          </p>
        </section>
      </div>

      <section className="py-10 px-4 sm:px-6 max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 rounded-3xl bg-[#EDF1F4]/70 border border-[#DDE5ED] p-7 space-y-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#002D23] text-white flex items-center justify-center">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#1D1D1D]">Findine Android APK</div>
              <div className="text-xs text-[#4D585F]">
                findine-mobile.apk • v1.0.0 (in.findine.mobile) • Signed &amp; Verified
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-2xl bg-white border border-[#DDE5ED] p-3">
              <div className="text-[10px] text-[#4D585F] font-bold">APK SIZE</div>
              <div className="font-bold mt-0.5">16.9 KB</div>
            </div>
            <div className="rounded-2xl bg-white border border-[#DDE5ED] p-3">
              <div className="text-[10px] text-[#4D585F] font-bold">OS SUPPORT</div>
              <div className="font-bold mt-0.5">Android 7.0+</div>
            </div>
            <div className="rounded-2xl bg-white border border-[#DDE5ED] p-3">
              <div className="text-[10px] text-[#4D585F] font-bold">ROLE ACCESS</div>
              <div className="font-bold mt-0.5">Owner &amp; Waiter</div>
            </div>
            <div className="rounded-2xl bg-white border border-[#DDE5ED] p-3">
              <div className="text-[10px] text-[#4D585F] font-bold">LICENSE</div>
              <div className="font-bold text-[#176B50] mt-0.5">Free / ₹0/mo</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href="/findine-mobile.apk"
              download="findine-mobile.apk"
              className="w-full py-3.5 rounded-full bg-[#002D23] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#001F19] transition"
            >
              Download APK (findine-mobile.apk) <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              href="/mobile"
              className="w-full py-3.5 rounded-full bg-white border border-[#DDE5ED] text-[#1D1D1D] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#EDF1F4] transition"
            >
              Open Web Mobile App
            </Link>
          </div>

          <div className="flex flex-wrap gap-4 text-[11px] text-[#4D585F] pt-1">
            <span className="inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-[#176B50]" /> Instant browser install
            </span>
            <span className="inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-[#176B50]" /> No hardware lock-in
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#176B50]" /> Secure workspace code
            </span>
          </div>
        </div>

        {/* Phone Preview */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-72 rounded-[36px] bg-[#111815] p-3.5 shadow-2xl border-4 border-[#1D1D1D]">
            <div className="rounded-[28px] bg-[#F8F6F0] p-4 space-y-4">
              <div className="text-xs font-bold text-[#176B50]">Findine Live POS</div>
              <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4">
                <div className="text-[10px] font-bold text-[#4D585F]">TODAY&apos;S SALES</div>
                <div className="text-2xl font-bold text-[#1D1D1D] mt-0.5">₹18,420</div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-white border border-[#EAE7DE] p-3">
                  <div className="text-[10px] text-[#4D585F]">Active Orders</div>
                  <div className="text-lg font-bold">12</div>
                </div>
                <div className="rounded-xl bg-white border border-[#EAE7DE] p-3">
                  <div className="text-[10px] text-[#4D585F]">Kitchen Queue</div>
                  <div className="text-lg font-bold text-amber-600">3 Tickets</div>
                </div>
              </div>
              <Link
                href="/dashboard/pos"
                className="block w-full text-center py-2.5 rounded-full bg-[#002D23] text-white text-xs font-semibold"
              >
                Open Cashier Register →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 px-4 sm:px-6 max-w-4xl mx-auto w-full space-y-4">
        <div className="text-center space-y-1 mb-6">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">QUICK INSTALL</div>
          <h2
            className="text-2xl sm:text-3xl font-semibold text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            How to Install Findine on Your Device
          </h2>
        </div>
        {[
          { num: "1", title: "Create Your Free Account", desc: "Sign up in 30 seconds to get your unique Findine workspace code." },
          { num: "2", title: "Add to Home Screen (PWA)", desc: "Open Findine in Chrome or Safari and tap 'Add to Home Screen' for a full-screen app experience." },
          { num: "3", title: "Connect Thermal Printer & Start Billing", desc: "Configure your 58mm/80mm printer and GST rate in Settings and start taking orders immediately." },
        ].map((step) => (
          <div key={step.num} className="rounded-2xl bg-[#EDF1F4]/70 border border-[#DDE5ED] p-5 flex items-start gap-4">
            <div className="w-8 h-8 rounded-full bg-[#002D23] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {step.num}
            </div>
            <div>
              <div className="text-sm font-bold text-[#1D1D1D]">{step.title}</div>
              <p className="text-xs text-[#4D585F] mt-0.5">{step.desc}</p>
            </div>
          </div>
        ))}
      </section>

      <PublicFooter />
    </div>
  );
}

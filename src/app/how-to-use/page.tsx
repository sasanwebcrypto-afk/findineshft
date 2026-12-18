"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const STEPS = [
  { num: "01", title: "Create Your Free Account", desc: "Register your restaurant in 30 seconds to receive your unique workspace code." },
  { num: "02", title: "Upload Menu & Link Recipes", desc: "Add dishes with photos, variants, add-ons, and link ingredient quantities in the Recipe Pad." },
  { num: "03", title: "Print Unique Table QR Codes", desc: "Open Table QR to generate table-locked QR standees for your dining room." },
  { num: "04", title: "Add Owner & Waiter SMS Numbers", desc: "Configure role-based numbers in Notifications for <3 servings alerts and Order Ready SMS." },
  { num: "05", title: "Start Billing & Syncing KDS", desc: "Take dine-in & takeaway orders on Order Counter while QR orders flow live to your KDS." },
  { num: "06", title: "Connect Google Profile & Review Greed", desc: "Sync Google reviews and reward new customers with a 2-hour post-visit review offer." },
];

export default function HowToUsePage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center space-y-4">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EBF5EF] text-[#176B50] text-xs font-bold uppercase tracking-wider">
            5-Minute Setup Guide
          </span>
          <h1
            className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            How to Use Findine in Your Restaurant
          </h1>
          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto">
            Follow these 6 simple steps to go from zero to live POS billing, Table QR ordering, and real-time Kitchen Display.
          </p>
        </section>
      </div>

      <section className="py-10 px-4 sm:px-6 max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-5">
        {STEPS.map((s) => (
          <div
            key={s.num}
            className="rounded-3xl bg-[#EDF1F4]/70 border border-[#DDE5ED] p-6 space-y-2.5"
          >
            <div className="w-9 h-9 rounded-xl bg-[#002D23] text-white text-xs font-bold flex items-center justify-center">
              {s.num}
            </div>
            <h2
              className="text-xl font-semibold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              {s.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#4D585F] leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </section>

      <div className="text-center pb-12">
        <Link
          href="/signup"
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#002D23] text-white text-sm font-semibold hover:bg-[#001F19] transition"
        >
          Start Free Setup Now <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <PublicFooter />
    </div>
  );
}

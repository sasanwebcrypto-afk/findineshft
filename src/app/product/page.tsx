"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";
import { PRODUCT_PAGES } from "@/data/productPagesData";

export default function ProductOverviewPage() {
  const modules = Object.values(PRODUCT_PAGES);

  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />

        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center space-y-5">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EBF5EF] text-[#176B50] text-xs font-bold uppercase tracking-wider">
            Complete Findine Product Suite
          </span>
          <h1
            className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Every Restaurant Module. One Connected OS.
          </h1>
          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto leading-relaxed">
            From 2-tap Cafe POS and Table QR Ordering to Kitchen Display (KDS), Digital Menus, Staff Ordering, Loyalty, and AI Google Reviews — all included at ₹0/month + ₹1 per order.
          </p>
        </section>
      </div>

      <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-6">
        {modules.map((mod, i) => (
          <Link
            key={mod.slug}
            href={mod.slug}
            className="rounded-3xl bg-[#EDF1F4]/75 border border-[#DDE5ED] p-7 hover:bg-white hover:shadow-lg transition flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full bg-white text-[#176B50] text-[10px] font-bold uppercase tracking-wider border border-[#DDE5ED]">
                  {mod.pill}
                </span>
                <span className="text-xs font-bold text-[#4D585F]">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <h2
                className="text-2xl font-semibold text-[#1D1D1D] group-hover:text-[#176B50] transition"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {mod.title} {mod.highlight}
              </h2>
              <p className="text-xs sm:text-sm text-[#4D585F] leading-relaxed">
                {mod.subtitle}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176B50]">
              Explore module <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>
        ))}
      </section>

      <PublicFooter />
    </div>
  );
}

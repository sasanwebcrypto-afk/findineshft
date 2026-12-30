"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Printer, QrCode, Bell, Wallet } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const DOC_SECTIONS = [
  {
    icon: BookOpen,
    title: "1. Menu, Photos & Mandatory Recipe Pad",
    desc: "Add categories and dishes with required product photos. Link exact ingredient quantities in the Recipe Pad so inventory deducts automatically on every order.",
    href: "/dashboard/menu",
  },
  {
    icon: QrCode,
    title: "2. Table QR & Discount Registration",
    desc: "Generate unique permanent table-locked QR codes. Guests browse and order directly from their phone with per-device session privacy and instant KOT routing.",
    href: "/dashboard/tables",
  },
  {
    icon: Bell,
    title: "3. Owner & Waiter SMS Notifications",
    desc: "Add phone numbers by role in Dashboard → Notifications. Owners get Daily Reports & <3 servings stock alerts; Waiters receive instant Order Ready SMS.",
    href: "/dashboard/notifications",
  },
  {
    icon: Printer,
    title: "4. GST Configuration & 58mm/80mm Printing",
    desc: "Configure CGST, SGST, IGST, and thermal receipt widths in Dashboard → Settings for instant Order Counter KOT & invoice printing.",
    href: "/dashboard/settings",
  },
  {
    icon: Wallet,
    title: "5. Transparent ₹1/Order & 30-Day Wallet",
    desc: "Zero monthly subscription. Track every confirmed order at ₹1 per order in your header Wallet, with automatic 30-day settlement reminders.",
    href: "/dashboard/billing",
  },
];

export default function DocsPage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center space-y-4">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EBF5EF] text-[#176B50] text-xs font-bold uppercase tracking-wider">
            Findine Documentation
          </span>
          <h1
            className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Setup Guides &amp; Platform Docs
          </h1>
          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto">
            Everything you need to configure Findine POS, Table QR Ordering, KDS, Inventory Recipes, SMS Alerts, and GST Billing.
          </p>
        </section>
      </div>

      <section className="py-10 px-4 sm:px-6 max-w-5xl mx-auto w-full space-y-4">
        {DOC_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          return (
            <Link
              key={sec.title}
              href={sec.href}
              className="rounded-3xl bg-[#EDF1F4]/70 border border-[#DDE5ED] p-6 flex flex-wrap items-center justify-between gap-4 hover:bg-white hover:shadow-md transition group"
            >
              <div className="flex items-start gap-4 max-w-3xl">
                <div className="w-11 h-11 rounded-2xl bg-[#002D23] text-white flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    className="text-lg font-semibold text-[#1D1D1D] group-hover:text-[#176B50] transition"
                    style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                  >
                    {sec.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4D585F] mt-1 leading-relaxed">
                    {sec.desc}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176B50]">
                Open Module <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          );
        })}
      </section>

      <PublicFooter />
    </div>
  );
}

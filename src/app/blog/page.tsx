"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const GUIDES = [
  { tag: "Buyer's Guide • 2026 Edition", title: "Best Cafe Management Software 2026: Comprehensive Evaluation", desc: "Compare cloud POS billing, QR table ordering, KDS, and recipe inventory models.", read: "10 min read", href: "/compare" },
  { tag: "Cost Optimization", title: "Free Cafe Software: How Modern Coffee Shops Run on ₹0/Month", desc: "How to set up cloud POS billing, table QR codes, and recipe inventory with zero monthly retainers.", read: "7 min read", href: "/free-cafe-management-software" },
  { tag: "Hospitality Tech Guide", title: "What is a QR Ordering System: Complete 2026 Guide", desc: "How QR ordering works in restaurants and cafes, operational benefits, and table-locking security.", read: "8 min read", href: "/qr-ordering-system" },
  { tag: "Kitchen Operations", title: "Kitchen Display System vs Paper KOT: Which Is Better?", desc: "A complete comparison between paper kitchen tickets and real-time digital KDS screens.", read: "6 min read", href: "/kitchen-display-system" },
  { tag: "Startup Playbook", title: "How to Start a Cafe in India: Software, GST & Operations Guide", desc: "Step-by-step guide on starting a cafe in India: GST billing, zero-fee POS setup, and UPI payments.", read: "11 min read", href: "/best-free-pos-software-india" },
  { tag: "Menu Engineering", title: "QR Menu vs Traditional Paper Menu: Cost & Conversion Analysis", desc: "Compare digital QR menus with laminated paper menus on reprinting costs and average check sizes.", read: "7 min read", href: "/digital-menu" },
  { tag: "Operations Excellence", title: "How to Manage Restaurant Orders Efficiently During Peak Hours", desc: "Eliminate line bottlenecks, prevent lost tickets, and speed up table turnover.", read: "6 min read", href: "/restaurant-order-management-system" },
  { tag: "Staff Management", title: "How to Manage Restaurant Waitstaff: Speed & Accountability", desc: "Practical strategies for role-based permissions, handheld ordering, and Waiter Order-Ready SMS.", read: "8 min read", href: "/restaurant-staff-management-software" },
  { tag: "Customer Retention", title: "How to Build a High-ROI Cafe Loyalty Program Without Paper Cards", desc: "Design digital customer loyalty profiles and automated discount offers tied to phone numbers.", read: "8 min read", href: "/cafe-loyalty-program-software" },
  { tag: "Local SEO", title: "How to Get More 5-Star Google Reviews Using Review Greed", desc: "Send 2-hour post-visit review reward links and unlock discounts on the guest's next QR order.", read: "7 min read", href: "/ai-review-management-for-restaurants" },
];

export default function BlogPage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center space-y-4">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EBF5EF] text-[#176B50] text-xs font-bold uppercase tracking-wider">
            Knowledge Base &amp; Industry Guides
          </span>
          <h1
            className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Cafe Operations, Technology &amp; Growth
          </h1>
          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto">
            Practical strategies, POS comparison benchmarks, recipe cost breakdowns, and setup playbooks for coffee shop and restaurant founders.
          </p>
        </section>
      </div>

      <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {GUIDES.map((g) => (
          <Link
            key={g.title}
            href={g.href}
            className="rounded-3xl bg-[#EDF1F4]/70 border border-[#DDE5ED] p-6 hover:bg-white hover:shadow-md transition flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2.5">
              <span className="inline-block px-3 py-1 rounded-full bg-white border border-[#DDE5ED] text-[10px] font-bold text-[#176B50]">
                {g.tag}
              </span>
              <h2
                className="text-lg font-semibold text-[#1D1D1D] group-hover:text-[#176B50] transition leading-snug"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {g.title}
              </h2>
              <p className="text-xs text-[#4D585F] leading-relaxed">{g.desc}</p>
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#176B50] pt-2 border-t border-[#DDE5ED]/70">
              <span className="text-[#4D585F]">{g.read}</span>
              <span className="inline-flex items-center gap-1">
                Read Article <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </Link>
        ))}
      </section>

      <PublicFooter />
    </div>
  );
}

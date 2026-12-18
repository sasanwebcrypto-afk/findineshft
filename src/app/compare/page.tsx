"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const MATRIX_ROWS = [
  { metric: "Monthly Software Fee", findine: "₹0 / month forever", posA: "₹1,500+/mo", posB: "₹2,000+/mo", posC: "₹999–₹1,999/mo", trad: "Annual AMC" },
  { metric: "Hardware Freedom", findine: "Any PC, Mac, iPad, Tablet", posA: "PC / Windows touch", posB: "Windows PC", posC: "iPad / Android / PC", trad: "Proprietary POS Box" },
  { metric: "QR Table Ordering", findine: "Built-in + UPI Checkout", posA: "Add-on module", posB: "Third-party plugin", posC: "Paid add-on", trad: "Unsupported" },
  { metric: "Kitchen Display (KDS)", findine: "Included Free on any screen", posA: "Paid add-on", posB: "Enterprise tier", posC: "Additional fee", trad: "Paper impact printer" },
  { metric: "Setup Time", findine: "5 minutes self-serve", posA: "3–7 days onboarding", posB: "5–7 days onboarding", posC: "1–2 days", trad: "1–2 weeks install" },
  { metric: "Offline Billing Mode", findine: "Instant browser cache", posA: "Native offline DB", posB: "Native offline DB", posC: "Partial offline", trad: "100% offline local" },
  { metric: "Customer Loyalty & Reviews", findine: "Digital profiles & Review Greed", posA: "Paid SMS CRM", posB: "ERP points", posC: "Basic points", trad: "Paper cards" },
];

const BREAKDOWNS = [
  {
    name: "Legacy Aggregator-Heavy POS",
    sub: "Popular in India • Cloud + On-Prem",
    cost: "Est. Cost: ₹10,000 – ₹18,000+ / year per terminal. Extra add-on charges for KDS/QR.",
    strengths: "Extensive third-party aggregator integrations, established support network.",
    limitations: "Annual recurring license cost, separate fees for QR/KDS add-ons, desktop-first installation.",
    bestFor: "Multi-service restaurants with complex third-party delivery dispatch and large annual software budgets.",
    whyFindine: "Eliminate software subscription forever, native 0-setup KDS, integrated QR table ordering with zero fixed retainers.",
  },
  {
    name: "Enterprise ERP POS Platforms",
    sub: "ERP-grade retail & F&B POS",
    cost: "Est. Cost: ₹12,000 – ₹30,000+ upfront or annual license renewals per branch.",
    strengths: "Deep ERP capabilities, multi-warehouse supply chain management, comprehensive accounting.",
    limitations: "Complex interface with steep learning curve, higher cost of onboarding.",
    bestFor: "Large hotel chains, multi-warehouse food groups, and wholesale distribution.",
    whyFindine: "5-minute instant setup, modern touch UI, zero hardware lock-in, mobile-first guest QR ordering.",
  },
  {
    name: "Subscription Cloud POS",
    sub: "Cloud POS for Quick-Service & Fast Food",
    cost: "Est. Cost: ₹999 – ₹2,999 / month per register.",
    strengths: "Clean cloud interface, basic inventory management, tablet-friendly.",
    limitations: "Monthly subscription fees accumulate over time; extra fees for additional registers and kitchen stations.",
    bestFor: "Small bakeries or kiosks comfortable with recurring monthly subscription fees.",
    whyFindine: "Zero monthly subscription fees forever, built-in digital customer loyalty, and Review Greed automation.",
  },
  {
    name: "Traditional Desktop POS",
    sub: "Legacy on-premise cash register systems",
    cost: "Est. Cost: ₹15,000 – ₹45,000 upfront hardware + ₹5,000+ annual AMC.",
    strengths: "Offline local database resilience, heavy metal casing for harsh kitchen environments.",
    limitations: "Single point of failure, no real-time mobile reporting, incapable of modern QR ordering without costly bridges.",
    bestFor: "Remote highway dhabas with zero reliable internet connectivity.",
    whyFindine: "Runs on any laptop or tablet, real-time owner and kitchen telemetry, zero capital expenditure.",
  },
];

export default function ComparePage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center space-y-5">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EBF5EF] text-[#176B50] text-xs font-bold uppercase tracking-wider">
            Objective Software Comparison • 2026 Edition
          </span>
          <h1
            className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Findine vs Leading Restaurant POS Platforms
          </h1>
          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto leading-relaxed">
            Choosing restaurant management software is one of the most critical operational decisions you will make. Below is an objective comparison of Findine against traditional subscription and desktop POS models.
          </p>
        </section>
      </div>

      {/* 1. Feature & Architecture Matrix */}
      <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto w-full space-y-5">
        <h2
          className="text-2xl sm:text-3xl font-semibold text-[#1D1D1D]"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          1. Comprehensive Feature &amp; Architecture Matrix
        </h2>
        <div className="rounded-3xl border border-[#DDE5ED] overflow-x-auto bg-white shadow-xs">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-[#002D23] text-white">
              <tr>
                <th className="px-4 py-3.5">CAPABILITY</th>
                <th className="px-4 py-3.5 text-[#A7F3D0]">FINDINE</th>
                <th className="px-4 py-3.5">AGGREGATOR POS</th>
                <th className="px-4 py-3.5">ERP POS</th>
                <th className="px-4 py-3.5">CLOUD SUB POS</th>
                <th className="px-4 py-3.5">TRADITIONAL POS</th>
              </tr>
            </thead>
            <tbody>
              {MATRIX_ROWS.map((r) => (
                <tr key={r.metric} className="border-t border-[#EDF1F4]">
                  <td className="px-4 py-3.5 font-semibold text-[#1D1D1D]">{r.metric}</td>
                  <td className="px-4 py-3.5 font-semibold text-[#176B50]">
                    <span className="inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> {r.findine}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[#4D585F]">{r.posA}</td>
                  <td className="px-4 py-3.5 text-[#4D585F]">{r.posB}</td>
                  <td className="px-4 py-3.5 text-[#4D585F]">{r.posC}</td>
                  <td className="px-4 py-3.5 text-[#4D585F]">{r.trad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Detailed Breakdowns */}
      <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto w-full space-y-5">
        <h2
          className="text-2xl sm:text-3xl font-semibold text-[#1D1D1D]"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          2. Detailed Platform Breakdown &amp; Trade-Offs
        </h2>
        <div className="space-y-4">
          {BREAKDOWNS.map((b) => (
            <div
              key={b.name}
              className="rounded-3xl bg-[#EDF1F4]/65 border border-[#DDE5ED] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3
                    className="text-xl font-semibold text-[#1D1D1D]"
                    style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                  >
                    {b.name}
                  </h3>
                  <div className="text-xs text-[#4D585F]">{b.sub}</div>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-white border border-[#DDE5ED] text-[11px] font-semibold text-[#1D1D1D]">
                  {b.cost}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#EBF5EF]/70 border border-[#DCE7E1] p-4">
                  <div className="text-[11px] font-bold text-[#176B50] mb-1">Key Strengths</div>
                  <p className="text-xs text-[#4D585F] leading-relaxed">{b.strengths}</p>
                </div>
                <div className="rounded-2xl bg-white border border-[#DDE5ED] p-4">
                  <div className="text-[11px] font-bold text-[#1D1D1D] mb-1">Key Limitations</div>
                  <p className="text-xs text-[#4D585F] leading-relaxed">{b.limitations}</p>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#DDE5ED] p-4 text-xs text-[#4D585F] space-y-1">
                <div>
                  <strong className="text-[#1D1D1D]">Best Suited For:</strong> {b.bestFor}
                </div>
                <div>
                  <strong className="text-[#176B50]">Why Cafes Choose Findine Instead:</strong> {b.whyFindine}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Final Decision Box */}
      <section className="py-10 px-4 sm:px-6 max-w-5xl mx-auto w-full">
        <div className="rounded-[28px] bg-[#002D23] text-white p-8 sm:p-10 space-y-4 shadow-xl">
          <h2
            className="text-2xl sm:text-3xl font-semibold"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Which System Should You Choose?
          </h2>
          <p className="text-xs sm:text-sm text-[#DDF3E8] leading-relaxed">
            Choose <strong>Findine</strong> if you are opening or running an independent cafe, coffee shop, bakery, QSR, or restaurant and want to eliminate fixed monthly software overhead while giving guests instant QR ordering, live KDS, recipe stock alerts, and Google Review growth.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#002D23] text-xs font-bold hover:bg-[#DDF3E8] transition"
            >
              Start Free Findine Account <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 border border-white/25 text-white text-xs font-semibold hover:bg-white/20 transition"
            >
              See Detailed Pricing Breakdown
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ShieldCheck,
  Sparkles,
  Star,
  Plus,
  Minus,
} from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";
import {
  BeforeAfterSection,
  CoreFeaturesBento,
  HowItWorksSteps,
  IntegrationsOrbit,
  ParallaxStatsSection,
} from "@/components/marketing/FintechxSections";

const SPRING = { type: "spring" as const, duration: 1, bounce: 0 };

const HERO_SKY_BG =
  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1800&q=80";
const OVERVIEW_BG =
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1800&q=80";
const MEADOW_BG =
  "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1800&q=80";

const LOGOS = [
  "Roast & Ember",
  "Saffron Crust",
  "Greenhouse Bowl",
  "Bean & Brioche",
  "Urban Tandoor",
  "Kala Ghoda Coffee",
  "velvet bakery",
  "craft kitchen",
];

const TESTIMONIALS = [
  {
    quote:
      "Switching from ₹4,500/month legacy POS to Findine cut our fixed software bill to ₹0 while unifying QR and KDS.",
    name: "Kabir Malhotra",
    role: "Owner, Mumbai",
  },
  {
    quote:
      "The <3-serving Owner SMS alert caught our avocado and oat milk shortage before the weekend rush.",
    name: "Meera Joshi",
    role: "Manager, Bengaluru",
  },
  {
    quote:
      "Waiters get instant SMS when KDS marks an order ready. Table turnaround is noticeably faster.",
    name: "Chef Devendra",
    role: "Head Chef, Delhi",
  },
  {
    quote:
      "Every Table QR is locked to its seat and kitchen. Zero wrong-table orders since day one.",
    name: "Ananya Kapoor",
    role: "Cafe Founder, Pune",
  },
];

const FAQS = [
  {
    q: "Is Findine really ₹0 per month?",
    a: "Yes. There is zero monthly subscription and zero setup fee. All core modules — POS, Table QR, KDS, Inventory, Recipes, SMS Alerts, and Analytics — are included.",
  },
  {
    q: "How does the ₹1 per order billing work?",
    a: "We charge ₹1.00 per confirmed order. Cancelled or abandoned orders are never charged, and fees are tracked transparently in your Platform Bill.",
  },
  {
    q: "How do Owner and Waiter SMS notifications work?",
    a: "Add phone numbers by role in Dashboard → Notifications. Owners receive Daily Reports & <3-serving stock alerts; Waiters receive Order Ready SMS.",
  },
  {
    q: "Does Findine support 58mm/80mm thermal printing and GST?",
    a: "Yes — configure CGST, SGST, IGST, tax-inclusive/exclusive pricing, and 58mm or 80mm thermal KOT/receipt printing in Settings.",
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [ordersPerMonth, setOrdersPerMonth] = useState(500);

  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D] overflow-x-hidden"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      {/* HERO */}
      <div
        className="relative overflow-hidden bg-white"
      >
        {/* Blended & Edge-Faded Mountain Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          <img
            src="/hero-mountain.jpg"
            alt=""
            className="w-full h-full object-cover object-center opacity-40 scale-[1.03]"
            style={{
              maskImage:
                "radial-gradient(ellipse 88% 78% at 50% 42%, black 28%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 88% 78% at 50% 42%, black 28%, transparent 100%)",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/55 via-white/25 to-white" />
          <div className="absolute inset-0 bg-gradient-to-r from-white/75 via-transparent to-white/75" />
        </div>

        <PublicHeader />

        <section className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-16 text-center space-y-8">
          {/* Staggered Display Headline + Tilted -16deg Badge */}
          <div className="space-y-4">
            <motion.h1
              initial={{ opacity: 0.001, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.1 }}
              className="text-5xl sm:text-7xl lg:text-[88px] font-semibold tracking-[-1.4px] leading-[1.02] text-[#1D1D1D] flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              <span>Restaurant</span>
              <motion.span
                initial={{ opacity: 0.001, y: 20, rotate: 0 }}
                animate={{ opacity: 1, y: 0, rotate: -16 }}
                transition={{ ...SPRING, delay: 0.2 }}
                className="inline-flex items-center justify-center px-5 py-2 rounded-2xl bg-gradient-to-br from-[#406AE4] to-[#5290F4] text-white text-3xl sm:text-5xl font-bold shadow-[0_14px_30px_rgba(64,106,228,0.4)] border-2 border-white"
              >
                OS
              </motion.span>
              <span>Platform</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0.001, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.28 }}
              className="text-base sm:text-xl font-medium text-[#4D585F] max-w-2xl mx-auto leading-relaxed"
            >
              Run POS billing, Table QR ordering, Kitchen Display, and recipe inventory in one intelligent system — for{" "}
              <strong className="text-[#1D1D1D]">₹0/month + ₹1 per order</strong>.
            </motion.p>
          </div>

          {/* Dual 3D Pill CTAs */}
          <motion.div
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.36 }}
            className="flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-b from-[#5290F4] to-[#406AE4] text-white text-sm font-semibold shadow-[0_8px_24px_rgba(64,106,228,0.35)] ring-4 ring-[#3A77E5]/20 hover:opacity-95 transition"
            >
              Get started now <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white/95 border border-[#DDE5ED] text-[#1D1D1D] text-sm font-semibold shadow-sm hover:bg-[#EDF1F4] transition"
            >
              View live demo
            </Link>
          </motion.div>

          {/* 3 Trust Items */}
          <motion.div
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.44 }}
            className="flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-[#1D1D1D]/80"
          >
            <span className="inline-flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 fill-[#FF8B06] text-[#FF8B06]" /> 4.9/5 Rating
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> ₹0/month fixed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#406AE4]" /> Real-time KDS &amp; QR
            </span>
          </motion.div>

          {/* Hero Dashboard UI Mockup */}
          <motion.div
            initial={{ opacity: 0.001, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.45 }}
            className="max-w-5xl mx-auto rounded-[28px] bg-white/95 backdrop-blur-xl border border-[#DDE5ED] p-4 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.08)] text-left"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EDF1F4]">
              <div className="flex items-center gap-2.5">
                <img
                  src="/findine-logo.png"
                  alt="Findine"
                  className="h-6 w-auto object-contain"
                />
                <span className="px-2.5 py-0.5 rounded-full bg-[#10B981]/10 text-[#10B981] text-[10px] font-bold">
                  LIVE SYNC
                </span>
              </div>
              <span className="text-xs font-semibold text-[#4D585F]">
                Roast &amp; Ember • Main Outlet
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              {[
                { label: "Today's Revenue", val: "₹28,450", badge: "+12.8%" },
                { label: "Active Orders", val: "148", badge: "KDS Live" },
                { label: "Tables Occupied", val: "18 / 24", badge: "QR Active" },
                { label: "Platform Bill", val: "₹148.00", badge: "₹1 / order" },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl bg-[#EDF1F4] border border-[#DDE5ED] p-4"
                >
                  <div className="text-[11px] font-semibold text-[#4D585F]">{m.label}</div>
                  <div
                    className="text-2xl font-bold text-[#1D1D1D] mt-1"
                    style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                  >
                    {m.val}
                  </div>
                  <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-white text-[10px] font-bold text-[#10B981]">
                    {m.badge}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        </section>
      </div>

      {/* CLIENT LOGO TICKER */}
      <section className="py-10 bg-white overflow-hidden">
        <div className="text-center mb-5">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#EDF1F4] text-[#4D585F] text-xs font-semibold">
            Built for modern cafes &amp; restaurant teams
          </span>
        </div>
        <div
          className="max-w-6xl mx-auto overflow-hidden"
          style={{
            maskImage:
              "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
          }}
        >
          <div className="fx-marquee-track gap-12 items-center py-2">
            {[...LOGOS, ...LOGOS].map((logo, idx) => (
              <span
                key={`${logo}-${idx}`}
                className="text-lg font-bold tracking-tight text-[#4D585F]/75 whitespace-nowrap"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {logo}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* BEFORE / AFTER ROTARY DIAL */}
      <BeforeAfterSection />

      {/* CORE FEATURES BENTO GRID */}
      <CoreFeaturesBento />

      {/* PLATFORM OVERVIEW */}
      <section className="relative py-24 px-4 sm:px-6 overflow-hidden bg-gradient-to-b from-white via-[#EDF1F4]/50 to-white">
        <div className="relative z-20 max-w-6xl mx-auto text-center space-y-6">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-white border border-[#DDE5ED] text-xs font-semibold">
            Platform overview
          </span>
          <h2
            className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1D] max-w-2xl mx-auto"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Findine Command Center
          </h2>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/product"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-b from-[#5290F4] to-[#406AE4] text-white text-xs font-semibold shadow-lg"
            >
              Explore features <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1D1D1D] text-white text-xs font-semibold"
            >
              Try the live demo
            </Link>
          </div>

          {/* Dashboard Preview */}
          <motion.div
            initial={{ opacity: 0.001, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={SPRING}
            className="mt-8 rounded-[28px] bg-[#fbfcf9] border border-[#DDE5ED] p-4 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.08)] text-left"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-3 rounded-2xl bg-white border border-[#e9ede6] p-4 space-y-2">
                <img
                  src="/findine-logo.png"
                  alt="Findine"
                  className="h-6 w-auto object-contain mb-3"
                />
                {["Overview", "Point of sale", "Orders", "Tables & floor", "Kitchen display", "Inventory"].map(
                  (nav, idx) => (
                    <div
                      key={nav}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                        idx === 0
                          ? "bg-[#eaf3ec] text-[#1f694c]"
                          : "text-[#6f7b72]"
                      }`}
                    >
                      {nav}
                    </div>
                  )
                )}
              </div>

              <div className="lg:col-span-9 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Today's revenue", val: "₹28,450", badge: "+12.8%" },
                    { label: "Total orders", val: "148", badge: "+8.2%" },
                    { label: "Avg order value", val: "₹642", badge: "+4.6%" },
                    { label: "Tables occupied", val: "18 / 24", badge: "75%" },
                  ].map((k) => (
                    <div
                      key={k.label}
                      className="rounded-xl bg-white border border-[#e9ede6] p-3.5"
                    >
                      <div className="text-[10px] font-semibold text-[#818d83]">{k.label}</div>
                      <div className="text-xl font-bold text-[#26372c] mt-1">{k.val}</div>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-[#edf6ef] text-[#32845a] text-[10px] font-bold">
                        {k.badge}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl bg-white border border-[#e9ede6] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#24342a]">
                      Live KDS &amp; Inventory Sync Active
                    </div>
                    <div className="text-[11px] text-[#6f7b72]">
                      Auto-confirmed orders • &lt;3 serving Owner SMS • ₹1/order ledger
                    </div>
                  </div>
                  <Link
                    href="/dashboard"
                    className="px-4 py-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold"
                  >
                    Open Live Dashboard →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 text-left">
            {[
              {
                title: "All your orders in one place",
                desc: "POS, QR ordering, and takeaway flow into a single kitchen queue.",
              },
              {
                title: "Make progress faster",
                desc: "Auto-confirmed tickets and instant Waiter SMS cut table wait times.",
              },
              {
                title: "Built for zero waste",
                desc: "Recipe-linked stock deductions notify owners before ingredients run out.",
              },
            ].map((card) => (
              <motion.div
                key={card.title}
                initial={{ opacity: 0.001, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={SPRING}
                className="rounded-2xl bg-white/95 backdrop-blur-md border border-[#DDE5ED] p-6 shadow-lg"
              >
                <div
                  className="text-lg font-semibold text-[#1D1D1D]"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  {card.title}
                </div>
                <p className="text-xs text-[#4D585F] mt-1.5 leading-relaxed">{card.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS STEP TABS */}
      <HowItWorksSteps />

      {/* INTEGRATIONS 360 ORBIT */}
      <IntegrationsOrbit />

      {/* SCROLL-LINKED PARALLAX STATS */}
      <ParallaxStatsSection />

      {/* TESTIMONIALS MARQUEE */}
      <section
        className="relative py-24 overflow-hidden"
        style={{
          backgroundImage: `url(${MEADOW_BG})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, #FFFFFF 0%, rgba(255,255,255,0.55) 28%, rgba(255,255,255,0.6) 72%, #FFFFFF 100%)",
          }}
        />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-white border border-[#DDE5ED] text-xs font-semibold mb-3">
              Customer Stories
            </span>
            <h2
              className="text-4xl font-semibold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              Loved by hospitality teams
            </h2>
          </div>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1D1D1D] text-white text-xs font-semibold self-start"
          >
            Get started today <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="relative z-10 overflow-hidden">
          <div className="fx-marquee-track gap-5 px-4">
            {[...TESTIMONIALS, ...TESTIMONIALS].map((t, i) => (
              <div
                key={`${t.name}-${i}`}
                className="w-80 shrink-0 rounded-3xl bg-white/95 backdrop-blur-md border border-[#DDE5ED] p-6 shadow-lg space-y-4"
              >
                <div className="flex gap-1 text-[#FF8B06]">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Star key={s} className="w-4 h-4 fill-[#FF8B06]" />
                  ))}
                </div>
                <p className="text-sm text-[#1D1D1D] leading-relaxed">“{t.quote}”</p>
                <div className="pt-2 border-t border-[#EDF1F4]">
                  <div className="text-xs font-bold text-[#1D1D1D]">{t.name}</div>
                  <div className="text-[11px] text-[#4D585F]">{t.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section className="py-24 px-4 sm:px-6 max-w-5xl mx-auto w-full space-y-10">
        <div className="text-center space-y-3">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] text-xs font-semibold">
            Transparent pricing
          </span>
          <h2
            className="text-4xl sm:text-5xl font-semibold text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            ₹0/month + ₹1 per order
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-[#EDF1F4] border border-[#DDE5ED] p-8 space-y-5">
            <div className="text-sm font-bold text-[#4D585F]">Legacy Restaurant POS</div>
            <div
              className="text-4xl font-bold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              ₹4,500<span className="text-sm font-medium text-[#4D585F]"> / month</span>
            </div>
            <ul className="space-y-2.5 text-sm text-[#4D585F]">
              <li>• Extra fees for KDS &amp; QR menus</li>
              <li>• Annual lock-in contracts</li>
              <li>• Separate billing for inventory</li>
            </ul>
          </div>

          <div className="rounded-3xl bg-[#000000] text-white p-8 space-y-5 relative overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#BABABA]">Findine Restaurant OS</span>
              <span className="px-3 py-1 rounded-full bg-[#406AE4] text-white text-[10px] font-bold uppercase">
                Popular
              </span>
            </div>
            <div
              className="text-4xl font-bold"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              ₹0<span className="text-sm font-medium text-[#BABABA]"> / month + ₹1/order</span>
            </div>
            <ul className="space-y-2.5 text-sm text-white/90">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#10B981]" /> All POS, KDS, QR &amp; Inventory included
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#10B981]" /> Owner &amp; Waiter SMS alerts
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#10B981]" /> Cancel anytime • Zero hidden fees
              </li>
            </ul>

            <div className="pt-3 border-t border-white/15 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-[#BABABA]">Estimate: {ordersPerMonth} orders/mo</span>
                <span className="font-bold text-[#10B981]">₹{ordersPerMonth}</span>
              </div>
              <input
                type="range"
                min={100}
                max={10000}
                step={100}
                value={ordersPerMonth}
                onChange={(e) => setOrdersPerMonth(Number(e.target.value))}
                className="w-full accent-[#406AE4]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* FAQS */}
      <section className="py-16 px-4 sm:px-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-5">
          <h2
            className="text-4xl font-semibold text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Frequently asked questions
          </h2>
          <p className="text-sm text-[#4D585F]">
            Everything you need to know about Findine&apos;s ₹0/month restaurant operating system.
          </p>
          <div className="rounded-3xl bg-[#EDF1F4] border border-[#DDE5ED] p-6 space-y-3">
            <div className="text-sm font-bold text-[#1D1D1D]">Still have questions?</div>
            <p className="text-xs text-[#4D585F]">
              Call 7359399121 or email support.cafeflow@gmail.com
            </p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D1D1D] text-white text-xs font-semibold"
            >
              Talk to our team <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          {FAQS.map((f, i) => {
            const expanded = openFaq === i;
            return (
              <div
                key={f.q}
                className={`rounded-2xl border transition ${
                  expanded
                    ? "bg-[#EDF1F4] border-[#DDE5ED]"
                    : "bg-white border-[#DDE5ED]"
                }`}
              >
                <button
                  onClick={() => setOpenFaq(expanded ? null : i)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left text-base font-medium text-[#1D1D1D]"
                >
                  <span>{f.q}</span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                      expanded ? "bg-[#1D1D1D] text-white" : "bg-[#EDF1F4] text-[#1D1D1D]"
                    }`}
                  >
                    {expanded ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 text-sm text-[#4D585F]">{f.a}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* AEO & GEO Direct Answer Knowledge Block */}
      <section
        aria-label="About Findine Restaurant Software"
        className="max-w-5xl mx-auto px-4 sm:px-6 pb-16 pt-2"
      >
        <div className="rounded-3xl bg-[#EDF1F4]/60 border border-[#DDE5ED] p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <h2
              className="text-xl sm:text-2xl font-semibold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              Findine (Findable) — Complete ₹0/Month Restaurant &amp; Cafe Operating System
            </h2>
            <p className="text-xs sm:text-sm text-[#4D585F] leading-relaxed">
              Findine (also known as Findable) replaces expensive monthly POS retainers with one fast cloud platform for Indian cafes, coffee shops, bakeries, QSRs, cloud kitchens, and dine-in restaurants.
            </p>
          </div>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-2xl bg-white border border-[#DDE5ED] p-4 space-y-1">
              <dt className="font-bold text-[#002D23]">
                What features are included free in Findine?
              </dt>
              <dd className="text-[#4D585F] leading-relaxed">
                Cloud POS billing, 58mm/80mm GST thermal printing, contactless QR table ordering, live Kitchen Display System (KDS), multi-branch management, recipe-linked inventory, Android waiter app, loyalty coupons, and AI Google review growth.
              </dd>
            </div>
            <div className="rounded-2xl bg-white border border-[#DDE5ED] p-4 space-y-1">
              <dt className="font-bold text-[#002D23]">
                How do restaurants accept 0%-fee UPI payments?
              </dt>
              <dd className="text-[#4D585F] leading-relaxed">
                Connect your Merchant UPI ID (VPA) in Take Payments using the built-in YouPI-PG UPI gateway so guests scanning table QR codes pay directly to your bank account with zero aggregator fees.
              </dd>
            </div>
            <div className="rounded-2xl bg-white border border-[#DDE5ED] p-4 space-y-1 md:col-span-2">
              <dt className="font-bold text-[#002D23]">
                Why choose Findine for QR Ordering?
              </dt>
              <dd className="text-[#4D585F] leading-relaxed">
                Findine QR Ordering gives every table a dedicated QR code with zero app download, live menu sync from your dashboard, direct YouPI-PG UPI checkout, and instant Kitchen Display System (KDS) + Waiter SMS notifications.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}

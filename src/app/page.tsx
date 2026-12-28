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
      className="min-h-screen flex flex-col bg-[#F7FAF7] text-[#191C1A] overflow-x-hidden"
      style={{ fontFamily: "var(--font-plus-jakarta), var(--font-figtree), Inter, sans-serif" }}
    >
      {/* HERO */}
      <div
        className="relative overflow-hidden bg-[#F7FAF7]"
      >
        {/* Soft Tonal Google Surface Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          <img
            src="/hero-mountain.jpg"
            alt=""
            className="w-full h-full object-cover object-center opacity-25 scale-[1.03]"
            style={{
              maskImage:
                "radial-gradient(ellipse 88% 78% at 50% 42%, black 28%, transparent 100%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 88% 78% at 50% 42%, black 28%, transparent 100%)",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#F7FAF7]/70 via-[#F7FAF7]/45 to-[#F7FAF7]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#F7FAF7]/85 via-transparent to-[#F7FAF7]/85" />
        </div>

        <PublicHeader />

        <section className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-16 text-center space-y-8">
          {/* Staggered Display Headline + Material You Tonal Badge */}
          <div className="space-y-4">
            <motion.h1
              initial={{ opacity: 0.001, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.1 }}
              className="text-5xl sm:text-7xl lg:text-[86px] font-semibold tracking-[-1.4px] leading-[1.04] text-[#191C1A] flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
              style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
            >
              <span>Restaurant</span>
              <motion.span
                initial={{ opacity: 0.001, y: 20, rotate: 0 }}
                animate={{ opacity: 1, y: 0, rotate: -12 }}
                transition={{ ...SPRING, delay: 0.2 }}
                className="inline-flex items-center justify-center px-5 py-2 rounded-[24px] bg-[#146C2E] text-[#C4EED0] text-3xl sm:text-5xl font-bold shadow-[0_8px_24px_rgba(20,108,46,0.28)] border-2 border-white"
              >
                OS
              </motion.span>
              <span>Platform</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0.001, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING, delay: 0.28 }}
              className="text-base sm:text-xl font-medium text-[#424943] max-w-2xl mx-auto leading-relaxed"
            >
              Run POS billing, Table QR ordering, Kitchen Display, and recipe inventory in one intelligent system — for{" "}
              <strong className="text-[#191C1A]">₹0/month + ₹1 per order</strong>.
            </motion.p>
          </div>

          {/* Material 3 Dual Pill CTAs */}
          <motion.div
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.36 }}
            className="flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-sm font-medium shadow-[0_2px_8px_rgba(20,108,46,0.28)] transition"
            >
              Get started now <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white border border-[#C2C9C2] text-[#146C2E] text-sm font-medium hover:bg-[#E8EFE9] transition"
            >
              View live demo
            </Link>
          </motion.div>

          {/* 3 Trust Items */}
          <motion.div
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.44 }}
            className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-[#424943]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 fill-[#E37400] text-[#E37400]" /> 4.9/5 Rating
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#146C2E]" /> ₹0/month fixed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#146C2E]" /> Real-time KDS &amp; QR
            </span>
          </motion.div>

          {/* Hero Dashboard UI Mockup */}
          <motion.div
            initial={{ opacity: 0.001, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.45 }}
            className="max-w-5xl mx-auto rounded-[28px] bg-white border border-[#DCE3DC] p-4 sm:p-6 shadow-[0_8px_32px_rgba(25,28,26,0.06)] text-left"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E8EFE9]">
              <div className="flex items-center gap-2.5">
                <img
                  src="/findine-logo.png"
                  alt="Findine"
                  className="h-6 w-auto object-contain"
                />
                <span className="px-2.5 py-0.5 rounded-full bg-[#C4EED0] text-[#072711] text-[10px] font-semibold">
                  LIVE SYNC
                </span>
              </div>
              <span className="text-xs font-medium text-[#424943]">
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
                  className="rounded-[20px] bg-[#F0F5F1] border border-[#E1E7E2] p-4"
                >
                  <div className="text-[11px] font-medium text-[#424943]">{m.label}</div>
                  <div
                    className="text-2xl font-semibold text-[#191C1A] mt-1"
                    style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}
                  >
                    {m.val}
                  </div>
                  <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-white text-[10px] font-semibold text-[#146C2E]">
                    {m.badge}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        </section>
      </div>

      {/* CLIENT LOGO TICKER */}
      <section className="py-10 bg-white overflow-hidden border-y border-[#E8EFE9]">
        <div className="text-center mb-5">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#F0F5F1] text-[#424943] text-xs font-medium">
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
      <section className="relative py-24 px-4 sm:px-6 overflow-hidden bg-[#F0F5F1]/60">
        <div className="relative z-20 max-w-6xl mx-auto text-center space-y-6">
          <span className="inline-block px-4 py-1.5 rounded-full bg-white border border-[#DCE3DC] text-xs font-medium text-[#146C2E]">
            Platform overview
          </span>
          <h2
            className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#191C1A] max-w-2xl mx-auto"
            style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
          >
            Findine Command Center
          </h2>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/product"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-xs font-medium shadow-xs transition"
            >
              Explore features <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#C2C9C2] text-[#146C2E] text-xs font-medium hover:bg-[#E8EFE9] transition"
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
            className="mt-8 rounded-[28px] bg-[#F6FAF7] border border-[#DCE3DC] p-4 sm:p-6 shadow-[0_8px_32px_rgba(25,28,26,0.06)] text-left"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-3 rounded-[20px] bg-[#F0F5F1] border border-[#E1E7E2] p-4 space-y-1.5">
                <img
                  src="/findine-logo.png"
                  alt="Findine"
                  className="h-6 w-auto object-contain mb-3"
                />
                {["Overview", "Order Counter", "Orders", "Table QR", "Kitchen display", "Inventory"].map(
                  (nav, idx) => (
                    <div
                      key={nav}
                      className={`px-4 py-2 rounded-full text-xs font-medium ${
                        idx === 0
                          ? "bg-[#C4EED0] text-[#072711] font-semibold"
                          : "text-[#424943]"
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
                      className="rounded-[20px] bg-white border border-[#E1E7E2] p-4"
                    >
                      <div className="text-[11px] font-medium text-[#424943]">{k.label}</div>
                      <div className="text-xl font-semibold text-[#191C1A] mt-1">{k.val}</div>
                      <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] text-[10px] font-semibold">
                        {k.badge}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-[20px] bg-white border border-[#E1E7E2] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#191C1A]">
                      Live KDS &amp; Inventory Sync Active
                    </div>
                    <div className="text-[11px] text-[#424943]">
                      Auto-confirmed orders • &lt;3 serving Owner SMS • ₹1/order ledger
                    </div>
                  </div>
                  <Link
                    href="/dashboard"
                    className="px-4 py-2 rounded-full bg-[#146C2E] text-white text-xs font-medium hover:bg-[#0F5323] transition"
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
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#C4EED0] text-[#072711] text-xs font-semibold">
            Transparent pricing
          </span>
          <h2
            className="text-4xl sm:text-5xl font-semibold text-[#191C1A]"
            style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
          >
            ₹0/month + ₹1 per order
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-[28px] bg-[#F0F5F1] border border-[#DCE3DC] p-8 space-y-5">
            <div className="text-sm font-semibold text-[#424943]">Legacy Restaurant POS</div>
            <div
              className="text-4xl font-bold text-[#191C1A]"
              style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}
            >
              ₹4,500<span className="text-sm font-medium text-[#424943]"> / month</span>
            </div>
            <ul className="space-y-2.5 text-sm text-[#424943]">
              <li>• Extra fees for KDS &amp; QR menus</li>
              <li>• Annual lock-in contracts</li>
              <li>• Separate billing for inventory</li>
            </ul>
          </div>

          <div className="rounded-[28px] bg-[#0F3822] text-white p-8 space-y-5 relative overflow-hidden shadow-xl border border-[#1E5636]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#C4EED0]">Findine Restaurant OS</span>
              <span className="px-3 py-1 rounded-full bg-[#C4EED0] text-[#072711] text-[10px] font-bold uppercase">
                Recommended
              </span>
            </div>
            <div
              className="text-4xl font-bold"
              style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}
            >
              ₹0<span className="text-sm font-medium text-[#C4EED0]/85"> / month + ₹1/order</span>
            </div>
            <ul className="space-y-2.5 text-sm text-white/95">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#C4EED0]" /> All POS, KDS, QR &amp; Inventory included
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#C4EED0]" /> Owner &amp; Waiter SMS alerts
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#C4EED0]" /> Cancel anytime • Zero hidden fees
              </li>
            </ul>

            <div className="pt-3 border-t border-white/15 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-[#C4EED0]/90">Estimate: {ordersPerMonth} orders/mo</span>
                <span className="font-bold text-[#C4EED0]">₹{ordersPerMonth}</span>
              </div>
              <input
                type="range"
                min={100}
                max={10000}
                step={100}
                value={ordersPerMonth}
                onChange={(e) => setOrdersPerMonth(Number(e.target.value))}
                className="w-full accent-[#C4EED0]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* FAQS */}
      <section className="py-16 px-4 sm:px-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-5">
          <h2
            className="text-4xl font-semibold text-[#191C1A]"
            style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
          >
            Frequently asked questions
          </h2>
          <p className="text-sm text-[#424943]">
            Everything you need to know about Findine&apos;s ₹0/month restaurant operating system.
          </p>
          <div className="rounded-[24px] bg-[#F0F5F1] border border-[#DCE3DC] p-6 space-y-3">
            <div className="text-sm font-semibold text-[#191C1A]">Still have questions?</div>
            <p className="text-xs text-[#424943]">
              Call 7359399121 or email support.cafeflow@gmail.com
            </p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-xs font-medium transition"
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
                className={`rounded-[24px] border transition ${
                  expanded
                    ? "bg-[#F0F5F1] border-[#C2C9C2]"
                    : "bg-white border-[#E1E7E2]"
                }`}
              >
                <button
                  onClick={() => setOpenFaq(expanded ? null : i)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left text-base font-medium text-[#191C1A]"
                >
                  <span>{f.q}</span>
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition ${
                      expanded ? "bg-[#146C2E] text-white" : "bg-[#E8EFE9] text-[#191C1A]"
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
                      <div className="px-5 pb-4 text-sm text-[#424943]">{f.a}</div>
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
        <div className="rounded-[28px] bg-[#F0F5F1] border border-[#DCE3DC] p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <h2
              className="text-xl sm:text-2xl font-semibold text-[#191C1A]"
              style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
            >
              Findine (Findable) — Complete ₹0/Month Restaurant &amp; Cafe Operating System
            </h2>
            <p className="text-xs sm:text-sm text-[#424943] leading-relaxed">
              Findine (also known as Findable) replaces expensive monthly POS retainers with one fast cloud platform for Indian cafes, coffee shops, bakeries, QSRs, cloud kitchens, and dine-in restaurants.
            </p>
          </div>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-[20px] bg-white border border-[#E1E7E2] p-4 space-y-1">
              <dt className="font-semibold text-[#146C2E]">
                What features are included free in Findine?
              </dt>
              <dd className="text-[#424943] leading-relaxed">
                Cloud POS billing, 58mm/80mm GST thermal printing, contactless QR table ordering, live Kitchen Display System (KDS), multi-branch management, recipe-linked inventory, Android waiter app, loyalty coupons, and AI Google review growth.
              </dd>
            </div>
            <div className="rounded-[20px] bg-white border border-[#E1E7E2] p-4 space-y-1">
              <dt className="font-semibold text-[#146C2E]">
                How do restaurants accept 0%-fee UPI payments?
              </dt>
              <dd className="text-[#424943] leading-relaxed">
                Connect your Merchant UPI ID (VPA) in Take Payments using the built-in YouPI-PG UPI gateway so guests scanning table QR codes pay directly to your bank account with zero aggregator fees.
              </dd>
            </div>
            <div className="rounded-[20px] bg-white border border-[#E1E7E2] p-4 space-y-1 md:col-span-2">
              <dt className="font-semibold text-[#146C2E]">
                Why choose Findine for QR Ordering?
              </dt>
              <dd className="text-[#424943] leading-relaxed">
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

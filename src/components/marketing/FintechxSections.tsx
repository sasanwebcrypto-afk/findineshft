"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useScroll,
  useTransform,
  AnimatePresence,
} from "framer-motion";
import {
  ArrowRight,
  Bell,
  Check,
  ChefHat,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  X,
  BarChart3,
  Package,
  Calculator,
} from "lucide-react";

const SPRING = { type: "spring" as const, duration: 0.9, bounce: 0 };

const SKY_HILLS_BG =
  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1600&q=80";
const MEADOW_BG =
  "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1600&q=80";

/* ------------------------------------------------------------------ */
/* 1. BEFORE / AFTER ROTARY DIAL COMPARISON                           */
/* ------------------------------------------------------------------ */
export function BeforeAfterSection() {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"before" | "after">("after");
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center center"],
  });

  useEffect(() => {
    return scrollYProgress.on("change", (v) => {
      setMode(v > 0.55 ? "after" : "before");
    });
  }, [scrollYProgress]);

  const isAfter = mode === "after";

  return (
    <section ref={ref} className="py-24 px-4 sm:px-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0.001, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={SPRING}
        className="text-center max-w-2xl mx-auto mb-14"
      >
        <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] text-[#1D1D1D] text-xs font-semibold mb-4">
          Why switch to Findine
        </span>
        <h2
          className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1D]"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          Smarter operations start with clear data
        </h2>
      </motion.div>

      {/* Notched Card with Center 3D Rotary Dial */}
      <div className="relative rounded-[28px] border border-[#DDE5ED] overflow-hidden shadow-lg">
        {/* Top Switcher Bar */}
        <div className="grid grid-cols-2 items-center bg-white border-b border-[#DDE5ED] relative z-10 px-4 py-3 gap-12">
          <div className="flex justify-center">
            <button
              onClick={() => setMode("before")}
              className={`px-5 py-2 rounded-full text-sm sm:text-base font-semibold transition-all duration-200 ${
                !isAfter
                  ? "bg-transparent border-2 border-[#1D1D1D] text-[#1D1D1D] shadow-[0_0_0_4px_rgba(29,29,29,0.08)]"
                  : "border-2 border-transparent text-[#4D585F]/60 hover:text-[#1D1D1D]"
              }`}
            >
              Before Findine
            </button>
          </div>
          <div className="flex justify-center">
            <button
              onClick={() => setMode("after")}
              className={`px-5 py-2 rounded-full text-sm sm:text-base font-semibold transition-all duration-200 ${
                isAfter
                  ? "bg-transparent border-2 border-[#10B981] text-[#10B981] shadow-[0_0_0_4px_rgba(16,185,129,0.12)]"
                  : "border-2 border-transparent text-[#4D585F]/60 hover:text-[#1D1D1D]"
              }`}
            >
              After Findine
            </button>
          </div>

          {/* 3D Metallic Rotary Dial */}
          <button
            onClick={() => setMode(isAfter ? "before" : "after")}
            aria-label="Toggle Before and After"
            className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-gradient-to-b from-white to-[#DDE5ED] border-4 border-white shadow-xl flex items-center justify-center cursor-pointer"
          >
            <motion.div
              animate={{ rotate: isAfter ? 42 : -42 }}
              transition={{ type: "spring", stiffness: 220, damping: 20 }}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                isAfter
                  ? "bg-[#10B981] text-white shadow-[0_0_16px_rgba(16,185,129,0.5)]"
                  : "bg-[#1D1D1D] text-white"
              }`}
            >
              <span className="w-1.5 h-3.5 rounded-full bg-white -translate-y-1" />
            </motion.div>
          </button>
        </div>

        {/* Animated Content Body */}
        <motion.div
          animate={{
            backgroundColor: "#EDF1F4",
            color: "#1D1D1D",
          }}
          transition={{ duration: 0.45 }}
          className="p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7 space-y-3.5">
            {(isAfter
              ? [
                  "Every POS & QR order auto-confirms directly to KDS",
                  "₹0/month fixed subscription — only ₹1 per order",
                  "Owner SMS alerts before ingredients drop below 3 servings",
                  "Waiters receive instant SMS when kitchen marks orders ready",
                ]
              : [
                  "₹4,500+/month fixed POS & software subscriptions",
                  "Manual paper KOTs lost during peak dinner rush",
                  "Silent ingredient stockouts with zero advance warning",
                  "Disconnected Table QR menus and billing spreadsheets",
                ]
            ).map((line, i) => (
              <motion.div
                key={`${mode}-${i}`}
                initial={{ opacity: 0.001, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING, duration: 0.6, delay: i * 0.07 }}
                className="flex items-center gap-3 text-sm sm:text-base font-medium"
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    isAfter
                      ? "bg-[#10B981]/15 text-[#10B981]"
                      : "bg-[#1D1D1D]/10 text-[#1D1D1D]"
                  }`}
                >
                  {isAfter ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                </span>
                <span className="text-[#1D1D1D]">
                  {line}
                </span>
              </motion.div>
            ))}
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div
              className={`rounded-2xl p-5 border ${
                isAfter
                  ? "bg-white border-[#10B981]/30"
                  : "bg-white border-[#DDE5ED]"
              }`}
            >
              <div
                className={`text-3xl font-bold ${
                  isAfter ? "text-[#10B981]" : "text-[#1D1D1D]"
                }`}
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {isAfter ? "3X Faster" : "68%"}
              </div>
              <div className="text-xs mt-1 text-[#4D585F]">
                {isAfter ? "Kitchen ticket turnaround" : "More manual errors"}
              </div>
            </div>

            <div
              className={`rounded-2xl p-5 border ${
                isAfter
                  ? "bg-white border-[#10B981]/30"
                  : "bg-white border-[#DDE5ED]"
              }`}
            >
              <div
                className={`text-3xl font-bold ${
                  isAfter ? "text-[#10B981]" : "text-[#1D1D1D]"
                }`}
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {isAfter ? "₹0/mo" : "55%"}
              </div>
              <div className="text-xs mt-1 text-[#4D585F]">
                {isAfter ? "Fixed subscription fee" : "Higher food wastage"}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. CORE FEATURES BENTO GRID (with cycling KOT / READY reflection)  */
/* ------------------------------------------------------------------ */
export function CoreFeaturesBento() {
  const [cycleWord, setCycleWord] = useState<"KOT" | "READY">("KOT");

  useEffect(() => {
    const id = setInterval(() => {
      setCycleWord((w) => (w === "KOT" ? "READY" : "KOT"));
    }, 2400);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="py-24 px-4 sm:px-6 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div className="space-y-3 max-w-xl">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] text-[#1D1D1D] text-xs font-semibold">
            Core features
          </span>
          <h2
            className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Everything you need to run confidently
          </h2>
        </div>
        <div className="space-y-3 max-w-sm">
          <p className="text-sm text-[#4D585F]">
            POS, Table QR ordering, Kitchen Display, recipe inventory, and SMS alerts — built as one system.
          </p>
          <Link
            href="/product"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D1D1D] text-white text-xs font-semibold hover:bg-black transition"
          >
            View all features <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 3-Column Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: #EDF1F4 */}
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ ...SPRING, delay: 0.05 }}
          className="rounded-3xl bg-[#EDF1F4] border border-[#DDE5ED] p-6 flex flex-col justify-between gap-4 min-h-[290px]"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-[#C4EED0] text-[#072711] flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <span className="px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#146C2E] shadow-xs">
              &lt;3 Servings Alert
            </span>
          </div>
          <div className="relative h-36 w-full rounded-2xl overflow-hidden border border-[#DDE5ED] bg-white">
            <img
              src="/recipe-stock.jpg"
              alt="Fresh ingredients tracked by recipe stock protection"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h3
              className="text-2xl font-semibold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              Recipe stock protection
            </h3>
            <p className="text-xs text-[#4D585F] mt-1.5">
              Auto-deduct raw ingredients on every order and alert owners before stockouts happen.
            </p>
          </div>
        </motion.div>

        {/* Card 2: Sky & Hill Frosted Glass */}
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ ...SPRING, delay: 0.12 }}
          className="rounded-3xl border border-[#DDE5ED] p-6 flex flex-col justify-between min-h-[290px] relative overflow-hidden"
          style={{
            backgroundImage: `url(${SKY_HILLS_BG})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-white/60 p-4 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-[#10B981] text-white text-[10px] font-bold">
                Live
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#1D1D1D] text-white text-[10px] font-bold">
                +28.4%
              </span>
            </div>
            <div className="text-lg font-bold text-[#1D1D1D]">₹28,450 today</div>
          </div>
          <div className="rounded-2xl bg-white/90 backdrop-blur-md p-4">
            <h3
              className="text-xl font-semibold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              Live sales insights
            </h3>
            <p className="text-xs text-[#4D585F] mt-1">
              Track POS, QR, and takeaway revenue in real time.
            </p>
          </div>
        </motion.div>

        {/* Card 3: Material You Deep Emerald Card with Cycling KOT / READY */}
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ ...SPRING, delay: 0.18 }}
          className="md:row-span-2 rounded-[28px] bg-[#0F3822] text-white p-6 flex flex-col justify-between min-h-[420px] overflow-hidden border border-[#1E5636]"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C4EED0]">
              Instant KDS Sync
            </span>
            <h3
              className="text-2xl font-semibold"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              Auto-confirmed kitchen flow
            </h3>
          </div>

          <div className="my-auto py-8 text-center select-none">
            <AnimatePresence mode="wait">
              <motion.div
                key={cycleWord}
                initial={{ opacity: 0.001, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.001, y: -16 }}
                transition={{ duration: 0.4 }}
              >
                <div
                  className="text-6xl font-bold tracking-tight text-white"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  {cycleWord}
                </div>
                <div
                  className="text-6xl font-bold tracking-tight text-white/30 scale-y-[-1] blur-[2px] -mt-2"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  {cycleWord}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <p className="text-xs text-[#BABABA]">
            Orders fire straight to Kitchen Display without manual approval delays.
          </p>
        </motion.div>

        {/* Card 4: 2-col span Portfolio / Multi-Outlet Card */}
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ ...SPRING, delay: 0.22 }}
          className="md:col-span-2 rounded-3xl border border-[#DDE5ED] p-6 grid sm:grid-cols-2 gap-5 items-center relative overflow-hidden"
          style={{
            backgroundImage: `url(${MEADOW_BG})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="rounded-2xl bg-white/95 backdrop-blur-md p-5 space-y-2 shadow-lg">
            <span className="px-2.5 py-0.5 rounded-full bg-[#C4EED0] text-[#072711] text-[10px] font-bold">
              Multi-Outlet &amp; QR
            </span>
            <h3
              className="text-2xl font-semibold text-[#191C1A]"
              style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
            >
              Locked Table QR &amp; Multi-Branch
            </h3>
            <p className="text-xs text-[#424943]">
              Every table QR is uniquely bound to its outlet and table number so orders never route to the wrong kitchen.
            </p>
          </div>
          <div className="rounded-2xl bg-white/90 backdrop-blur-md p-4 space-y-2 shadow-lg sm:rotate-1">
            <div className="flex justify-between text-xs font-bold text-[#191C1A]">
              <span>Bandra Flagship</span>
              <span className="text-[#137333]">98% Sync</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-[#191C1A]">
              <span>Indiranagar Roastery</span>
              <span className="text-[#146C2E]">Active</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. HOW IT WORKS — AUTO-ADVANCING STEP TABS                         */
/* ------------------------------------------------------------------ */
const HOW_STEPS = [
  {
    num: "Step 01",
    title: "Create your workspace & unique code",
    desc: "Register in 60 seconds, receive your unique tenant code (FN-XXXXXX), and configure GST + thermal printers.",
  },
  {
    num: "Step 02",
    title: "Add menu photos, recipes & Table QRs",
    desc: "Upload dish photos, link raw ingredient quantities, and generate locked Table QR codes for every seat.",
  },
  {
    num: "Step 03",
    title: "Take POS & QR orders for ₹0/month",
    desc: "Orders auto-confirm to KDS, deduct inventory, alert owners & waiters via SMS, and bill ₹1 per order.",
  },
];

export function HowItWorksSteps() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setActive((p) => (p + 1) % HOW_STEPS.length);
    }, 4000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="py-24 px-4 sm:px-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
      <div className="lg:col-span-5 space-y-6">
        <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] text-[#1D1D1D] text-xs font-semibold">
          How it works
        </span>
        <h2
          className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1D]"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          Launch your restaurant in minutes
        </h2>
        <div className="grid grid-cols-2 gap-6 pt-2">
          <div>
            <div
              className="text-3xl font-semibold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              100%
            </div>
            <div className="text-xs text-[#4D585F] mt-1">All modules included</div>
          </div>
          <div>
            <div
              className="text-3xl font-semibold text-[#146C2E]"
              style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
            >
              2 Minutes
            </div>
            <div className="text-xs text-[#424943] mt-1">Setup to first order</div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="grid grid-cols-3 gap-2.5">
          {HOW_STEPS.map((st, idx) => (
            <button
              key={st.num}
              onClick={() => setActive(idx)}
              className={`relative overflow-hidden py-3 px-3 rounded-full text-xs font-semibold border transition ${
                active === idx
                  ? "bg-[#C4EED0] border-[#146C2E] text-[#072711]"
                  : "bg-white border-[#C2C9C2] text-[#424943]"
              }`}
            >
              {active === idx && (
                <motion.div
                  key={`bar-${active}`}
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 4, ease: "linear" }}
                  className="absolute inset-y-0 left-0 bg-[#146C2E]/12 pointer-events-none"
                />
              )}
              <span className="relative z-10">{st.num}</span>
            </button>
          ))}
        </div>

        <div className="rounded-[28px] bg-[#F0F5F1] border border-[#DCE3DC] p-8 min-h-[230px] flex flex-col justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0.001, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.001, y: -12 }}
              transition={SPRING}
              className="space-y-3"
            >
              <span className="inline-block px-3.5 py-1 rounded-full bg-white text-xs font-semibold text-[#146C2E]">
                {HOW_STEPS[active].num}
              </span>
              <h3
                className="text-2xl font-semibold text-[#1D1D1D]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {HOW_STEPS[active].title}
              </h3>
              <p className="text-sm text-[#4D585F] leading-relaxed">
                {HOW_STEPS[active].desc}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 4. INTEGRATIONS 360° ORBIT                                         */
/* ------------------------------------------------------------------ */
export function IntegrationsOrbit() {
  const nodes = [
    { label: "POS", icon: Calculator, angle: 0 },
    { label: "QR", icon: QrCode, angle: 60 },
    { label: "KDS", icon: ChefHat, angle: 120 },
    { label: "SMS", icon: Bell, angle: 180 },
    { label: "UPI", icon: Smartphone, angle: 240 },
    { label: "GST", icon: BarChart3, angle: 300 },
  ];

  return (
    <section className="py-12 px-4 sm:px-6 max-w-6xl mx-auto">
      <div className="rounded-[32px] bg-[#EDF1F4] border border-[#DDE5ED] p-8 sm:p-14 text-center relative overflow-hidden">
        <span className="inline-block px-3.5 py-1.5 rounded-full bg-white text-[#1D1D1D] text-xs font-semibold mb-4">
          Integrations
        </span>
        <h2
          className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1D] max-w-2xl mx-auto"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          100% connected hardware &amp; payment ecosystem
        </h2>

        {/* Orbit Stage */}
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 mx-auto my-12 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-dashed border-[#146C2E]/30" />
          <div className="w-20 h-20 rounded-full bg-[#0F3822] text-white flex items-center justify-center shadow-xl z-10 font-bold text-sm">
            Findine
          </div>

          <div className="absolute inset-0 fx-orbit">
            {nodes.map((n) => {
              const Icon = n.icon;
              const rad = (n.angle * Math.PI) / 180;
              const x = 50 + 46 * Math.cos(rad);
              const y = 50 + 46 * Math.sin(rad);
              return (
                <div
                  key={n.label}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${x}%`, top: `${y}%` }}
                >
                  <div className="fx-orbit-item w-12 h-12 rounded-full bg-white border border-[#DCE3DC] shadow-md flex flex-col items-center justify-center">
                    <Icon className="w-4 h-4 text-[#146C2E]" />
                    <span className="text-[9px] font-bold text-[#191C1A]">{n.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-xs font-medium shadow-md transition"
        >
          Explore Live Workspace <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 5. PLATFORM STATS SCROLL-LINKED PARALLAX                           */
/* ------------------------------------------------------------------ */
export function ParallaxStatsSection() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const yLeft = useTransform(scrollYProgress, [0, 1], [35, -35]);
  const yRight = useTransform(scrollYProgress, [0, 1], [-30, 30]);

  return (
    <section ref={ref} className="py-24 px-4 sm:px-6 max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <motion.div style={{ y: yLeft }} className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl bg-[#EDF1F4] border border-[#DDE5ED] p-5">
            <div
              className="text-3xl font-bold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              10,000+
            </div>
            <div className="text-xs text-[#4D585F] mt-1">Orders stress-tested</div>
          </div>
          <div className="rounded-2xl bg-[#1D1D1D] text-white p-5">
            <div
              className="text-3xl font-bold text-[#10B981]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              ₹0/mo
            </div>
            <div className="text-xs text-[#BABABA] mt-1">Fixed monthly fee</div>
          </div>
        </motion.div>

        <div className="lg:col-span-6 text-center space-y-4 py-6">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] text-[#1D1D1D] text-xs font-semibold">
            Platform stats
          </span>
          <h2
            className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Powering smarter restaurant operations
          </h2>
          <p className="text-sm text-[#4D585F] max-w-md mx-auto">
            Built with real-time KDS, automated recipe deductions, and transparent ₹1/order billing.
          </p>
        </div>

        <motion.div style={{ y: yRight }} className="lg:col-span-3 space-y-4">
          <div className="rounded-[24px] bg-[#146C2E] text-white p-5 shadow-md">
            <div
              className="text-3xl font-bold"
              style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}
            >
              ₹1/order
            </div>
            <div className="text-xs text-[#C4EED0] mt-1">Pay only on real orders</div>
          </div>
          <div className="rounded-[24px] bg-[#F0F5F1] border border-[#DCE3DC] p-5">
            <div
              className="text-3xl font-bold text-[#191C1A]"
              style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}
            >
              99.9%
            </div>
            <div className="text-xs text-[#424943] mt-1">Real-time sync uptime</div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

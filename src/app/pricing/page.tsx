"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, ArrowRight } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const SPRING = { type: "spring" as const, duration: 0.9, bounce: 0 };

export default function PricingPage() {
  const [orders, setOrders] = useState(1000);

  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-10 text-center space-y-4">
          <motion.span
            initial={{ opacity: 0.001, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
            className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] border border-[#DDE5ED] text-xs font-semibold"
          >
            Subscription plans
          </motion.span>
          <motion.h1
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.08 }}
            className="text-4xl sm:text-6xl font-semibold tracking-[-1px]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            ₹0/month + ₹1 per order
          </motion.h1>
          <motion.p
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.16 }}
            className="text-base text-[#4D585F] max-w-2xl mx-auto"
          >
            Every restaurant gets all core modules included. Cancelled, held, or abandoned orders cost ₹0.
          </motion.p>
        </div>
      </div>

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 w-full space-y-8">
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING, delay: 0.22 }}
          className="grid md:grid-cols-2 gap-6"
        >
          <div className="rounded-3xl bg-[#EDF1F4] border border-[#DDE5ED] p-8 space-y-5">
            <div className="text-sm font-bold text-[#4D585F]">Legacy Restaurant POS</div>
            <div
              className="text-4xl font-bold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              ₹4,500<span className="text-sm font-medium text-[#4D585F]"> / month</span>
            </div>
            <ul className="space-y-2.5 text-sm text-[#4D585F]">
              <li>• Paid add-ons for KDS &amp; QR menus</li>
              <li>• Annual lock-in contracts</li>
              <li>• Separate fees for inventory &amp; SMS</li>
            </ul>
          </div>

          <div className="rounded-[28px] bg-[#0F3822] text-white p-8 space-y-5 shadow-xl border border-[#1E5636]">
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
              {[
                "POS Terminal, KDS, QR Ordering & Tables",
                "Inventory, Recipes, Suppliers & Purchase Orders",
                "Owner <3-serving SMS & Waiter Order Ready SMS",
                "Idempotent backend ledger — zero duplicate fees",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#C4EED0] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-white/15 space-y-3">
              <div className="flex justify-between text-xs">
                <span className="text-[#C4EED0]/90">Estimate: {orders.toLocaleString()} orders/mo</span>
                <span className="font-bold text-[#C4EED0]">₹{orders.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min={100}
                max={10000}
                step={100}
                value={orders}
                onChange={(e) => setOrders(Number(e.target.value))}
                className="w-full accent-[#C4EED0]"
              />
            </div>

            <Link
              href="/signup"
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#C4EED0] hover:bg-white text-[#072711] text-sm font-semibold transition"
            >
              Start Free Today <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>
      </main>
      <PublicFooter />
    </div>
  );
}

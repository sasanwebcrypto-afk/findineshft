"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const SPRING = { type: "spring" as const, duration: 0.9, bounce: 0 };

interface MarketingSubpageProps {
  eyebrow: string;
  title: string;
  description: string;
  highlights: { title: string; detail: string }[];
  ctaHref?: string;
  ctaLabel?: string;
}

export function MarketingSubpage({
  eyebrow,
  title,
  description,
  highlights,
  ctaHref = "/dashboard",
  ctaLabel = "Open Live Dashboard",
}: MarketingSubpageProps) {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-12 text-center space-y-6">
          <motion.div
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.08 }}
          >
            <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] border border-[#DDE5ED] text-[#1D1D1D] text-xs font-semibold">
              {eyebrow}
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.16 }}
            className="text-4xl sm:text-6xl font-semibold tracking-[-1px] leading-[1.08] text-[#1D1D1D] max-w-3xl mx-auto"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            {title}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.24 }}
            className="text-base sm:text-lg font-medium text-[#4D585F] max-w-2xl mx-auto leading-relaxed"
          >
            {description}
          </motion.p>

          <motion.div
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.32 }}
            className="flex flex-wrap justify-center gap-3 pt-2"
          >
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-b from-[#5290F4] to-[#406AE4] text-white text-sm font-semibold shadow-[0_8px_24px_rgba(64,106,228,0.3)] ring-4 ring-[#3A77E5]/15 hover:opacity-95 transition"
            >
              {ctaLabel} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white border border-[#DDE5ED] text-[#1D1D1D] text-sm font-semibold hover:bg-[#EDF1F4] transition"
            >
              ₹0/mo + ₹1/order Pricing
            </Link>
          </motion.div>
        </section>
      </div>

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-12 w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {highlights.map((h, idx) => (
            <motion.div
              key={h.title}
              initial={{ opacity: 0.001, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ ...SPRING, delay: idx * 0.06 }}
              className="rounded-3xl bg-[#EDF1F4] border border-[#DDE5ED] p-7 space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-[#10B981]/15 text-[#10B981] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4" />
                </span>
                <h2
                  className="text-lg font-semibold text-[#1D1D1D]"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  {h.title}
                </h2>
              </div>
              <p className="text-sm text-[#4D585F] leading-relaxed">{h.detail}</p>
            </motion.div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

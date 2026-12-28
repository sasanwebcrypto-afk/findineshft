"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const SPRING = { type: "spring" as const, duration: 0.9, bounce: 0 };

export interface ProductFeatureCard {
  num?: string;
  title: string;
  desc: string;
}

export interface ProductComparisonRow {
  label: string;
  findine: string;
  legacy: string;
}

export interface ProductFaq {
  q: string;
  a: string;
}

export interface ProductConnectedModule {
  kicker: string;
  title: string;
  desc: string;
  href: string;
}

export interface ProductPageConfig {
  slug: string;
  breadcrumb: string;
  pill: string;
  title: string;
  highlight?: string;
  subtitle: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  definition?: { label: string; text: string };
  sectionTitle: string;
  sectionSubtitle: string;
  cards: ProductFeatureCard[];
  comparison?: {
    title: string;
    subtitle?: string;
    headers: [string, string, string];
    rows: ProductComparisonRow[];
  };
  spotlight?: {
    kicker: string;
    title: string;
    desc: string;
    points: { title: string; desc: string }[];
  };
  faqs: { title: string; items: ProductFaq[] };
  connectedTitle: string;
  connected: ProductConnectedModule[];
  finalCta: {
    title: string;
    subtitle: string;
    primary: { label: string; href: string };
    secondary: { label: string; href: string };
  };
}

export function ProductModulePage({ data }: { data: ProductPageConfig }) {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />

        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-14 text-center space-y-6">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs text-[#4D585F]">
            <span>{data.breadcrumb}</span>
            <span className="px-3 py-1 rounded-full bg-[#EBF5EF] text-[#176B50] font-bold text-[10px] uppercase tracking-wider">
              {data.pill}
            </span>
          </div>

          <motion.h1
            initial={{ opacity: 0.001, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
            className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.06] text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            {data.title}{" "}
            {data.highlight && (
              <span className="text-[#176B50] underline decoration-[#10B981]/50 underline-offset-8">
                {data.highlight}
              </span>
            )}
          </motion.h1>

          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto leading-relaxed">
            {data.subtitle}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href={data.primaryCta.href}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#146C2E] text-white text-sm font-medium shadow-xs hover:bg-[#0F5323] transition"
            >
              {data.primaryCta.label} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href={data.secondaryCta.href}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#C2C9C2] text-[#146C2E] text-sm font-medium hover:bg-[#E8EFE9] transition"
            >
              {data.secondaryCta.label} <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          {data.definition && (
            <div className="max-w-3xl mx-auto mt-8 rounded-2xl bg-white/85 backdrop-blur-md border border-[#DDE5ED] p-5 text-left shadow-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50] mb-1.5">
                {data.definition.label}
              </div>
              <p className="text-xs sm:text-sm text-[#4D585F] leading-relaxed">
                {data.definition.text}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Feature Cards */}
      <section className="py-14 px-4 sm:px-6 max-w-6xl mx-auto w-full">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <h2
            className="text-2xl sm:text-4xl font-semibold text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            {data.sectionTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#4D585F]">{data.sectionSubtitle}</p>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            data.cards.length === 4
              ? "lg:grid-cols-4"
              : "lg:grid-cols-3"
          } gap-5`}
        >
          {data.cards.map((c, idx) => (
            <motion.div
              key={c.title}
              initial={{ opacity: 0.001, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ ...SPRING, delay: idx * 0.05 }}
              className="rounded-3xl bg-[#EDF1F4]/75 border border-[#DDE5ED] p-6 space-y-3 hover:bg-white hover:shadow-md transition"
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-[#DDE5ED] text-[#176B50] text-xs font-bold flex items-center justify-center">
                {c.num || String(idx + 1).padStart(2, "0")}
              </div>
              <h3
                className="text-lg font-semibold text-[#1D1D1D]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {c.title}
              </h3>
              <p className="text-xs text-[#4D585F] leading-relaxed">{c.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Optional Dark Spotlight Card */}
      {data.spotlight && (
        <section className="py-8 px-4 sm:px-6 max-w-5xl mx-auto w-full">
          <div className="rounded-[28px] bg-[#0F3822] text-white p-7 sm:p-10 space-y-6 shadow-lg border border-[#1E5636]">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#C4EED0] text-[#072711] text-[10px] font-bold uppercase tracking-wider">
                {data.spotlight.kicker}
              </span>
              <h2
                className="text-2xl sm:text-3xl font-semibold"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {data.spotlight.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#DDF3E8] leading-relaxed">
                {data.spotlight.desc}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.spotlight.points.map((pt) => (
                <div
                  key={pt.title}
                  className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-1.5"
                >
                  <div className="text-sm font-semibold text-white">{pt.title}</div>
                  <p className="text-xs text-[#DDF3E8] leading-relaxed">{pt.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Optional Comparison Table */}
      {data.comparison && (
        <section className="py-12 px-4 sm:px-6 max-w-5xl mx-auto w-full">
          <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
            <h2
              className="text-2xl sm:text-3xl font-semibold text-[#1D1D1D]"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              {data.comparison.title}
            </h2>
            {data.comparison.subtitle && (
              <p className="text-xs sm:text-sm text-[#4D585F]">
                {data.comparison.subtitle}
              </p>
            )}
          </div>
          <div className="rounded-3xl border border-[#DDE5ED] overflow-hidden bg-white shadow-xs">
            <div className="grid grid-cols-3 bg-[#002D23] text-white text-xs font-bold px-5 py-3.5">
              <span>{data.comparison.headers[0]}</span>
              <span>{data.comparison.headers[1]}</span>
              <span>{data.comparison.headers[2]}</span>
            </div>
            {data.comparison.rows.map((r) => (
              <div
                key={r.label}
                className="grid grid-cols-3 text-xs px-5 py-3.5 border-t border-[#EDF1F4] items-center gap-2"
              >
                <span className="font-semibold text-[#1D1D1D]">{r.label}</span>
                <span className="font-semibold text-[#176B50] inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 shrink-0" /> {r.findine}
                </span>
                <span className="text-[#4D585F]">{r.legacy}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQs */}
      <section className="py-12 px-4 sm:px-6 max-w-4xl mx-auto w-full space-y-6">
        <h2
          className="text-2xl sm:text-3xl font-semibold text-center text-[#1D1D1D]"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          {data.faqs.title}
        </h2>
        <div className="space-y-3">
          {data.faqs.items.map((f) => (
            <div
              key={f.q}
              className="rounded-2xl bg-[#EDF1F4]/65 border border-[#DDE5ED] p-5 space-y-1.5"
            >
              <div className="text-sm font-semibold text-[#1D1D1D]">{f.q}</div>
              <p className="text-xs text-[#4D585F] leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Connected Modules */}
      <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto w-full space-y-5">
        <h3
          className="text-lg font-semibold text-[#1D1D1D]"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          {data.connectedTitle}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {data.connected.map((m) => (
            <Link
              key={m.title}
              href={m.href}
              className="rounded-2xl bg-[#EDF1F4]/65 border border-[#DDE5ED] p-4 hover:bg-white hover:shadow-sm transition space-y-1"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
                {m.kicker}
              </div>
              <div className="text-sm font-semibold text-[#1D1D1D]">{m.title} →</div>
              <p className="text-xs text-[#4D585F]">{m.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-12 px-4 sm:px-6 max-w-5xl mx-auto w-full">
        <div className="rounded-[28px] bg-[#0F3822] text-white p-8 sm:p-12 text-center space-y-4 shadow-lg border border-[#1E5636]">
          <h2
            className="text-3xl sm:text-4xl font-semibold"
            style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
          >
            {data.finalCta.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#C4EED0] max-w-xl mx-auto">
            {data.finalCta.subtitle}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href={data.finalCta.primary.href}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#C4EED0] text-[#072711] text-xs sm:text-sm font-semibold hover:bg-white transition"
            >
              {data.finalCta.primary.label} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href={data.finalCta.secondary.href}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 border border-white/25 text-white text-xs sm:text-sm font-semibold hover:bg-white/20 transition"
            >
              {data.finalCta.secondary.label}
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}

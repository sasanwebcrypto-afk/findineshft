"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Star } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const SAMPLE_CAFES = [
  { name: "Roast & Ember Bistro", city: "Bandra West, Mumbai", rating: "4.9", tag: "Specialty Coffee & Wood-Fired Kitchen", qr: "/qr/dn-104829-o1-t1-9f2a" },
  { name: "Saffron Crust Kitchen", city: "Indiranagar, Bengaluru", rating: "4.8", tag: "Artisanal Flatbreads & Craft Drinks", qr: "/qr/dn-104829-o1-t1-9f2a" },
  { name: "Greenhouse Bowl & Brew", city: "Koregaon Park, Pune", rating: "4.9", tag: "All-Day Brunch & Cold Brew", qr: "/qr/dn-104829-o1-t1-9f2a" },
];

export default function DiscoverCafesPage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center space-y-4">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#EBF5EF] text-[#176B50] text-xs font-bold uppercase tracking-wider">
            Findine Discover • Demo Showcase
          </span>
          <h1
            className="text-4xl sm:text-6xl font-semibold tracking-tight text-[#1D1D1D]"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Discover Cafes Powered by Findine
          </h1>
          <p className="text-sm sm:text-lg text-[#4D585F] max-w-2xl mx-auto">
            Explore how independent cafes and bistros use Findine QR menus, instant UPI ordering, and Review Greed rewards.
          </p>
        </section>
      </div>

      <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto w-full grid grid-cols-1 md:grid-cols-3 gap-6">
        {SAMPLE_CAFES.map((cafe) => (
          <div
            key={cafe.name}
            className="rounded-3xl bg-[#EDF1F4]/70 border border-[#DDE5ED] p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#176B50]">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {cafe.rating}
                </span>
                <span className="text-[11px] text-[#4D585F] inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {cafe.city}
                </span>
              </div>
              <h2
                className="text-xl font-semibold text-[#1D1D1D]"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                {cafe.name}
              </h2>
              <p className="text-xs text-[#4D585F]">{cafe.tag}</p>
            </div>
            <Link
              href={cafe.qr}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176B50] hover:underline"
            >
              Open Live QR Menu <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ))}
      </section>

      <PublicFooter />
    </div>
  );
}

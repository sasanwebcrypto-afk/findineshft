import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";
import { MASTER_SEO_KEYWORDS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Best Free POS Software in India for Cafes & Restaurants (2026)",
  description:
    "Compare the best free POS software in India. Findine (Findable) gives ₹0/month GST billing, QR table ordering, KDS, and 0%-fee YouPI-PG UPI with zero hardware lock-in.",
  keywords: MASTER_SEO_KEYWORDS,
};

export default function BestFreePosIndiaPage() {
  return <ProductModulePage data={SOLUTION_PAGES["best-free-pos-software-india"]} />;
}

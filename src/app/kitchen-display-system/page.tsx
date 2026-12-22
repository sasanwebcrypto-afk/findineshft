import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { MASTER_SEO_KEYWORDS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Free Kitchen Display System (KDS) & Paperless KOT Software",
  description:
    "Route POS, waiter, and QR orders straight to your kitchen screen with live prep timers, audio alerts, and 1-tap Order Ready SMS notifications.",
  keywords: MASTER_SEO_KEYWORDS,
};

export default function KitchenDisplaySystemPage() {
  return <ProductModulePage data={PRODUCT_PAGES["kitchen-display-system"]} />;
}

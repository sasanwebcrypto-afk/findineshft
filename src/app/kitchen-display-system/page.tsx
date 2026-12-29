import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/kitchen-display-system",
  title: "Free Kitchen Display System (KDS) & Paperless KOT Software",
  description:
    "Route POS, waiter, and QR orders straight to your kitchen screen with live prep timers, audio alerts, and 1-tap Order Ready SMS notifications.",
});

export default function KitchenDisplaySystemPage() {
  return <ProductModulePage data={PRODUCT_PAGES["kitchen-display-system"]} />;
}

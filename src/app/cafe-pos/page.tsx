import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/cafe-pos",
  title: "Free Cafe POS & Cloud Billing Software India (₹0/month)",
  description:
    "Fast 2-tap cafe POS billing, 58mm/80mm thermal GST receipts, offline resilience, and instant KDS routing for coffee shops & cafes on Findine (Findable).",
});

export default function CafePosPage() {
  return <ProductModulePage data={PRODUCT_PAGES["cafe-pos"]} />;
}

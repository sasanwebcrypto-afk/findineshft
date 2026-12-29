import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/free-restaurant-pos",
  title: "Free Restaurant POS Software India (₹0/month) — GST Billing & KDS",
  description:
    "Start using India's ₹0/month Free Restaurant POS software by Findine. Includes GST billing, Table QR ordering, Kitchen Display System (KDS), and inventory.",
});

export default function FreeRestaurantPosPage() {
  return <ProductModulePage data={SOLUTION_PAGES["free-restaurant-pos"]} />;
}

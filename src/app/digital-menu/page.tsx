import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/digital-menu",
  title: "Contactless Digital Menu & QR Menu Maker for Restaurants | Findine",
  description:
    "Create an interactive contactless digital menu with dish photos, veg/non-veg tags, descriptions, variants, and real-time out-of-stock sync.",
});

export default function DigitalMenuPage() {
  return <ProductModulePage data={PRODUCT_PAGES["digital-menu"]} />;
}

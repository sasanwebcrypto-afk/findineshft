import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/cafe-loyalty-program-software",
  title: "Cafe Loyalty Program & Restaurant CRM Coupons Software | Findine",
  description:
    "Grow repeat visits automatically with Findine CRM, loyalty points per order, promo coupons, and automated guest review rewards.",
});

export default function CafeLoyaltyPage() {
  return <ProductModulePage data={PRODUCT_PAGES["cafe-loyalty-program-software"]} />;
}

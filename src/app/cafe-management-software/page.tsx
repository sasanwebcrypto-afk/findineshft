import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/cafe-management-software",
  title: "Cafe Management Software India — Cloud POS, Recipes & Table QR",
  description:
    "Run your cafe, coffee bar, or bistro on Findine: ₹0/month cloud POS, instant KOTs, recipe auto-deduction, loyalty coupons, and owner SMS alerts.",
});

export default function CafeManagementPage() {
  return <ProductModulePage data={SOLUTION_PAGES["cafe-management-software"]} />;
}

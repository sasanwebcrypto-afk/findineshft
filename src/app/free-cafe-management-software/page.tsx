import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/free-cafe-management-software",
  title: "Free Cafe Management Software — ₹0/month POS, QR Menu & Stock",
  description:
    "All-in-one free cafe management software for coffee shops & bakeries: 2-tap billing, table QR menu ordering, recipe stock deduction, and 0%-fee UPI.",
});

export default function FreeCafeManagementPage() {
  return <ProductModulePage data={SOLUTION_PAGES["free-cafe-management-software"]} />;
}

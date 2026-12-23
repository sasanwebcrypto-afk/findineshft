import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";
import { MASTER_SEO_KEYWORDS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Findine QR Table Ordering System — Free Digital Menu & UPI Checkout",
  description:
    "Best QR table ordering system in India by Findine. Print table QR codes, accept instant YouPI-PG UPI payments, and route orders live to KDS at ₹0/month.",
  keywords: MASTER_SEO_KEYWORDS,
};

export default function QrTableOrderingPage() {
  return <ProductModulePage data={SOLUTION_PAGES["qr-table-ordering"]} />;
}

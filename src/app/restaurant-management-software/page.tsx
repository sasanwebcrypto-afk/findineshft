import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";
import { MASTER_SEO_KEYWORDS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Best Restaurant Management Software India — ₹0/month Cloud OS",
  description:
    "Complete restaurant management software by Findine (Findable): POS billing, multi-branch control, QR ordering, KDS, inventory, staff roles, and YouPI-PG UPI.",
  keywords: MASTER_SEO_KEYWORDS,
};

export default function RestaurantManagementPage() {
  return <ProductModulePage data={SOLUTION_PAGES["restaurant-management-software"]} />;
}

import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/restaurant-staff-management-software",
  title: "Restaurant Staff & Role Access Software + Waiter SMS Alerts | Findine",
  description:
    "Manage Owners, Managers, Cashiers, Waiters, and Chefs with strict role-based page access control and real-time Order Ready SMS notifications.",
});

export default function StaffManagementPage() {
  return <ProductModulePage data={PRODUCT_PAGES["restaurant-staff-management-software"]} />;
}

import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/restaurant-order-management-system",
  title: "Restaurant Order Management System — POS, QR & Live KDS | Findine",
  description:
    "Unify counter POS orders, waiter mobile orders, and guest Table QR orders into one live KDS and instant GST invoice stream at ₹0/month.",
});

export default function OrderManagementSystemPage() {
  return <ProductModulePage data={PRODUCT_PAGES["restaurant-order-management-system"]} />;
}

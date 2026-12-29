import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/ai-review-management-for-restaurants",
  title: "AI Google Review Management Software for Restaurants & Cafes | Findine",
  description:
    "Turn happy dine-in & QR guests into 5-star Google Maps reviews using automated SMS/email review requests and next-order discount rewards.",
});

export default function AiReviewManagementPage() {
  return <ProductModulePage data={PRODUCT_PAGES["ai-review-management-for-restaurants"]} />;
}

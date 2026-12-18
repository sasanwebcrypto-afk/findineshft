import React from "react";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";

export default function AiReviewManagementPage() {
  return <ProductModulePage data={PRODUCT_PAGES["ai-review-management-for-restaurants"]} />;
}

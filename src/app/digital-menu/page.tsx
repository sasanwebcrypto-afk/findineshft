import React from "react";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";

export default function DigitalMenuPage() {
  return <ProductModulePage data={PRODUCT_PAGES["digital-menu"]} />;
}

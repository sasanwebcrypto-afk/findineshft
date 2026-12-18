import React from "react";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";

export default function StaffManagementPage() {
  return <ProductModulePage data={PRODUCT_PAGES["restaurant-staff-management-software"]} />;
}

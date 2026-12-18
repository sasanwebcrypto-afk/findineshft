import React from "react";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";

export default function RestaurantManagementPage() {
  return <ProductModulePage data={SOLUTION_PAGES["restaurant-management-software"]} />;
}

import React from "react";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { SOLUTION_PAGES } from "@/data/solutionPagesData";

export default function QrTableOrderingPage() {
  return <ProductModulePage data={SOLUTION_PAGES["qr-table-ordering"]} />;
}

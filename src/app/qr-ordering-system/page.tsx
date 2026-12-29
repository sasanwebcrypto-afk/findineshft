import React from "react";
import type { Metadata } from "next";
import { ProductModulePage } from "@/components/marketing/ProductModulePage";
import { PRODUCT_PAGES } from "@/data/productPagesData";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/qr-ordering-system",
  title: "QR Table Ordering System & Contactless Digital Menu with 0% Fee UPI",
  description:
    "Let guests scan table QR codes, browse your live menu, and pay directly via YouPI-PG UPI (GPay, PhonePe, Paytm) with zero app downloads on Findine (Findable).",
});

export default function QrOrderingSystemPage() {
  return <ProductModulePage data={PRODUCT_PAGES["qr-ordering-system"]} />;
}

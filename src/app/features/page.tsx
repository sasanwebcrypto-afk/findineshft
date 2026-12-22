import type { Metadata } from "next";
import ProductOverviewPage from "@/app/product/page";
import { MASTER_SEO_KEYWORDS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "All 18+ Restaurant & Cafe Software Features (POS, QR Ordering, KDS, Inventory)",
  description:
    "Explore every feature of Findine (Findable): Cloud POS, QR table ordering, Kitchen Display System (KDS), multi-branch control, recipe inventory, waiter Android app, YouPI-PG 0%-fee UPI, and AI Google Reviews.",
  keywords: MASTER_SEO_KEYWORDS,
};

export default ProductOverviewPage;

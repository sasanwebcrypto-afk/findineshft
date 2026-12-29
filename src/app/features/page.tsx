import type { Metadata } from "next";
import ProductOverviewPage from "@/app/product/page";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/features",
  title: "All 18+ Restaurant & Cafe Software Features (POS, QR Ordering, KDS, Inventory)",
  description:
    "Explore every feature of Findine (Findable): Cloud POS, QR table ordering, Kitchen Display System (KDS), multi-branch control, recipe inventory, waiter mobile app, YouPI-PG 0%-fee UPI, and AI Google Reviews.",
});

export default ProductOverviewPage;

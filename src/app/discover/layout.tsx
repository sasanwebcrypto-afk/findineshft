import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/discover",
  title: "Discover Findine — Why Cafes & Restaurants Switch to Zero-Retainer POS",
  description:
    "Discover how Findine saves Indian cafes ₹18,000–₹60,000 per year while uniting contactless QR table ordering, KDS, and inventory.",
});

export default function DiscoverLayout({ children }: { children: React.ReactNode }) {
  return children;
}

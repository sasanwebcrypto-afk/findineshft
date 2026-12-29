import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/blog",
  title: "Findine Restaurant & Cafe Growth Blog — POS, QR & Google Review Guides",
  description:
    "Practical guides on reducing cafe POS costs to ₹0/month, increasing table turns with QR ordering, cutting food waste with recipes, and ranking #1 on Google Maps.",
});

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}

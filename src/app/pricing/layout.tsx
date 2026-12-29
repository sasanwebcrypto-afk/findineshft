import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/pricing",
  title: "Findine Pricing — ₹0/Month Forever + ₹1 Per Order Restaurant POS",
  description:
    "Transparent ₹0/month software pricing for cafes and restaurants in India. Includes POS, QR Ordering, KDS, Inventory, and YouPI-PG UPI for ₹1 per confirmed order.",
});

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}

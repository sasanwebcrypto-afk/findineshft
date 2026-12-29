import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/compare",
  title: "Compare Findine vs Petpooja, GoFrugal, SlickPOS & Restroworks (2026)",
  description:
    "See why Indian cafes and restaurants switch to Findine (₹0/month) over legacy POS systems charging ₹1,500–₹5,000/month with paid QR ordering & KDS add-ons.",
});

export default function CompareLayout({ children }: { children: React.ReactNode }) {
  return children;
}

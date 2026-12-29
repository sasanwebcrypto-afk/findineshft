import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/docs",
  title: "Findine Documentation — Setup Guide for POS, QR Ordering, KDS & UPI",
  description:
    "Step-by-step documentation for setting up Findine QR table ordering, KDS stations, GST taxes, recipe auto-deductions, and Fast2SMS staff alerts.",
});

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

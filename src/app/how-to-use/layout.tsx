import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/how-to-use",
  title: "How to Use Findine — 5-Minute Guide for Cafe & Restaurant Owners",
  description:
    "Learn how to launch Findine in 5 minutes: create your menu & recipes, download Table QR codes, connect YouPI-PG UPI, and manage live orders.",
});

export default function HowToUseLayout({ children }: { children: React.ReactNode }) {
  return children;
}

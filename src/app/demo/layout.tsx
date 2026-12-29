import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/demo",
  title: "Interactive Live Demo — Try Findine QR Ordering, POS & KDS",
  description:
    "Experience Findine's live POS counter, Kitchen Display System (KDS), Table QR ordering flow, and GST invoicing interactively in your browser.",
});

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children;
}

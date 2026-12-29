import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/product",
  title: "Findine Product Suite — QR Ordering, Cloud POS, KDS & Multi-Branch OS",
  description:
    "Explore the complete Findine restaurant operating system: QR table ordering, Cloud POS, Kitchen Display System, recipe inventory, CRM, and 0%-fee YouPI-PG UPI.",
});

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return children;
}

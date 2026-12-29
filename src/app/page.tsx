import type { Metadata } from "next";
import HomePageClient from "@/components/marketing/HomePageClient";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/",
  title: "Findine — #1 QR Ordering System & Free Restaurant POS Software (₹0/month)",
  description:
    "Findine (Findable) is India's #1 QR Ordering System and ₹0/month Restaurant & Cafe Management Software. Contactless QR table ordering, live KDS, Cloud POS, multi-branch control, and 0%-fee YouPI-PG UPI payments.",
});

export default function HomePage() {
  return <HomePageClient />;
}

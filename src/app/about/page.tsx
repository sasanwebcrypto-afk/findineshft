import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/about",
  title: "About Findine — ₹0/Month Restaurant & Cafe Operating System",
  description:
    "Findine (Findable) empowers Indian cafes and restaurants with ₹0/month Cloud POS, QR ordering, KDS, inventory, and 0%-fee YouPI-PG UPI payments.",
});

export default function AboutPage() {
  return (
    <MarketingSubpage
      eyebrow="About Findine"
      title="Built to replace fragmented, expensive restaurant software."
      description="Findine was engineered with one conviction: hospitality operators shouldn't pay ₹5,000/month in rigid software subscriptions just to take orders and manage stock."
      highlights={[
        { title: "Aligned Incentives", detail: "At ₹0/month + ₹1 per confirmed order, Findine only succeeds when your restaurant serves guests." },
        { title: "Operational Simplicity", detail: "Clean, fast interfaces designed for busy cashiers, chefs, and floor managers." },
        { title: "Full-Stack Reliability", detail: "Backed by PostgreSQL transactions, row-level organization isolation, and real-time sync." },
        { title: "India-First Compliance", detail: "Native CGST/SGST/IGST billing, UPI QR payments, and FSSAI/GSTIN support." },
      ]}
    />
  );
}

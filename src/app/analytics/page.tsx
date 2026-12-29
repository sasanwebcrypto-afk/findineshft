import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/analytics",
  title: "Restaurant Sales, GST & Revenue Analytics | Findine",
  description:
    "Monitor live intraday sales, POS vs QR channel breakdown, CGST/SGST summaries, best-selling dishes, and CSV/PDF reports in Findine.",
});

export default function AnalyticsMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="Analytics & Reports"
      title="Real-time revenue, GST, and margin intelligence."
      description="Track intraday sales, channel breakdowns, best-selling dishes, and export clean CSV or PDF reports for your accountant."
      highlights={[
        { title: "Channel Attribution", detail: "Compare POS, QR Ordering, Waiter, and Online revenue side by side." },
        { title: "GST Tax Summaries", detail: "Automatic CGST, SGST, and IGST breakdowns across all completed bills." },
        { title: "CSV & PDF Exports", detail: "One-click download for daily closing and monthly tax filing." },
        { title: "Inventory Valuation", detail: "Live stock valuation across every raw ingredient." },
      ]}
      ctaHref="/dashboard/analytics"
      ctaLabel="Open Analytics"
    />
  );
}

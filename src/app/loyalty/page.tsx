import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/loyalty",
  title: "Restaurant CRM, Loyalty Points & Guest Rewards | Findine",
  description:
    "Turn one-time QR & POS guests into repeat regulars with automatic loyalty points, campaign promo codes, and Google review rewards on Findine.",
});

export default function LoyaltyMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="CRM & Loyalty"
      title="Turn first-time diners into lifelong regulars."
      description="Automatically award loyalty points on completed orders, launch targeted promo coupons, and respond to guest reviews from one place."
      highlights={[
        { title: "Automatic Points Earning", detail: "Guests earn loyalty points on every completed order automatically." },
        { title: "Coupons & Combos", detail: "Run percentage or flat-rate promo codes with live checkout previews." },
        { title: "Guest Spend History", detail: "See visit counts, total spend, and VIP tags right inside POS." },
        { title: "Review Management", detail: "Collect ratings and reply directly from your dashboard." },
      ]}
      ctaHref="/dashboard/customers"
      ctaLabel="Open CRM & Loyalty"
    />
  );
}

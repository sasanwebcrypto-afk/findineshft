import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/qr-ordering",
  title: "Findine QR Ordering — Contactless Table QR Ordering & Digital Menu",
  description:
    "Launch contactless QR ordering for your cafe or restaurant with Findine. Guests scan table QR codes, order in seconds, and pay via 0%-fee YouPI-PG UPI.",
});

export default function QrOrderingMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="QR Ordering"
      title="Zero-app table QR ordering that guests actually love."
      description="Every dining table gets a unique QR code. Guests scan, browse your live menu, apply promo codes, and send orders straight to your kitchen."
      highlights={[
        { title: "Instant Table Attribution", detail: "Orders automatically tag the exact table number and floor." },
        { title: "Clean Guest Bills", detail: "Findine never hides platform fees on your customers' food bills." },
        { title: "Promo & Loyalty Integration", detail: "Apply coupon codes cleanly with live GST breakdown." },
        { title: "Quick UPI Checkout", detail: "Instant dynamic UPI payment QR or pay at counter." },
      ]}
      ctaHref="/demo"
      ctaLabel="Try Live QR Ordering"
    />
  );
}

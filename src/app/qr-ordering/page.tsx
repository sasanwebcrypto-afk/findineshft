import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { MASTER_SEO_KEYWORDS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Findine QR Ordering — Contactless Table QR Ordering & Digital Menu",
  description:
    "Launch contactless QR ordering for your cafe or restaurant with Findine. Guests scan table QR codes, order in seconds, and pay via 0%-fee YouPI-PG UPI.",
  keywords: MASTER_SEO_KEYWORDS,
};

export default function QrOrderingMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="QR Ordering"
      title="Zero-app table QR ordering that guests actually love."
      description="Every dining table gets a unique QR code. Guests scan, browse your live menu, apply promo codes, and send orders straight to your kitchen."
      highlights={[
        { title: "Instant Table Attribution", detail: "Orders automatically tag the exact table number and floor." },
        { title: "Clean Guest Bills", detail: "Findine never hides platform fees on your customers' food bills." },
        { title: "Real-Time Kitchen Sync", detail: "QR orders appear immediately in both Orders and the KDS queue." },
        { title: "Printable Table QRs", detail: "Download or print QR tent cards directly from Table Management." },
      ]}
      ctaHref="/qr/table-1-bandra"
      ctaLabel="Try Live QR Menu"
    />
  );
}

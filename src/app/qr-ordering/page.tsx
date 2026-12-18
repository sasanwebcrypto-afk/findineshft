import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";

export default function QrOrderingMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="QR Ordering"
      title="Zero-app table QR ordering that guests actually love."
      description="Every dining table gets a unique QR code. Guests scan, browse your live menu, apply promo codes, and send orders straight to your kitchen."
      highlights={[
        { title: "Instant Table Attribution", detail: "Orders automatically tag the exact table number and floor." },
        { title: "Clean Guest Bills", detail: "DINEOS never hides platform fees on your customers' food bills." },
        { title: "Real-Time Kitchen Sync", detail: "QR orders appear immediately in both Orders and the KDS queue." },
        { title: "Printable Table QRs", detail: "Download or print QR tent cards directly from Table Management." },
      ]}
      ctaHref="/qr/table-1-bandra"
      ctaLabel="Try Live QR Menu"
    />
  );
}

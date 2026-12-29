import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/pos",
  title: "Cloud POS Terminal — Fast Restaurant & Cafe Billing | Findine",
  description:
    "Touch-friendly Cloud POS built for peak rush: variants, add-ons, hold/resume, split bills, dynamic YouPI-PG UPI QR, and 58mm/80mm GST thermal printing.",
});

export default function PosSoftwarePage() {
  return (
    <MarketingSubpage
      eyebrow="POS Terminal"
      title="Fast, touch-friendly restaurant POS built for peak rush."
      description="Categories on the left, visual products in the center, and smart cart checkout on the right — complete with variants, add-ons, hold/resume, split bills, and 58mm/80mm thermal printing."
      highlights={[
        { title: "Dine-In, Takeaway & Delivery", detail: "Assign tables, attach loyalty customers, and apply coupon codes in one tap." },
        { title: "Dynamic UPI, Cash & Card", detail: "Generate instant UPI QR codes per bill and print GST-compliant invoices." },
        { title: "Hold & Resume Tickets", detail: "Park open tabs during rush hour and resume them without losing modifiers." },
        { title: "CGST, SGST & IGST Ready", detail: "Supports tax-inclusive and tax-exclusive menu pricing with HSN/SAC codes." },
      ]}
      ctaHref="/dashboard/pos"
      ctaLabel="Open Live POS"
    />
  );
}

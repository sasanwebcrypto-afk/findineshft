import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/kds",
  title: "Live Kitchen Display System (KDS) & Station KOT Routing | Findine",
  description:
    "Replace noisy paper printers with Findine live Kitchen Display System (KDS): color-coded tickets, prep timers, and instant waiter Ready alerts.",
});

export default function KdsMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="Kitchen Display System"
      title="Paperless kitchen orchestration with live prep timers."
      description="Route POS and QR tickets to your kitchen stations in real time, track prep times, and mark dishes ready with one tap."
      highlights={[
        { title: "Live Ticket Cards", detail: "See table number, order source, modifiers, and special kitchen notes clearly." },
        { title: "One-Tap Status Flow", detail: "Move tickets from To Make → Preparing → Ready to Serve instantaneously." },
        { title: "KOT Printing Included", detail: "Print thermal KOTs alongside digital KDS screens whenever needed." },
        { title: "Zero Lost Orders", detail: "Synchronized directly with your central order engine." },
      ]}
      ctaHref="/dashboard/kds"
      ctaLabel="Open Live KDS"
    />
  );
}

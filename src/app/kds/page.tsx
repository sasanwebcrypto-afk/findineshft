import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";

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

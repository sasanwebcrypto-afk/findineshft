import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/help",
  title: "Findine Help Center — POS, Thermal Printers, Table QR & GST Guides",
  description:
    "Operational guides and setup playbooks for Findine POS, 58mm/80mm thermal printers, Table QR generation, recipes, and ₹1/order billing.",
});

export default function HelpCenterPage() {
  return (
    <MarketingSubpage
      eyebrow="Help Center"
      title="Guides & operational playbooks for Findine."
      description="Everything you need to configure your POS terminal, thermal printers, GST rates, table QR codes, and recipe auto-deductions."
      highlights={[
        { title: "1. 12-Step Onboarding", detail: "Complete your restaurant profile, GSTIN, menu, and table QRs via the guided setup wizard." },
        { title: "2. Thermal Printer Setup", detail: "Choose 58mm or 80mm roll width in Settings and use browser print for instant KOTs and receipts." },
        { title: "3. Recipe Stock Sync", detail: "Link ingredients to menu items under Menu → Ingredients to enable automatic stock deduction." },
        { title: "4. ₹1 Billing Ledger", detail: "Track every confirmed order's ₹1 fee and settle balances transparently under Wallet & Billing." },
      ]}
      ctaHref="/onboarding"
      ctaLabel="Open Setup Wizard"
    />
  );
}

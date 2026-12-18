import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";

export default function HelpCenterPage() {
  return (
    <MarketingSubpage
      eyebrow="Help Center"
      title="Guides & operational playbooks for DINEOS."
      description="Everything you need to configure your POS terminal, thermal printers, GST rates, table QR codes, and recipe auto-deductions."
      highlights={[
        { title: "1. 12-Step Onboarding", detail: "Complete your restaurant profile, GSTIN, menu, and table QRs via the guided setup wizard." },
        { title: "2. Thermal Printer Setup", detail: "Choose 58mm or 80mm roll width in Settings and use browser print for instant KOTs and receipts." },
        { title: "3. Recipe Stock Sync", detail: "Link ingredients to menu items under Menu → Ingredients to enable automatic stock deduction." },
        { title: "4. ₹1 Billing Ledger", detail: "Track every completed order's ₹1 fee and settle balances transparently under Usage & Billing." },
      ]}
      ctaHref="/onboarding"
      ctaLabel="Open Setup Wizard"
    />
  );
}

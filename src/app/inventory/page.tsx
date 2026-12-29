import type { Metadata } from "next";
import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/inventory",
  title: "Restaurant Inventory & Recipe Auto-Deduction Software | Findine",
  description:
    "Link recipes to raw materials, auto-deduct stock on completed orders, manage supplier POs, and trigger <3-serving owner alerts with Findine.",
});

export default function InventoryMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="Inventory & Recipes"
      title="Know your exact stock and food cost on every plate."
      description="Link raw ingredients to menu items, track supplier purchase orders, and receive automatic low-stock alerts before you run out."
      highlights={[
        { title: "Automatic Order Deductions", detail: "Completing an order deducts linked recipe quantities from stock." },
        { title: "Suppliers & Purchase Orders", detail: "Create POs and receive deliveries directly into your stock ledger." },
        { title: "Low-Stock Thresholds", detail: "Instant alerts when critical ingredients drop below minimum levels." },
        { title: "Recipe Costing", detail: "Compare dish selling price against real-time ingredient cost." },
      ]}
      ctaHref="/dashboard/inventory"
      ctaLabel="Open Inventory"
    />
  );
}

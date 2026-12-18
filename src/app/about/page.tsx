import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";

export default function AboutPage() {
  return (
    <MarketingSubpage
      eyebrow="About DINEOS"
      title="Built to replace fragmented, expensive restaurant software."
      description="DINEOS was engineered with one conviction: hospitality operators shouldn't pay ₹5,000/month in rigid software subscriptions just to take orders and manage stock."
      highlights={[
        { title: "Aligned Incentives", detail: "At ₹0/month + ₹1 per completed order, DINEOS only succeeds when your restaurant serves guests." },
        { title: "Operational Simplicity", detail: "Clean, fast interfaces designed for busy cashiers, chefs, and floor managers." },
        { title: "Full-Stack Reliability", detail: "Backed by PostgreSQL transactions, row-level organization isolation, and real-time sync." },
        { title: "India-First Compliance", detail: "Native CGST/SGST/IGST billing, UPI QR payments, and FSSAI/GSTIN support." },
      ]}
    />
  );
}

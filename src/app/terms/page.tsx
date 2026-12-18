import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

export default function TermsPage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-4">
        <span className="inline-block px-3.5 py-1 rounded-full bg-[#EDF1F4] text-xs font-semibold">
          Legal
        </span>
        <h1
          className="text-4xl font-semibold"
          style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
        >
          Terms and Conditions
        </h1>
        <p className="text-sm text-[#4D585F] leading-relaxed">
          Findine operates on a ₹0/month subscription model with a ₹1.00 platform usage fee per eligible order. Cancelled, held, or abandoned orders incur ₹0.00. Duplicate completion events are prevented via idempotency keys.
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}

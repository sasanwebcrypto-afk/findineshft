import type { Metadata } from "next";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/privacy",
  title: "Privacy Policy | Findine Restaurant & Cafe Software",
  description:
    "Findine enforces multi-tenant workspace isolation so your sales, guest contacts, and recipes remain private and never sold or shared.",
});

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>
        <p className="text-sm text-[#4D585F] leading-relaxed">
          Findine enforces strict multi-tenant organization isolation using PostgreSQL Row-Level Security (RLS) and unique workspace codes. Restaurant sales, customer contact details, and inventory records belong exclusively to your organization and are never shared or sold to third parties.
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}

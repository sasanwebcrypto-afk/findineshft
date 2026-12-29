import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  path: "/contact",
  title: "Contact Findine Support & Onboarding — Restaurant Software India",
  description:
    "Contact Findine for live onboarding, thermal printer pairing, multi-branch rollout, or YouPI-PG UPI setup support for your restaurant or cafe.",
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}

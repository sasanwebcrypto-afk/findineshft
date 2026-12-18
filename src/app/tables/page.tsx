import { MarketingSubpage } from "@/components/marketing/MarketingSubpage";

export default function TablesMarketingPage() {
  return (
    <MarketingSubpage
      eyebrow="Table Management"
      title="Visual floor control from seating to settlement."
      description="Track Available, Occupied, Reserved, and Cleaning tables across floors, and generate unique QR codes for every seat."
      highlights={[
        { title: "Multi-Floor Support", detail: "Organize Main Floor, Patio, Mezzanine, and Rooftop sections." },
        { title: "Live Occupancy Sync", detail: "Tables automatically mark Occupied on dine-in orders and free up on completion." },
        { title: "Capacity Tracking", detail: "See seat counts and active orders at a glance." },
        { title: "Instant QR Generation", detail: "Create a table and get its scannable QR code immediately." },
      ]}
      ctaHref="/dashboard/tables"
      ctaLabel="Open Floor Planner"
    />
  );
}

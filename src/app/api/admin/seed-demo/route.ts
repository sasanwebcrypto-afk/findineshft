import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, logAuditEvent, requireAdminAuth } from "@/lib/adminAuth";
import { upsertAdminTenantDb } from "@/lib/tenantAdminStore";
import { upsertApplicationDb, upsertCampaignDb, upsertSupportTicketDb } from "@/lib/adminStore";
import { invalidateCache } from "@/lib/fastCache";

/**
 * DEVELOPMENT-ONLY demo data seeder.
 * Blocked in production builds; every seeded record is tagged is_demo: true
 * so it can never be mixed with real production financial records.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { ok: false, error: "Demo seeding is disabled in production." },
      { status: 403 }
    );
  }
  const auth = await requireAdminAuth(req, "settings:manage");
  if (!auth.ok) return auth.response;

  const now = new Date().toISOString();
  const sampleTenants = [
    {
      id: "demo-org-1",
      tenant_code: "DEMO-1001",
      restaurant_name: "[DEMO] Brew & Hearth Cafe",
      owner_name: "Demo Owner 1",
      email: "demo1@example.test",
      city: "Surat",
      state_name: "Gujarat",
      acquisition_channel: "instagram",
      is_demo: true,
      is_verified: true,
    },
    {
      id: "demo-org-2",
      tenant_code: "DEMO-1002",
      restaurant_name: "[DEMO] Spice Courtyard",
      owner_name: "Demo Owner 2",
      email: "demo2@example.test",
      city: "Mumbai",
      state_name: "Maharashtra",
      acquisition_channel: "referral",
      is_demo: true,
      is_verified: false,
    },
  ];

  for (const t of sampleTenants) {
    await upsertAdminTenantDb(t);
  }

  await upsertApplicationDb({
    id: "demo-app-1",
    restaurant_name: "[DEMO] Crust & Crumb Bakery",
    owner_name: "Demo Applicant",
    email: "demo-app@example.test",
    city: "Ahmedabad",
    state_name: "Gujarat",
    business_category: "Bakery",
    outlets_requested: 2,
    acquisition_channel: "organic",
    status: "pending",
    is_demo: true,
    created_at: now,
    updated_at: now,
  });

  await upsertSupportTicketDb({
    id: "demo-tkt-1",
    ticket_number: "TKT-DEMO01",
    tenant_code: "DEMO-1001",
    restaurant_name: "[DEMO] Brew & Hearth Cafe",
    contact_name: "Demo Owner 1",
    contact_email: "demo1@example.test",
    subject: "[DEMO] Printer Alignment Help",
    description: "Sample development-only support ticket.",
    category: "hardware",
    priority: "medium",
    status: "open",
    internal_notes: [],
    messages: [],
    source: "admin",
    is_demo: true,
    created_at: now,
    updated_at: now,
  });

  await upsertCampaignDb({
    id: "demo-cmp-1",
    name: "[DEMO] Gujarat Cafe Reels",
    channel: "instagram",
    city: "Surat",
    referral_code: "DEMOSURAT",
    spend_inr: 5000,
    visitors: 1200,
    demos: 45,
    signups: 12,
    activated: 8,
    status: "active",
    created_at: now,
    updated_at: now,
  });

  invalidateCache("admin:platform-snapshot", true);

  await logAuditEvent({
    admin_id: auth.session.sub,
    admin_email: auth.session.email,
    admin_role: auth.session.role,
    action: "seed_demo_data",
    target_entity: "system",
    ip_address: getRequestIp(req),
  });

  return NextResponse.json({ ok: true, message: "Development demo data seeded (is_demo: true)." });
}

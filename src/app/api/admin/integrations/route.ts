import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "integrations:read");
  if (!auth.ok) return auth.response;

  const snap = await buildPlatformSnapshot();

  // Strictly report boolean configuration status — NEVER expose secret values!
  const integrations = [
    {
      key: "supabase",
      name: "Supabase PostgreSQL & Realtime",
      category: "Database",
      configured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
      ),
      status: snap.db_healthy ? "connected" : "error",
      detail: snap.db_healthy
        ? `Healthy (${snap.db_latency_ms}ms latency)`
        : "Unable to verify DB ping",
    },
    {
      key: "fast2sms",
      name: "Fast2SMS India Gateway",
      category: "SMS",
      configured: Boolean(process.env.FAST2SMS_API_KEY),
      status: process.env.FAST2SMS_API_KEY ? "connected" : "missing_key",
      detail: process.env.FAST2SMS_API_KEY
        ? "Server API key configured for waiter & owner alerts"
        : "Add FAST2SMS_API_KEY in Vercel env vars for live SMS delivery",
    },
    {
      key: "twilio",
      name: "Twilio SMS Fallback",
      category: "SMS",
      configured: Boolean(
        process.env.TWILIO_ACCOUNT_SID &&
          process.env.TWILIO_AUTH_TOKEN &&
          process.env.TWILIO_FROM_NUMBER
      ),
      status: process.env.TWILIO_ACCOUNT_SID ? "connected" : "optional",
      detail: process.env.TWILIO_ACCOUNT_SID
        ? "Twilio secondary SMS gateway ready"
        : "Optional fallback when Fast2SMS is not used",
    },
    {
      key: "smtp",
      name: "Gmail / Custom SMTP",
      category: "Email",
      configured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
      status:
        process.env.SMTP_USER && process.env.SMTP_PASS ? "connected" : "missing_key",
      detail: `Configured sender: ${snap.settings.email_sender}`,
    },
    {
      key: "brevo",
      name: "Brevo Transactional Email",
      category: "Email",
      configured: Boolean(process.env.BREVO_API_KEY),
      status: process.env.BREVO_API_KEY ? "connected" : "optional",
      detail: process.env.BREVO_API_KEY ? "Active" : "Optional backup email provider",
    },
    {
      key: "resend",
      name: "Resend Email API",
      category: "Email",
      configured: Boolean(process.env.RESEND_API_KEY),
      status: process.env.RESEND_API_KEY ? "connected" : "optional",
      detail: process.env.RESEND_API_KEY ? "Configured" : "Optional backup email provider",
    },
    {
      key: "google_places",
      name: "Google Places & Reviews API",
      category: "Reviews",
      configured: Boolean(process.env.GOOGLE_PLACES_API_KEY),
      status: process.env.GOOGLE_PLACES_API_KEY ? "connected" : "missing_key",
      detail: `${snap.restaurants.filter((r) => r.google_connected).length} restaurant(s) connected`,
    },
    {
      key: "youpi_pg",
      name: "YouPI-PG Direct UPI Connector",
      category: "Payments",
      configured: snap.paymentConfigs.some((p) => p.enabled),
      status: snap.paymentConfigs.some((p) => p.enabled) ? "connected" : "idle",
      detail: `${snap.paymentConfigs.filter((p) => p.enabled).length} merchant UPI VPA(s) active`,
    },
  ];

  return NextResponse.json({
    ok: true,
    integrations,
    merchant_upi_configs: snap.paymentConfigs,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, logAuditEvent, requireAdminAuth } from "@/lib/adminAuth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  listSmsLogsDb,
  listSystemEventsDb,
  resolveSystemEventDb,
  getPlatformSettingsDb,
} from "@/lib/adminStore";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "system:read");
  if (!auth.ok) return auth.response;

  const t0 = Date.now();
  const sb = getSupabaseAdmin();
  let dbConnected = false;
  let dbLatencyMs = 0;
  let dbError = "";

  const requiredAdminTables = [
    "findine_admin_users",
    "findine_admin_audit_logs",
    "findine_admin_platform_settings",
    "findine_admin_billing_adjustments",
    "findine_admin_applications",
    "findine_admin_support_tickets",
    "findine_admin_feature_events",
    "findine_admin_sms_logs",
    "findine_admin_system_events",
    "findine_admin_campaigns",
    "findine_admin_notifications",
    "findine_admin_login_attempts",
  ];
  let missingAdminTables: string[] = [];

  if (sb) {
    try {
      const { error } = await sb
        .from("findine_admin_tenants")
        .select("id")
        .limit(1);
      dbLatencyMs = Date.now() - t0;
      if (error) {
        dbConnected = false;
        dbError = error.message;
      } else {
        dbConnected = true;
        const checks = await Promise.all(
          requiredAdminTables.map(async (t) => {
            const r = await sb.from(t).select("*").limit(1);
            return r.error ? t : null;
          })
        );
        missingAdminTables = checks.filter((t): t is string => Boolean(t));
      }
    } catch (err) {
      dbLatencyMs = Date.now() - t0;
      dbConnected = false;
      dbError = err instanceof Error ? err.message : "DB ping error";
    }
  } else {
    dbError = "SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL not configured";
  }

  const [events, smsLogs, settings] = await Promise.all([
    listSystemEventsDb(200),
    listSmsLogsDb(100),
    getPlatformSettingsDb(),
  ]);

  const smsFailed = smsLogs.filter((s) => s.status === "failed").length;
  const unresolvedCritical = events.filter((e) => !e.resolved && e.severity === "critical").length;
  const unresolvedHigh = events.filter((e) => !e.resolved && e.severity === "high").length;
  const failedLogins24h = events.filter(
    (e) =>
      e.event_type === "failed_login" &&
      Date.now() - Date.parse(e.created_at) <= 86_400_000
  ).length;
  const latencies = events
    .map((e) => e.latency_ms)
    .filter((v): v is number => typeof v === "number" && v >= 0);
  const avgEventLatency =
    latencies.length > 0
      ? Math.round(latencies.reduce((s, v) => s + v, 0) / latencies.length)
      : dbLatencyMs;

  return NextResponse.json({
    ok: true,
    checked_at: new Date().toISOString(),
    maintenance_mode: settings.maintenance_mode,
    services: [
      {
        key: "database",
        name: "Supabase PostgreSQL",
        status: !dbConnected
          ? "down"
          : missingAdminTables.length > 0 || dbLatencyMs > 1200
          ? "degraded"
          : "operational",
        latency_ms: dbLatencyMs,
        detail: !dbConnected
          ? dbError
          : missingAdminTables.length > 0
          ? `Connected (${dbLatencyMs}ms), missing migration tables: ${missingAdminTables.length} (run 20261230_super_admin.sql)`
          : `Query responded in ${dbLatencyMs}ms (all admin tables ready)`,
      },
      {
        key: "sms_gateway",
        name: "SMS Gateway (Fast2SMS / Twilio)",
        status: process.env.FAST2SMS_API_KEY || process.env.TWILIO_ACCOUNT_SID
          ? smsFailed > 5
            ? "degraded"
            : "operational"
          : "unconfigured",
        latency_ms: null,
        detail: process.env.FAST2SMS_API_KEY
          ? `Fast2SMS active (${smsFailed} failed in recent logs)`
          : process.env.TWILIO_ACCOUNT_SID
          ? `Twilio active (${smsFailed} failed in recent logs)`
          : "No server SMS API key set",
      },
      {
        key: "email_service",
        name: "Transactional Email (SMTP / Brevo / Resend)",
        status:
          (process.env.SMTP_USER && process.env.SMTP_PASS) ||
          process.env.BREVO_API_KEY ||
          process.env.RESEND_API_KEY
            ? "operational"
            : "unconfigured",
        latency_ms: null,
        detail: process.env.SMTP_USER
          ? `SMTP configured (${settings.email_sender})`
          : process.env.BREVO_API_KEY
          ? "Brevo API active"
          : process.env.RESEND_API_KEY
          ? "Resend API active"
          : "No email provider key set",
      },
      {
        key: "google_places",
        name: "Google Places Reviews API",
        status: process.env.GOOGLE_PLACES_API_KEY ? "operational" : "unconfigured",
        latency_ms: null,
        detail: process.env.GOOGLE_PLACES_API_KEY
          ? "Live Places review sync configured"
          : "Using manual review links until GOOGLE_PLACES_API_KEY is added",
      },
      {
        key: "admin_auth",
        name: "Admin Auth & RBAC",
        status: "operational",
        latency_ms: null,
        detail: `${failedLogins24h} failed login attempt(s) in last 24h`,
      },
      {
        key: "runtime",
        name: "API Server Runtime",
        status: unresolvedCritical > 0 ? "degraded" : "operational",
        latency_ms: avgEventLatency,
        detail: `Node ${process.version} • ${events.filter((e) => !e.resolved).length} open event(s)`,
      },
    ],
    metrics: {
      db_latency_ms: dbLatencyMs,
      avg_event_latency_ms: avgEventLatency,
      unresolved_critical: unresolvedCritical,
      unresolved_high: unresolvedHigh,
      failed_logins_24h: failedLogins24h,
      sms_failures_recent: smsFailed,
      total_events: events.length,
    },
    events,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminAuth(req, "settings:manage");
  if (!auth.ok) return auth.response;
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id) {
    return NextResponse.json({ ok: false, error: "id is required." }, { status: 400 });
  }
  await resolveSystemEventDb(id);
  await logAuditEvent({
    admin_id: auth.session.sub,
    admin_email: auth.session.email,
    admin_role: auth.session.role,
    action: "system_event_resolve",
    target_entity: "system_event",
    target_id: id,
    ip_address: getRequestIp(req),
  });
  return NextResponse.json({ ok: true });
}

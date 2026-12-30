import { NextRequest, NextResponse } from "next/server";
import { listAuditLogsDb, requireAdminAuth } from "@/lib/adminAuth";
import { getPlatformSettingsDb, listSystemEventsDb } from "@/lib/adminStore";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "security:read");
  if (!auth.ok) return auth.response;

  const [settings, audits, sysEvents] = await Promise.all([
    getPlatformSettingsDb(),
    listAuditLogsDb(300),
    listSystemEventsDb(300),
  ]);

  const failedLogins = audits.filter((a) => a.action === "admin_login" && a.result === "failure");
  const deniedActions = audits.filter((a) => a.result === "denied");
  const rateLimits = sysEvents.filter((e) => e.event_type === "rate_limited");
  const successfulLogins = audits.filter((a) => a.action === "admin_login" && a.result === "success");

  return NextResponse.json({
    ok: true,
    policies: {
      session_timeout_hours: settings.session_timeout_hours,
      max_failed_logins: settings.max_failed_logins,
      lockout_minutes: settings.lockout_minutes,
      require_2fa_for_super_admin: settings.require_2fa_for_super_admin,
      cookie_flags: "HttpOnly • SameSite=Lax • HMAC-SHA256 Signed",
      password_hashing: "scrypt (salted 64-byte) + timingSafeEqual",
      env_secrets_isolated: Boolean(process.env.FINDINE_ADMIN_SESSION_SECRET),
      hardcoded_credentials: false,
    },
    summary: {
      failed_logins: failedLogins.length,
      denied_actions: deniedActions.length,
      rate_limit_blocks: rateLimits.length,
      successful_logins: successfulLogins.length,
    },
    recent_failed_logins: failedLogins.slice(0, 40),
    recent_denied: deniedActions.slice(0, 40),
    recent_rate_limits: rateLimits.slice(0, 40),
  });
}

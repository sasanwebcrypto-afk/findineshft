import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, signAdminSession } from "@/lib/adminSession";
import {
  authenticateAdminCredentials,
  checkAdminLoginRateLimit,
  clearAdminLoginAttempts,
  getAdminSessionFromRequest,
  getRequestIp,
  logAuditEvent,
  recordAdminLoginFailure,
} from "@/lib/adminAuth";
import { resolveEffectivePermissions } from "@/lib/adminTypes";
import { getPlatformSettingsDb, recordSystemEvent } from "@/lib/adminStore";

export async function GET(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ ok: false, isAdmin: false }, { status: 401 });
  }
  return NextResponse.json({
    ok: true,
    isAdmin: true,
    id: session.sub,
    email: session.email,
    name: session.name,
    role: session.role,
    permissions: session.permissions,
    exp: session.exp,
  });
}

export async function POST(req: NextRequest) {
  const ip = getRequestIp(req);
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    const cleanEmail = email?.trim().toLowerCase() || "";
    if (!cleanEmail || !password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const settings = await getPlatformSettingsDb();
    const rateKey = `admin_login:${ip}:${cleanEmail}`;
    const limit = await checkAdminLoginRateLimit(
      rateKey,
      settings.max_failed_logins || 5,
      settings.lockout_minutes || 15
    );
    if (!limit.allowed) {
      await recordSystemEvent({
        service: "admin_auth",
        severity: "high",
        event_type: "rate_limited",
        message: `Admin login locked out for ${cleanEmail} from ${ip}`,
        status_code: 429,
        ip_address: ip,
      });
      return NextResponse.json(
        {
          ok: false,
          error: `Too many failed attempts. Try again in ${Math.ceil(
            limit.retryAfterSec / 60
          )} minute(s).`,
        },
        { status: 429 }
      );
    }

    const user = await authenticateAdminCredentials(cleanEmail, password, ip);
    if (!user) {
      await recordAdminLoginFailure(
        rateKey,
        settings.max_failed_logins || 5,
        settings.lockout_minutes || 15
      );
      await recordSystemEvent({
        service: "admin_auth",
        severity: "medium",
        event_type: "failed_login",
        message: `Failed admin sign-in attempt for ${cleanEmail}`,
        status_code: 401,
        ip_address: ip,
      });
      await logAuditEvent({
        admin_id: "anonymous",
        admin_email: cleanEmail,
        admin_role: "unknown",
        action: "admin_login",
        target_entity: "admin_session",
        ip_address: ip,
        result: "failure",
        reason: "Invalid credentials or inactive admin user",
      });
      return NextResponse.json(
        { ok: false, error: "Invalid administrator email or password." },
        { status: 401 }
      );
    }

    await clearAdminLoginAttempts(rateKey);
    const permissions = resolveEffectivePermissions(user.role, user.permissions);
    const ttlHours = settings.session_timeout_hours || 24;
    const token = await signAdminSession(
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        permissions,
        tv: user.token_version || 1,
      },
      ttlHours
    );

    await logAuditEvent({
      admin_id: user.id,
      admin_email: user.email,
      admin_role: user.role,
      action: "admin_login",
      target_entity: "admin_session",
      target_id: user.id,
      ip_address: ip,
      result: "success",
    });

    const res = NextResponse.json({
      ok: true,
      admin: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        permissions,
      },
    });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ttlHours * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Authentication failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (session) {
    await logAuditEvent({
      admin_id: session.sub,
      admin_email: session.email,
      admin_role: session.role,
      action: "admin_logout",
      target_entity: "admin_session",
      target_id: session.sub,
      ip_address: getRequestIp(req),
      result: "success",
    });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

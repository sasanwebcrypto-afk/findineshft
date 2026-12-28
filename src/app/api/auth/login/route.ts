import { NextRequest, NextResponse } from "next/server";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";
import { listAdminTenantsDb } from "@/lib/tenantAdminStore";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/sessionCookie";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  const tenants = await listAdminTenantsDb();
  const blocked = tenants.some(
    (t) => t.email.toLowerCase() === session.email.toLowerCase() && t.blocked
  );
  if (blocked) {
    return NextResponse.json({ authenticated: false, blocked: true }, { status: 403 });
  }
  return NextResponse.json({ authenticated: true, session });
}

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const tenants = await listAdminTenantsDb();
    const blockedTenant = tenants.find(
      (t) => t.email.toLowerCase() === cleanEmail && t.blocked
    );
    if (blockedTenant) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Your account has been blocked by Findine Admin. Contact support at 7359399121.",
        },
        { status: 403 }
      );
    }

    const rec = await getAccountDb(cleanEmail);
    if (rec) {
      if (!rec.verified) {
        return NextResponse.json(
          { ok: false, error: "Please verify your email address before logging in." },
          { status: 403 }
        );
      }
      if (rec.passwordHash !== hashPassword(password)) {
        return NextResponse.json(
          { ok: false, error: "Incorrect email or password." },
          { status: 401 }
        );
      }

      let resolvedTenantCode = rec.tenant_code || "";
      let resolvedOrgId = rec.org_id || "";
      let resolvedRestName = rec.restName;
      let resolvedRole = rec.role || "owner";

      // If staff/waiter account is missing tenant_code, match against workspace staff list
      if (!resolvedTenantCode) {
        const sb = getSupabaseAdmin();
        if (sb) {
          try {
            const { data: rows } = await sb
              .from("findine_tenant_states")
              .select("tenant_code, state");
            if (Array.isArray(rows)) {
              for (const row of rows) {
                const st = row?.state as {
                  org?: { id?: string; name?: string; tenant_code?: string };
                  staff?: { email?: string; role?: string }[];
                } | null;
                const matched = st?.staff?.find(
                  (m) => m?.email?.trim().toLowerCase() === cleanEmail
                );
                if (matched) {
                  resolvedTenantCode = String(
                    st?.org?.tenant_code || row.tenant_code || ""
                  ).toUpperCase();
                  resolvedOrgId = String(st?.org?.id || "");
                  resolvedRestName = st?.org?.name || resolvedRestName;
                  resolvedRole = matched.role || resolvedRole;
                  await upsertAccountDb({
                    ...rec,
                    tenant_code: resolvedTenantCode,
                    org_id: resolvedOrgId,
                    restName: resolvedRestName,
                    role: resolvedRole,
                  });
                  break;
                }
              }
            }
          } catch {
            // ignore lookup fallback errors
          }
        }
      }

      const token = await signSessionToken({
        email: rec.email,
        tenant_code: resolvedTenantCode,
        role: resolvedRole,
      });

      const res = NextResponse.json({
        ok: true,
        account: {
          email: rec.email,
          ownerName: rec.ownerName,
          restName: resolvedRestName,
          role: resolvedRole,
          city: rec.city || "",
          phone: rec.phone || "",
          org_id: resolvedOrgId,
          tenant_code: resolvedTenantCode,
        },
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    return NextResponse.json(
      { ok: false, error: "No account found for this email. Please sign up first." },
      { status: 401 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}

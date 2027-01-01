import { NextRequest, NextResponse } from "next/server";
import {
  hashPassword,
  verifyAccountPassword,
  getAccountDb,
  upsertAccountDb,
} from "@/lib/authStore";
import { findAdminTenantDb } from "@/lib/tenantAdminStore";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/sessionCookie";
import { reconcileTenantBilling } from "@/lib/saasBillingEngine";

const ALLOWED_STAFF_ROLES = new Set(["manager", "cashier", "kitchen", "waiter"]);

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  const sEmail = session.email.toLowerCase();
  const sCode = (session.tenant_code || "").toUpperCase();
  const matchedTenant = await findAdminTenantDb({
    email: sEmail,
    tenant_code: sCode,
  });
  const billingSummary = sCode && sCode !== "FN-000000" ? await reconcileTenantBilling(sCode) : null;
  if (
    (matchedTenant?.blocked && matchedTenant.email.toLowerCase() === sEmail) ||
    billingSummary?.decision.effective_status === "ADMIN_BLOCKED" ||
    billingSummary?.decision.effective_status === "SUSPENDED"
  ) {
    return NextResponse.json(
      {
        authenticated: false,
        blocked: true,
        access_status: billingSummary?.decision.effective_status || "ADMIN_BLOCKED",
        decision: billingSummary?.decision || null,
      },
      { status: 403 }
    );
  }

  // Always preserve Owner role when logged in with the registered workspace email
  const isOwnerEmail = Boolean(
    matchedTenant &&
      matchedTenant.email.toLowerCase() === sEmail &&
      (!sCode || matchedTenant.tenant_code.toUpperCase() === sCode)
  );
  if (isOwnerEmail && session.role !== "owner") {
    const resolvedCode = sCode || matchedTenant!.tenant_code.toUpperCase();
    const fixedSession = { ...session, tenant_code: resolvedCode, role: "owner" };
    const refreshedToken = await signSessionToken(fixedSession);
    const res = NextResponse.json({ authenticated: true, session: fixedSession });
    res.cookies.set(SESSION_COOKIE_NAME, refreshedToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  }

  return NextResponse.json({
    authenticated: true,
    session,
    access_status: billingSummary?.decision.effective_status || "ACTIVE",
    access_decision: billingSummary?.decision || null,
  });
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

    const matchedByEmail = await findAdminTenantDb({ email: cleanEmail });
    const preBilling = matchedByEmail?.tenant_code
      ? await reconcileTenantBilling(matchedByEmail.tenant_code)
      : null;
    if (
      (matchedByEmail?.blocked && matchedByEmail.email.toLowerCase() === cleanEmail) ||
      preBilling?.decision.effective_status === "ADMIN_BLOCKED" ||
      preBilling?.decision.effective_status === "SUSPENDED"
    ) {
      return NextResponse.json(
        {
          ok: false,
          blocked: true,
          access_status: preBilling?.decision.effective_status || "ADMIN_BLOCKED",
          error:
            preBilling?.decision.reason ||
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
      if (!verifyAccountPassword(password, rec.passwordHash)) {
        return NextResponse.json(
          { ok: false, error: "Incorrect email or password." },
          { status: 401 }
        );
      }

      // Upgrade legacy SHA-256 hashes transparently to salted scrypt on sign-in
      const needsRehash =
        !rec.passwordHash.startsWith("scrypt:") &&
        !rec.passwordHash.startsWith("scrypt$");

      let resolvedTenantCode = rec.tenant_code || "";
      let resolvedOrgId = rec.org_id || "";
      let resolvedRestName = rec.restName;
      let resolvedRole = rec.role || "owner";

      const ownerTenant =
        matchedByEmail &&
        matchedByEmail.email.toLowerCase() === cleanEmail &&
        (!resolvedTenantCode ||
          matchedByEmail.tenant_code.toUpperCase() === resolvedTenantCode.toUpperCase())
          ? matchedByEmail
          : null;
      if (ownerTenant) {
        resolvedTenantCode = resolvedTenantCode || ownerTenant.tenant_code;
        resolvedRole = "owner";
      }

      // Sync role & tenant_code against workspace state (registered owner email always stays owner)
      const sb = getSupabaseAdmin();
      if (sb) {
        try {
          const query = resolvedTenantCode
            ? sb
                .from("findine_tenant_states")
                .select("tenant_code, state")
                .eq("tenant_code", resolvedTenantCode.toUpperCase())
            : sb.from("findine_tenant_states").select("tenant_code, state");
          const { data: rows } = await query;
          if (Array.isArray(rows)) {
            for (const row of rows) {
              const st = row?.state as {
                org?: { id?: string; name?: string; email?: string; tenant_code?: string };
                staff?: { email?: string; role?: string; is_active?: boolean }[];
              } | null;
              const orgEmail = st?.org?.email?.trim().toLowerCase() || "";
              const rowCode = String(
                st?.org?.tenant_code || row.tenant_code || ""
              ).toUpperCase();

              if (orgEmail === cleanEmail) {
                resolvedTenantCode = resolvedTenantCode || rowCode;
                resolvedOrgId = String(st?.org?.id || resolvedOrgId);
                resolvedRestName = st?.org?.name || resolvedRestName;
                resolvedRole = "owner";
                break;
              }

              const matched = st?.staff?.find(
                (m) => m?.email?.trim().toLowerCase() === cleanEmail && m?.is_active !== false
              );
              if (matched && !ownerTenant) {
                const candidateRole = String(matched.role || "waiter").toLowerCase();
                resolvedTenantCode = resolvedTenantCode || rowCode;
                resolvedOrgId = String(st?.org?.id || resolvedOrgId);
                resolvedRestName = st?.org?.name || resolvedRestName;
                // Strictly allowlist workspace staff roles (never elevate to super_admin or owner via JSON state)
                resolvedRole = ALLOWED_STAFF_ROLES.has(candidateRole)
                  ? candidateRole
                  : "waiter";
                break;
              }
            }
          }
        } catch {
          // ignore lookup fallback errors
        }
      }

      if (
        needsRehash ||
        resolvedRole !== rec.role ||
        resolvedTenantCode !== (rec.tenant_code || "") ||
        resolvedOrgId !== (rec.org_id || "")
      ) {
        await upsertAccountDb({
          ...rec,
          passwordHash: needsRehash ? hashPassword(password) : rec.passwordHash,
          tenant_code: resolvedTenantCode,
          org_id: resolvedOrgId,
          restName: resolvedRestName,
          role: resolvedRole,
        });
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
        secure: process.env.NODE_ENV === "production",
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
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

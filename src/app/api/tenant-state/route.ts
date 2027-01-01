import { NextRequest, NextResponse } from "next/server";
import { isIfNoneMatchHit } from "@/lib/fastCache";
import {
  getTenantStateCached,
  normalizeTenantCode,
  saveDashboardTenantStateAtomic,
} from "@/lib/tenantStateStore";
import { TenantStateBlob } from "@/lib/tenantStateMerge";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";
import { emitTenantStateDiffEvents } from "@/lib/realtimeBus";

async function authorizeTenant(req: NextRequest, code: string) {
  const session = await verifySessionToken(
    req.cookies.get(SESSION_COOKIE_NAME)?.value
  );
  if (session) {
    if (normalizeTenantCode(session.tenant_code) === code) {
      return { ok: true as const, role: (session.role || "owner").toLowerCase(), isAdmin: false };
    }
    const adminFallback = await requireAdminAuth(req, "tenants:read");
    if (adminFallback.ok) {
      return { ok: true as const, role: adminFallback.session.role, isAdmin: true };
    }
    return { ok: false as const, status: 403 as const, error: "Cross-tenant workspace access denied." };
  }
  const admin = await requireAdminAuth(req, "tenants:read");
  if (admin.ok) {
    return { ok: true as const, role: admin.session.role, isAdmin: true };
  }
  return { ok: false as const, status: 401 as const, error: "Authentication required for workspace state." };
}

export async function GET(req: NextRequest) {
  const code = normalizeTenantCode(req.nextUrl.searchParams.get("tenant_code"));
  if (!code || code === "FN-000000") {
    return NextResponse.json({ found: false }, { status: 200 });
  }

  const auth = await authorizeTenant(req, code);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status }
    );
  }
  if (!auth.isAdmin) {
    const guard = await enforceOperationalAccessGuard(code);
    if (!guard.allowed) return guard.response;
  }

  const res = await getTenantStateCached(code);
  if (isIfNoneMatchHit(req.headers.get("if-none-match"), res.etag)) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: res.etag,
        "Cache-Control": "private, no-cache",
      },
    });
  }

  if (!res.found || !res.state) {
    return NextResponse.json(
      { found: false },
      {
        headers: {
          ETag: res.etag,
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return NextResponse.json(
    { found: true, state: res.state, updated_at: res.updated_at },
    {
      headers: {
        ETag: res.etag,
        "Cache-Control": "private, no-cache",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = normalizeTenantCode(body?.tenant_code);
    if (!code || code === "FN-000000" || !body?.state || typeof body.state !== "object") {
      return NextResponse.json(
        { ok: false, error: "Invalid tenant state payload" },
        { status: 400 }
      );
    }

    const auth = await authorizeTenant(req, code);
    if (!auth.ok) {
      return NextResponse.json(
        { ok: false, error: auth.error },
        { status: auth.status }
      );
    }
    if (auth.isAdmin) {
      const manage = await requireAdminAuth(req, "tenants:manage");
      if (!manage.ok) return manage.response;
    } else {
      const guard = await enforceOperationalAccessGuard(code);
      if (!guard.allowed) return guard.response;
    }

    const prevRes = await getTenantStateCached(code);
    const saved = await saveDashboardTenantStateAtomic(
      code,
      body.state as TenantStateBlob
    );
    if (!saved) {
      return NextResponse.json(
        { ok: false, error: "Failed to persist tenant state" },
        { status: 500 }
      );
    }

    await emitTenantStateDiffEvents(
      code,
      (prevRes.state as Record<string, unknown>) || null,
      saved.nextState as Record<string, unknown>
    ).catch(() => {});

    return NextResponse.json(
      { ok: true, updated_at: saved.updated_at },
      {
        headers: {
          ETag: saved.etag,
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Save failed" },
      { status: 500 }
    );
  }
}

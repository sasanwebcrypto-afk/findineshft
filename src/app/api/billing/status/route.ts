import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { reconcileTenantBilling } from "@/lib/saasBillingEngine";
import { normalizeTenantCode } from "@/lib/tenantStateStore";

/**
 * Permitted even on restricted accounts (PAYMENT_DUE, ADMIN_BLOCKED, SUSPENDED)
 * so the dashboard/payment screen displays authoritative server-side billing status,
 * 30-day cycle bounds in IST, unpaid invoice, and payment history without bypassing blocks.
 */
export async function GET(req: NextRequest) {
  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const queryCode = normalizeTenantCode(req.nextUrl.searchParams.get("tenant_code"));

  let targetCode = session ? normalizeTenantCode(session.tenant_code) : "";
  if (queryCode && queryCode !== "FN-000000") {
    const admin = await requireAdminAuth(req, "billing:read");
    if (admin.ok) {
      targetCode = queryCode;
    } else if (session && normalizeTenantCode(session.tenant_code) === queryCode) {
      targetCode = queryCode;
    } else if (session) {
      return NextResponse.json(
        { ok: false, error: "Cross-tenant billing access denied." },
        { status: 403 }
      );
    } else {
      return NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      );
    }
  }

  if (!targetCode || targetCode === "FN-000000") {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  const summary = await reconcileTenantBilling(targetCode);
  if (!summary) {
    return NextResponse.json(
      { ok: false, error: "Restaurant billing profile not found." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { ok: true, summary },
    { headers: { "Cache-Control": "no-store" } }
  );
}

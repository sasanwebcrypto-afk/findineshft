import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { getTenantStateCached, normalizeTenantCode } from "@/lib/tenantStateStore";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";
import {
  deriveRealtimeTopic,
  emitWorkspaceDomainMutation,
  listEventsForTopics,
  publishRealtimeEvent,
  subscribeInProcessRealtime,
} from "@/lib/realtimeBus";
import type { RealtimeChannelScope } from "@/lib/realtimeTypes";

export {
  deriveRealtimeTopic,
  emitWorkspaceDomainMutation,
  listEventsForTopics,
  publishRealtimeEvent,
  subscribeInProcessRealtime,
};

export interface AuthorizedRealtimeContext {
  ok: true;
  auth_scope: "restaurant" | "admin" | "qr";
  tenant_code?: string;
  outlet_id?: string;
  role?: string;
  restricted?: boolean;
  topics: { topic: string; scope: RealtimeChannelScope }[];
}

export async function authorizeRealtimeContext(
  req: NextRequest
): Promise<
  AuthorizedRealtimeContext | { ok: false; status: 401 | 403 | 404; error: string }
> {
  const scopeParam = req.nextUrl.searchParams.get("scope")?.trim() || "";
  const qrToken = req.nextUrl.searchParams.get("qr_token")?.trim() || "";
  const reqTenantCode = normalizeTenantCode(
    req.nextUrl.searchParams.get("tenant_code")
  );
  const reqOutletId = req.nextUrl.searchParams.get("outlet_id")?.trim() || "";

  // 1. Admin scope authentication
  if (scopeParam === "admin") {
    const admin = await requireAdminAuth(req, "overview:read");
    if (!admin.ok) {
      return { ok: false, status: 401, error: "Admin authentication required." };
    }
    const topics: { topic: string; scope: RealtimeChannelScope }[] = [
      { topic: deriveRealtimeTopic("admin", "GLOBAL", "*"), scope: "admin" },
    ];
    if (reqTenantCode && reqTenantCode !== "FN-000000") {
      topics.push(
        { topic: deriveRealtimeTopic("tenant", reqTenantCode, "*"), scope: "tenant" },
        { topic: deriveRealtimeTopic("billing", reqTenantCode, "*"), scope: "billing" }
      );
    }
    return {
      ok: true,
      auth_scope: "admin",
      tenant_code: reqTenantCode || undefined,
      role: admin.session.role,
      topics,
    };
  }

  // 2. Public QR customer ordering scope (PII-free sanitized channels only)
  if (scopeParam === "qr" || (!scopeParam && qrToken)) {
    let resolvedCode = reqTenantCode;
    if ((!resolvedCode || resolvedCode === "FN-000000") && qrToken) {
      const m = qrToken.match(/^((?:fn|dn)-\d+)/i);
      if (m) resolvedCode = normalizeTenantCode(m[1]);
    }
    if (!resolvedCode || resolvedCode === "FN-000000") {
      return { ok: false, status: 404, error: "Invalid QR tenant." };
    }
    const guard = await enforceOperationalAccessGuard(resolvedCode);
    if (!guard.allowed) {
      return {
        ok: false,
        status: 403,
        error: "Ordering is currently paused for this restaurant.",
      };
    }

    const stRes = await getTenantStateCached(resolvedCode);
    const st = stRes.state || {};
    const tables = Array.isArray(st.tables) ? (st.tables as Record<string, unknown>[]) : [];
    const matchedTable = qrToken
      ? tables.find((t) => String(t?.qr_token || "").toLowerCase() === qrToken.toLowerCase())
      : null;
    const tokenMatchesPrefix =
      Boolean(qrToken) && qrToken.toLowerCase().startsWith(resolvedCode.toLowerCase());
    if (qrToken && tables.length > 0 && !matchedTable && !tokenMatchesPrefix) {
      return { ok: false, status: 403, error: "QR token mismatch." };
    }

    const effectiveOutletId = matchedTable?.outlet_id
      ? String(matchedTable.outlet_id)
      : reqOutletId;
    const effectiveTableId = matchedTable?.id ? String(matchedTable.id) : "";

    const topics: { topic: string; scope: RealtimeChannelScope }[] = [
      {
        topic: deriveRealtimeTopic("qr_menu", resolvedCode, effectiveOutletId || "*"),
        scope: "qr_menu",
      },
      {
        topic: deriveRealtimeTopic("qr_order", resolvedCode, effectiveTableId || "*"),
        scope: "qr_order",
      },
    ];

    return {
      ok: true,
      auth_scope: "qr",
      tenant_code: resolvedCode,
      outlet_id: effectiveOutletId || undefined,
      topics,
    };
  }

  // 3. Authenticated Restaurant Dashboard / KDS / POS / Waiter / Billing scope
  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const admin = !session ? await requireAdminAuth(req, "tenants:read") : null;
  if (!session && !admin?.ok) {
    return { ok: false, status: 401, error: "Restaurant authentication required." };
  }

  const sessionCode = session ? normalizeTenantCode(session.tenant_code) : "";
  if (session && reqTenantCode && reqTenantCode !== "FN-000000" && reqTenantCode !== sessionCode) {
    return { ok: false, status: 403, error: "Cross-tenant realtime subscription denied." };
  }

  const targetCode = session ? sessionCode : reqTenantCode;
  if (!targetCode || targetCode === "FN-000000") {
    return { ok: false, status: 404, error: "Workspace not found." };
  }

  const guard = await enforceOperationalAccessGuard(targetCode);
  const billingTopic = {
    topic: deriveRealtimeTopic("billing", targetCode, "*"),
    scope: "billing" as const,
  };

  if (!guard.allowed && !admin?.ok) {
    return {
      ok: true,
      auth_scope: "restaurant",
      tenant_code: targetCode,
      role: session?.role,
      restricted: true,
      topics: [billingTopic],
    };
  }

  const topics: { topic: string; scope: RealtimeChannelScope }[] = [
    billingTopic,
    { topic: deriveRealtimeTopic("tenant", targetCode, "*"), scope: "tenant" },
  ];
  if (reqOutletId) {
    topics.push({
      topic: deriveRealtimeTopic("branch", targetCode, reqOutletId),
      scope: "branch",
    });
  }

  return {
    ok: true,
    auth_scope: "restaurant",
    tenant_code: targetCode,
    outlet_id: reqOutletId || undefined,
    role: session?.role || (admin?.ok ? admin.session.role : undefined),
    restricted: false,
    topics,
  };
}

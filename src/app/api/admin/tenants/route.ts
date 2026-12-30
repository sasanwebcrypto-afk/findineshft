import { NextRequest, NextResponse } from "next/server";
import {
  findAdminTenantDb,
  listAdminTenantsDb,
  upsertAdminTenantDb,
} from "@/lib/tenantAdminStore";
import { getAccountDb } from "@/lib/authStore";
import {
  getRequestIp,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";
import { createBillingAdjustmentDb } from "@/lib/adminStore";
import { invalidateCache } from "@/lib/fastCache";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";

export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase() || "";
  const code = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";

  // Preserve fast single-tenant lookup path used by DashboardShell blocked check
  if (email || code) {
    let match = await findAdminTenantDb({ email, tenant_code: code });
    if (!match && email) {
      const acct = await getAccountDb(email);
      if (acct?.verified && acct.tenant_code) {
        match = await upsertAdminTenantDb({
          id: acct.org_id,
          tenant_code: acct.tenant_code,
          restaurant_name: acct.restName,
          owner_name: acct.ownerName,
          email: acct.email,
          phone: acct.phone,
          city: acct.city,
        });
      }
    }
    return NextResponse.json({
      ok: true,
      found: Boolean(match),
      blocked: Boolean(match?.blocked),
      tenant: match
        ? {
            id: match.id,
            tenant_code: match.tenant_code,
            blocked: match.blocked,
            account_status: match.account_status || (match.blocked ? "suspended" : "active"),
          }
        : null,
    });
  }

  // Full list requires authenticated admin with tenants:read
  const auth = await requireAdminAuth(req, "tenants:read");
  if (!auth.ok) return auth.response;

  const snap = await buildPlatformSnapshot();
  const q = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";
  const city = req.nextUrl.searchParams.get("city")?.trim().toLowerCase() || "";
  const status = req.nextUrl.searchParams.get("status")?.trim().toLowerCase() || "";
  const from = req.nextUrl.searchParams.get("from") || "";
  const to = req.nextUrl.searchParams.get("to") || "";
  const sortBy = req.nextUrl.searchParams.get("sortBy") || "created_at";
  const sortDir = req.nextUrl.searchParams.get("sortDir") === "asc" ? 1 : -1;
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
  const pageSize = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get("pageSize") || 50)));
  const includeDemo = req.nextUrl.searchParams.get("includeDemo") !== "0";

  let items = snap.restaurants.filter((r) => (includeDemo ? true : !r.is_demo));

  if (q) {
    items = items.filter(
      (r) =>
        r.restaurant_name.toLowerCase().includes(q) ||
        r.owner_name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.tenant_code.toLowerCase().includes(q) ||
        (r.city || "").toLowerCase().includes(q) ||
        (r.phone || "").toLowerCase().includes(q)
    );
  }
  if (city && city !== "all") {
    items = items.filter((r) => (r.city || "").toLowerCase() === city);
  }
  if (status && status !== "all") {
    items = items.filter((r) => r.account_status === status);
  }
  if (from) {
    const fMs = Date.parse(from);
    if (Number.isFinite(fMs)) items = items.filter((r) => Date.parse(r.created_at) >= fMs);
  }
  if (to) {
    const tMs = Date.parse(to) + 86_399_999;
    if (Number.isFinite(tMs)) items = items.filter((r) => Date.parse(r.created_at) <= tMs);
  }

  items.sort((a, b) => {
    const av = (a as unknown as Record<string, unknown>)[sortBy];
    const bv = (b as unknown as Record<string, unknown>)[sortBy];
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * sortDir;
    return String(av || "").localeCompare(String(bv || "")) * sortDir;
  });

  const cities = Array.from(
    new Set(snap.restaurants.map((r) => r.city || "").filter(Boolean))
  ).sort();

  const total = items.length;
  const paged = items.slice((page - 1) * pageSize, page * pageSize);

  return NextResponse.json({
    ok: true,
    tenants: paged,
    total,
    page,
    pageSize,
    cities,
    summary: {
      total: snap.restaurants.length,
      active: snap.restaurants.filter((r) => r.account_status === "active").length,
      inactive: snap.restaurants.filter((r) => r.account_status === "inactive").length,
      suspended: snap.restaurants.filter((r) => r.account_status === "suspended").length,
      verified: snap.restaurants.filter((r) => r.is_verified).length,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.email) {
      return NextResponse.json(
        { ok: false, error: "email is required" },
        { status: 400 }
      );
    }

    // Allow either the restaurant owner's signed session syncing their own row or an admin
    const adminAuth = await requireAdminAuth(req, "tenants:manage");
    const callerSession = await verifySessionToken(
      req.cookies.get(SESSION_COOKIE_NAME)?.value
    );
    const bodyEmail = String(body.email).trim().toLowerCase();
    const isSelfOwner = Boolean(
      callerSession && callerSession.email.toLowerCase() === bodyEmail
    );

    if (!adminAuth.ok && !isSelfOwner) {
      return adminAuth.response;
    }

    const safePayload = isSelfOwner && !adminAuth.ok
      ? {
          id: body.id,
          tenant_code: callerSession?.tenant_code || body.tenant_code,
          restaurant_name: body.restaurant_name,
          owner_name: body.owner_name,
          email: bodyEmail,
          phone: body.phone,
          city: body.city,
          state_name: body.state_name,
          total_orders: body.total_orders,
          settled_income: body.settled_income,
          pending_payment: body.pending_payment,
        }
      : {
          ...body,
          email: bodyEmail,
        };

    const tenant = await upsertAdminTenantDb(safePayload);
    invalidateCache("admin:platform-snapshot", true);

    if (adminAuth.ok) {
      await logAuditEvent({
        admin_id: adminAuth.session.sub,
        admin_email: adminAuth.session.email,
        admin_role: adminAuth.session.role,
        action: "tenant_upsert",
        target_entity: "restaurant",
        target_id: tenant.tenant_code,
        new_value: {
          restaurant_name: tenant.restaurant_name,
          email: tenant.email,
          city: tenant.city,
        },
        ip_address: getRequestIp(req),
      });
    }

    return NextResponse.json({ ok: true, tenant });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: string;
      blocked?: boolean;
      account_status?: string;
      is_verified?: boolean;
      suspended_reason?: string;
      markSettled?: boolean;
      restaurant_name?: string;
      owner_name?: string;
      phone?: string;
      city?: string;
      state_name?: string;
      total_orders?: number;
      settled_income?: number;
      pending_payment?: number;
    };

    const requiredPerm = body.markSettled
      ? "billing:manage"
      : body.blocked !== undefined || body.account_status === "suspended"
      ? "tenants:suspend"
      : "tenants:manage";

    const auth = await requireAdminAuth(req, requiredPerm);
    if (!auth.ok) return auth.response;

    if (!body.id) {
      return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    }

    const tenants = await listAdminTenantsDb();
    const existing = tenants.find(
      (t) => t.id === body.id || t.tenant_code.toUpperCase() === body.id?.toUpperCase()
    );
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Restaurant not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const nextBlocked =
      body.blocked !== undefined
        ? body.blocked
        : body.account_status === "suspended"
        ? true
        : body.account_status === "active"
        ? false
        : existing.blocked;

    const settledAmount = body.markSettled ? Number(existing.pending_payment || 0) : 0;
    const updated = await upsertAdminTenantDb({
      ...existing,
      email: existing.email,
      blocked: nextBlocked,
      blocked_at: nextBlocked ? now : undefined,
      account_status:
        body.account_status || (nextBlocked ? "suspended" : "active"),
      suspended_reason: nextBlocked
        ? body.suspended_reason || existing.suspended_reason || "Suspended by admin"
        : undefined,
      ...(body.is_verified !== undefined
        ? {
            is_verified: body.is_verified,
            verified_at: body.is_verified ? now : undefined,
          }
        : {}),
      ...(body.restaurant_name ? { restaurant_name: body.restaurant_name.trim() } : {}),
      ...(body.owner_name ? { owner_name: body.owner_name.trim() } : {}),
      ...(body.phone !== undefined ? { phone: body.phone.trim() } : {}),
      ...(body.city !== undefined ? { city: body.city.trim() } : {}),
      ...(body.state_name !== undefined ? { state_name: body.state_name.trim() } : {}),
      total_orders: body.total_orders ?? existing.total_orders,
      settled_income: body.markSettled
        ? Number((existing.settled_income + settledAmount).toFixed(2))
        : body.settled_income ?? existing.settled_income,
      pending_payment: body.markSettled
        ? 0
        : body.pending_payment ?? existing.pending_payment,
    });

    if (body.markSettled && settledAmount > 0) {
      await createBillingAdjustmentDb({
        idempotency_key: `settle_${existing.tenant_code}_${new Date().toISOString().slice(0, 10)}_${settledAmount}`,
        tenant_id: existing.id,
        tenant_code: existing.tenant_code,
        entry_type: "settlement",
        amount: settledAmount,
        reason: "Marked settled via Admin Panel",
        admin_id: auth.session.sub,
        admin_email: auth.session.email,
      });
    }

    invalidateCache("admin:platform-snapshot", true);

    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: body.markSettled
        ? "billing_settlement"
        : body.blocked !== undefined
        ? nextBlocked
          ? "restaurant_suspend"
          : "restaurant_reactivate"
        : body.is_verified !== undefined
        ? "restaurant_verify"
        : "restaurant_update",
      target_entity: "restaurant",
      target_id: existing.tenant_code,
      previous_value: {
        blocked: existing.blocked,
        account_status: existing.account_status,
        is_verified: existing.is_verified,
        settled_income: existing.settled_income,
        pending_payment: existing.pending_payment,
      },
      new_value: {
        blocked: updated.blocked,
        account_status: updated.account_status,
        is_verified: updated.is_verified,
        settled_income: updated.settled_income,
        pending_payment: updated.pending_payment,
      },
      ip_address: getRequestIp(req),
    });

    return NextResponse.json({ ok: true, tenant: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

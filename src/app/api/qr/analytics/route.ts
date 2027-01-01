import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  appendQrFunnelEventsAtomic,
  getTenantStateCached,
  normalizeTenantCode,
} from "@/lib/tenantStateStore";
import { computeQrFunnelReport } from "@/lib/qrGrowthEngine";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";
import type {
  MenuCategory,
  MenuItem,
  Order,
  QrFunnelEvent,
  QrFunnelEventType,
  TableBill,
} from "@/types/dineos";

const ALLOWED_EVENTS = new Set<QrFunnelEventType>([
  "qr_scan",
  "menu_view",
  "product_view",
  "add_to_cart",
  "recommendation_shown",
  "recommendation_accepted",
  "recommendation_rejected",
  "bundle_accepted",
  "checkout_start",
  "payment_attempt",
  "payment_failed",
  "order_confirmed",
]);

function resolveCodeFromToken(qrToken?: string | null): string {
  const m = String(qrToken || "").trim().match(/^((?:fn|dn)-\d+)/i);
  return m ? normalizeTenantCode(m[1]) : "";
}

/**
 * Public ingestion endpoint for QR ordering customer funnel telemetry.
 * Strictly deduplicates by `dedup_key` per session so refreshes & double-taps
 * never inflate scans, clicks, or attachment rates.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const tenantCode =
      normalizeTenantCode(body?.tenant_code) ||
      resolveCodeFromToken(body?.qr_token);
    if (!tenantCode || tenantCode === "FN-000000") {
      return NextResponse.json({ ok: true, inserted: 0 });
    }
    const qrGuard = await enforceOperationalAccessGuard(tenantCode);
    if (!qrGuard.allowed) {
      return NextResponse.json({ ok: true, inserted: 0, restricted: true });
    }

    const rawEvents = Array.isArray(body?.events)
      ? body.events
      : body?.event
      ? [body.event]
      : [];

    const now = new Date().toISOString();
    const validEvents: QrFunnelEvent[] = [];

    for (const raw of rawEvents.slice(0, 25)) {
      if (!raw || !ALLOWED_EVENTS.has(raw.event_type)) continue;
      const sessionKey = String(raw.session_key || "").trim();
      const dedupKey = String(raw.dedup_key || "").trim();
      if (!sessionKey || !dedupKey) continue;

      validEvents.push({
        id: String(raw.id || `qev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
        organization_id: String(raw.organization_id || ""),
        outlet_id: String(raw.outlet_id || ""),
        table_id: raw.table_id ? String(raw.table_id) : null,
        table_number: raw.table_number ? String(raw.table_number) : null,
        session_key: sessionKey,
        table_session_id: raw.table_session_id ? String(raw.table_session_id) : null,
        order_id: raw.order_id ? String(raw.order_id) : null,
        event_type: raw.event_type,
        item_id: raw.item_id ? String(raw.item_id) : null,
        item_name: raw.item_name ? String(raw.item_name) : null,
        bundle_id: raw.bundle_id ? String(raw.bundle_id) : null,
        rule_id: raw.rule_id ? String(raw.rule_id) : null,
        is_beverage: Boolean(raw.is_beverage),
        is_dessert: Boolean(raw.is_dessert),
        addon_count: Number.isFinite(Number(raw.addon_count)) ? Number(raw.addon_count) : 0,
        revenue_amount: Number.isFinite(Number(raw.revenue_amount))
          ? Number(Number(raw.revenue_amount).toFixed(2))
          : 0,
        ab_variant: raw.ab_variant === "B" ? "B" : "A",
        dedup_key: dedupKey,
        created_at: String(raw.created_at || now),
      });
    }

    if (validEvents.length === 0) {
      return NextResponse.json({ ok: true, inserted: 0 });
    }

    const res = await appendQrFunnelEventsAtomic(tenantCode, validEvents);

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("qr_funnel_events").upsert(validEvents, {
          onConflict: "dedup_key",
          ignoreDuplicates: true,
        });
      } catch {
        // Ignore relational mirror failures when local/JSONB state succeeded
      }
    }

    return NextResponse.json({ ok: true, inserted: res.inserted });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid funnel payload" }, { status: 400 });
  }
}

/**
 * Authenticated GET endpoint for Restaurant & Outlet QR Funnel Analytics.
 */
export async function GET(req: NextRequest) {
  const tenantCode = normalizeTenantCode(req.nextUrl.searchParams.get("tenant_code"));
  const outletId = req.nextUrl.searchParams.get("outlet_id")?.trim() || undefined;

  if (!tenantCode || tenantCode === "FN-000000") {
    return NextResponse.json(
      { ok: false, error: "tenant_code is required" },
      { status: 400 }
    );
  }

  const session = await verifySessionToken(
    req.cookies.get(SESSION_COOKIE_NAME)?.value
  );
  const adminOk = session ? false : (await requireAdminAuth(req, "analytics:read")).ok;
  if (!session && !adminOk) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }
  if (session && normalizeTenantCode(session.tenant_code) !== tenantCode) {
    return NextResponse.json(
      { ok: false, error: "Cross-workspace access denied." },
      { status: 403 }
    );
  }
  if (!adminOk) {
    const guard = await enforceOperationalAccessGuard(tenantCode);
    if (!guard.allowed) return guard.response;
  }

  const cached = await getTenantStateCached(tenantCode);
  if (!cached.found || !cached.state) {
    return NextResponse.json({ ok: true, report: null });
  }

  const st = cached.state;
  const events = Array.isArray(st.qrFunnelEvents) ? (st.qrFunnelEvents as QrFunnelEvent[]) : [];
  const orders = Array.isArray(st.orders) ? (st.orders as Order[]) : [];
  const tableBills = Array.isArray(st.tableBills) ? (st.tableBills as TableBill[]) : [];
  const menuItems = Array.isArray(st.menuItems) ? (st.menuItems as MenuItem[]) : [];
  const categories = Array.isArray(st.categories) ? (st.categories as MenuCategory[]) : [];

  const report = computeQrFunnelReport({
    events,
    orders,
    tableBills,
    menuItems,
    categories,
    outletId,
  });

  return NextResponse.json({ ok: true, report, event_count: events.length });
}

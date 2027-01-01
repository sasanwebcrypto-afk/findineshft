import { NextRequest, NextResponse } from "next/server";
import { getTenantStateCached, normalizeTenantCode } from "@/lib/tenantStateStore";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { safeHttpsUrl } from "@/lib/authStore";
import { findActiveBillForTable, findActiveSessionForTable } from "@/lib/billingEngine";
import { computeRealBestsellers, mergeGrowthConfig } from "@/lib/qrGrowthEngine";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";
import type { MenuItem, Order, QrGrowthConfig, TableBill, TableSession } from "@/types/dineos";

async function resolveTenantCode(
  tenantCodeParam: string,
  qrToken: string
): Promise<string> {
  if (tenantCodeParam && tenantCodeParam !== "FN-000000") return tenantCodeParam;
  if (!qrToken) return "";

  const m = qrToken.match(/^((?:fn|dn)-\d+)/i);
  if (m) return normalizeTenantCode(m[1]);

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_menus")
        .select("tenant_code")
        .contains("qr_tokens", [qrToken])
        .limit(1)
        .maybeSingle();
      if (data?.tenant_code) return normalizeTenantCode(String(data.tenant_code));
    } catch {
      // ignore
    }
  }
  return "";
}

function sanitizePublicOrder(o: Record<string, unknown>) {
  return {
    id: o.id,
    organization_id: o.organization_id,
    outlet_id: o.outlet_id,
    order_number: o.order_number,
    invoice_number: o.invoice_number,
    table_session_id: o.table_session_id || null,
    bill_id: o.bill_id || null,
    bill_number: o.bill_number || null,
    submission_number: o.submission_number || 1,
    source: o.source,
    order_type: o.order_type,
    table_id: o.table_id,
    table_number: o.table_number,
    status: o.status,
    items: o.items,
    subtotal: o.subtotal,
    discount_amount: o.discount_amount,
    coupon_code: o.coupon_code,
    cgst_amount: o.cgst_amount,
    sgst_amount: o.sgst_amount,
    igst_amount: o.igst_amount,
    total_amount: o.total_amount,
    payment_status: o.payment_status,
    payment_method: o.payment_method,
    special_instructions: o.special_instructions,
    created_at: o.created_at,
    updated_at: o.updated_at,
    completed_at: o.completed_at,
  };
}

/**
 * Public, PII-stripped state endpoint strictly for QR guest ordering & /review-offer.
 * Resolves table, active persistent TableSession, and consolidated TableBill from the backend
 * so multiple orders and multiple guests at the same table share ONE active bill!
 */
export async function GET(req: NextRequest) {
  const rawTc = normalizeTenantCode(req.nextUrl.searchParams.get("tenant_code"));
  const qrToken = req.nextUrl.searchParams.get("qr_token")?.trim() || "";
  const orderIdsParam = req.nextUrl.searchParams.get("order_ids")?.trim() || "";
  const requestedOrderIds = new Set(
    orderIdsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50)
  );

  const code = await resolveTenantCode(rawTc, qrToken);
  if (!code || code === "FN-000000") {
    return NextResponse.json({ found: false }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }

  const res = await getTenantStateCached(code);
  if (!res.found || !res.state) {
    return NextResponse.json({ found: false }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }

  const accessGuard = await enforceOperationalAccessGuard(code);
  if (!accessGuard.allowed) {
    const stBlocked = res.state;
    const orgBlocked = (stBlocked.org || {}) as Record<string, unknown>;
    return NextResponse.json(
      {
        found: true,
        restaurantRestricted: true,
        accessStatus: accessGuard.summary.decision.effective_status,
        restrictionTitle:
          accessGuard.summary.decision.effective_status === "ADMIN_BLOCKED" ||
          accessGuard.summary.decision.effective_status === "SUSPENDED"
            ? "Ordering Portal Unavailable"
            : "QR Ordering Temporarily Paused",
        restrictionMessage:
          "Online ordering is temporarily paused for this restaurant. Please place your order directly with restaurant staff.",
        tenant_code: code,
        org: {
          id: String(orgBlocked.id || ""),
          name: String(orgBlocked.name || "Restaurant"),
          logo_url: typeof orgBlocked.logo_url === "string" ? orgBlocked.logo_url : undefined,
          tenant_code: code,
        },
        categories: [],
        menuItems: [],
        addons: [],
        coupons: [],
        orders: [],
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const st = res.state;
  const org = (st.org || {}) as Record<string, unknown>;
  const outlets = Array.isArray(st.outlets) ? (st.outlets as Record<string, unknown>[]) : [];
  const tables = Array.isArray(st.tables) ? (st.tables as Record<string, unknown>[]) : [];
  const matchedTable = qrToken
    ? tables.find((t) => String(t?.qr_token || "").toLowerCase() === qrToken.toLowerCase()) || null
    : null;

  // When qr_token is passed: validate match, enabled flag, and optional expiry
  const invalidQr = Boolean(qrToken && tables.length > 0 && !matchedTable);
  const expiredQr = Boolean(
    matchedTable?.qr_expires_at &&
      Number.isFinite(new Date(String(matchedTable.qr_expires_at)).getTime()) &&
      Date.now() > new Date(String(matchedTable.qr_expires_at)).getTime()
  );
  const disabledQr = Boolean(matchedTable && matchedTable.qr_enabled === false);
  const qrErrorReason = invalidQr
    ? "invalid"
    : expiredQr
    ? "expired"
    : disabledQr
    ? "disabled"
    : null;

  const activeOutlet =
    (matchedTable?.outlet_id
      ? outlets.find((o) => String(o?.id || "") === String(matchedTable.outlet_id))
      : null) ||
    outlets.find((o) => String(o?.id || "") === String(st.activeOutletId || "")) ||
    outlets[0] ||
    null;

  const publicOrg = {
    id: String(org.id || ""),
    name: String(org.name || "Findine Restaurant"),
    logo_url: typeof org.logo_url === "string" ? org.logo_url : undefined,
    tenant_code: code,
    google_review_url: safeHttpsUrl(org.google_review_url as string) || undefined,
    google_maps_url: safeHttpsUrl(org.google_maps_url as string) || undefined,
    google_place_id: typeof org.google_place_id === "string" ? org.google_place_id : undefined,
    google_rating: typeof org.google_rating === "number" ? org.google_rating : undefined,
    google_review_count:
      typeof org.google_review_count === "number" ? org.google_review_count : undefined,
  };

  const publicOutlet = activeOutlet
    ? {
        id: String(activeOutlet.id || ""),
        organization_id: String(org.id || ""),
        name: String(activeOutlet.name || publicOrg.name),
        address: String(activeOutlet.address || ""),
        city: String(activeOutlet.city || ""),
        phone: String(activeOutlet.phone || ""),
        gst_number: typeof activeOutlet.gst_number === "string" ? activeOutlet.gst_number : undefined,
        fssai_number: typeof activeOutlet.fssai_number === "string" ? activeOutlet.fssai_number : undefined,
        cgst_rate: Number.isFinite(Number(activeOutlet.cgst_rate)) ? Number(activeOutlet.cgst_rate) : 2.5,
        sgst_rate: Number.isFinite(Number(activeOutlet.sgst_rate)) ? Number(activeOutlet.sgst_rate) : 2.5,
        igst_rate: Number.isFinite(Number(activeOutlet.igst_rate)) ? Number(activeOutlet.igst_rate) : 0,
        tax_inclusive: Boolean(activeOutlet.tax_inclusive),
        currency: String(activeOutlet.currency || "INR"),
        is_active: activeOutlet.is_active !== false,
      }
    : null;

  const publicTable = matchedTable
    ? {
        id: String(matchedTable.id || ""),
        outlet_id: String(matchedTable.outlet_id || publicOutlet?.id || ""),
        table_number: String(matchedTable.table_number || ""),
        capacity: Number(matchedTable.capacity || 4),
        section: String(matchedTable.section || matchedTable.floor_name || "Main Floor"),
        qr_token: String(matchedTable.qr_token || ""),
        status: String(matchedTable.status || "available"),
      }
    : null;

  // Persistent active TableSession & consolidated TableBill (authoritative backend source!)
  const sessions = Array.isArray(st.tableSessions) ? (st.tableSessions as TableSession[]) : [];
  const bills = Array.isArray(st.tableBills) ? (st.tableBills as TableBill[]) : [];
  const activeSession = publicTable ? findActiveSessionForTable(sessions, publicTable.id) || null : null;
  const activeBill = publicTable ? findActiveBillForTable(bills, sessions, publicTable.id) || null : null;

  const allOrders = Array.isArray(st.orders) ? (st.orders as Record<string, unknown>[]) : [];
  const sessionOrders = activeSession
    ? allOrders
        .filter((o) => o?.table_session_id === activeSession.id || (activeBill && o?.bill_id === activeBill.id))
        .map(sanitizePublicOrder)
    : [];

  const guestOrders =
    requestedOrderIds.size > 0
      ? allOrders
          .filter((o) => o?.id && requestedOrderIds.has(String(o.id)))
          .map(sanitizePublicOrder)
      : [];

  const allCoupons = Array.isArray(st.coupons) ? (st.coupons as Record<string, unknown>[]) : [];
  const publicCoupons = allCoupons.filter((c) => c?.is_active !== false);
  const growthConfig = mergeGrowthConfig(
    st.growthConfig as Partial<QrGrowthConfig> | undefined
  );
  const rawMenuItems = Array.isArray(st.menuItems) ? (st.menuItems as MenuItem[]) : [];
  const { bestsellerIds } = computeRealBestsellers(
    rawMenuItems,
    allOrders as unknown as Order[],
    growthConfig.pinned_bestseller_ids
  );

  return NextResponse.json(
    {
      found: true,
      invalidQr: Boolean(qrErrorReason),
      qrErrorReason,
      tenant_code: code,
      org: publicOrg,
      outlet: publicOutlet,
      table: publicTable,
      activeSession,
      activeBill,
      sessionOrders,
      categories: Array.isArray(st.categories) ? st.categories : [],
      menuItems: rawMenuItems,
      addons: Array.isArray(st.addons) ? st.addons : [],
      recipes: Array.isArray(st.recipes) ? st.recipes : [],
      ingredients: Array.isArray(st.ingredients)
        ? (st.ingredients as Record<string, unknown>[]).map((i) => ({
            id: i.id,
            name: i.name,
            unit: i.unit,
            current_stock: i.current_stock,
          }))
        : [],
      coupons: publicCoupons,
      growthConfig,
      bestsellerIds: Array.from(bestsellerIds),
      orders: guestOrders,
      reviewGreed: st.reviewGreed || null,
      updated_at: res.updated_at,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

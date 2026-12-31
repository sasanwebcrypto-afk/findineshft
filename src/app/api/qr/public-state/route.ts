import { NextRequest, NextResponse } from "next/server";
import { getTenantStateCached, normalizeTenantCode } from "@/lib/tenantStateStore";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { safeHttpsUrl } from "@/lib/authStore";
import { findActiveBillForTable, findActiveSessionForTable } from "@/lib/billingEngine";
import type { TableBill, TableSession } from "@/types/dineos";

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

  const st = res.state;
  const org = (st.org || {}) as Record<string, unknown>;
  const outlets = Array.isArray(st.outlets) ? (st.outlets as Record<string, unknown>[]) : [];
  const tables = Array.isArray(st.tables) ? (st.tables as Record<string, unknown>[]) : [];
  const matchedTable = qrToken
    ? tables.find((t) => String(t?.qr_token || "").toLowerCase() === qrToken.toLowerCase()) || null
    : null;

  // When qr_token is passed but matches NO table in this restaurant, mark invalidQr explicitly
  const invalidQr = Boolean(qrToken && tables.length > 0 && !matchedTable);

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

  return NextResponse.json(
    {
      found: true,
      invalidQr,
      tenant_code: code,
      org: publicOrg,
      outlet: publicOutlet,
      table: publicTable,
      activeSession,
      activeBill,
      sessionOrders,
      categories: Array.isArray(st.categories) ? st.categories : [],
      menuItems: Array.isArray(st.menuItems) ? st.menuItems : [],
      addons: Array.isArray(st.addons) ? st.addons : [],
      coupons: publicCoupons,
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

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getCached, setCached, singleFlight } from "@/lib/fastCache";
import {
  getTenantStateCached,
  normalizeTenantCode,
  pushLiveOrderAtomic,
} from "@/lib/tenantStateStore";
import { LooseKot, LooseOrder } from "@/lib/tenantStateMerge";
import { computeCouponDiscount, computeOrderTotals, mulMoney, addMoney } from "@/lib/billingEngine";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";

const MENU_FILE = path.join(os.tmpdir(), "findine_menu.json");

async function resolveTenantCodeFromQr(qrToken: string): Promise<string> {
  if (!qrToken) return "";
  const m = qrToken.match(/^((?:fn|dn)-\d+)/i);
  if (m) return normalizeTenantCode(m[1]);

  const cacheKey = `qr-tc:${qrToken}`;
  const hit = getCached<string>(cacheKey);
  if (hit) return hit.value;

  return singleFlight(`sf:${cacheKey}`, async () => {
    const sb = getSupabaseAdmin();
    let code = "";
    if (sb) {
      try {
        const { data } = await sb
          .from("findine_menus")
          .select("tenant_code")
          .contains("qr_tokens", [qrToken])
          .limit(1)
          .maybeSingle();
        if (data?.tenant_code) {
          code = normalizeTenantCode(String(data.tenant_code));
        }
      } catch {
        // fallback to local menu snapshot
      }
    }

    if (!code) {
      try {
        if (fs.existsSync(/*turbopackIgnore: true*/ MENU_FILE)) {
          const all = JSON.parse(
            fs.readFileSync(/*turbopackIgnore: true*/ MENU_FILE, "utf8")
          ) as Record<string, { tenant_code?: string; qr_tokens?: string[] }>;
          const match = Object.values(all).find((m) =>
            m?.qr_tokens?.includes(qrToken)
          );
          if (match?.tenant_code) {
            code = normalizeTenantCode(match.tenant_code);
          }
        }
      } catch {
        // ignore
      }
    }

    if (code && code !== "FN-000000") {
      setCached(cacheKey, code, 60_000);
    }
    return code;
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let tenantCode = normalizeTenantCode(body?.tenant_code);
    const qrToken = String(body?.qr_token || "").trim();
    const rawOrder = body?.order as LooseOrder | undefined;
    const kot = body?.kot as LooseKot | null | undefined;

    if (!rawOrder || !rawOrder.id) {
      return NextResponse.json(
        { ok: false, error: "order is required" },
        { status: 400 }
      );
    }

    const session = await verifySessionToken(
      req.cookies.get(SESSION_COOKIE_NAME)?.value
    );
    const isStaffForTenant = Boolean(
      session &&
        (!tenantCode ||
          normalizeTenantCode(session.tenant_code) === tenantCode)
    );

    if ((!tenantCode || tenantCode === "FN-000000") && qrToken) {
      tenantCode = await resolveTenantCodeFromQr(qrToken);
    }

    if (!tenantCode || tenantCode === "FN-000000") {
      return NextResponse.json(
        { ok: false, error: "Could not resolve restaurant tenant_code" },
        { status: 404 }
      );
    }

    // Require either a verified staff session for this tenant OR a valid QR token
    if (!isStaffForTenant && !qrToken) {
      return NextResponse.json(
        { ok: false, error: "Valid table QR token or staff session is required." },
        { status: 401 }
      );
    }

    // For unauthenticated QR orders: verify qr_token belongs to tenant, recompute prices server-side,
    // and force initial unpaid/new state so clients cannot spoof totals or mark orders paid/completed.
    let safeOrder: LooseOrder = rawOrder;
    if (!isStaffForTenant && qrToken) {
      const stateRes = await getTenantStateCached(tenantCode);
      if (!stateRes.found || !stateRes.state) {
        return NextResponse.json(
          { ok: false, error: "Restaurant workspace not found." },
          { status: 404 }
        );
      }
      const st = stateRes.state;
      const tables = Array.isArray(st.tables) ? (st.tables as Record<string, unknown>[]) : [];
      const matchedTable = tables.find((t) => String(t?.qr_token || "") === qrToken);
      const tokenMatchesTenantPrefix = qrToken.toLowerCase().startsWith(tenantCode.toLowerCase());
      if (!matchedTable && !tokenMatchesTenantPrefix) {
        return NextResponse.json(
          { ok: false, error: "QR token does not match this restaurant." },
          { status: 403 }
        );
      }

      const menuItems = Array.isArray(st.menuItems)
        ? (st.menuItems as {
            id?: string;
            price?: number;
            name?: string;
            variants?: { name?: string; price_delta?: number }[];
          }[])
        : [];
      const addonsList = Array.isArray(st.addons)
        ? (st.addons as { id?: string; name?: string; price?: number }[])
        : [];
      const outlets = Array.isArray(st.outlets) ? (st.outlets as Record<string, unknown>[]) : [];
      const outlet =
        (matchedTable?.outlet_id
          ? outlets.find((o) => String(o?.id || "") === String(matchedTable.outlet_id))
          : null) || outlets[0];

      const rawItems = Array.isArray(rawOrder.items) ? (rawOrder.items as Record<string, unknown>[]) : [];
      if (rawItems.length === 0) {
        return NextResponse.json(
          { ok: false, error: "Order must contain at least one item." },
          { status: 400 }
        );
      }

      const itemsList = rawItems.map((it) => {
        const qty = Math.max(1, Math.min(99, Math.round(Number(it.quantity) || 1)));
        const menuRec = menuItems.find((m) => m.id === String(it.menu_item_id || ""));
        let unitPrice = menuRec ? Number(menuRec.price || 0) : Math.max(0, Number(it.unit_price || 0));
        if (menuRec && it.variant_name && Array.isArray(menuRec.variants)) {
          const v = menuRec.variants.find((vr) => vr.name === String(it.variant_name));
          if (v) unitPrice = addMoney(unitPrice, Number(v.price_delta || 0));
        }
        if (Array.isArray(it.addons)) {
          for (const a of it.addons as { name?: string; price?: number }[]) {
            const matchedAddon = addonsList.find((ad) => ad.name === a?.name);
            unitPrice = addMoney(
              unitPrice,
              matchedAddon ? Number(matchedAddon.price || 0) : Math.max(0, Number(a?.price || 0))
            );
          }
        }
        const totalLine = mulMoney(unitPrice, qty);
        return {
          ...it,
          name: menuRec?.name || String(it.name || "Item"),
          quantity: qty,
          unit_price: unitPrice,
          total_price: totalLine,
        };
      });

      const baseTotals = computeOrderTotals({
        items: itemsList.map((x) => ({ unit_price: x.unit_price, quantity: x.quantity })),
        discountAmount: 0,
        taxInclusive: true,
      });

      // Authoritative coupon check
      let discount = 0;
      const couponCode = String(rawOrder.coupon_code || "").trim().toUpperCase();
      if (couponCode && Array.isArray(st.coupons)) {
        const cp = (st.coupons as Record<string, unknown>[]).find(
          (c) => String(c?.code || "").toUpperCase() === couponCode && c?.is_active !== false
        );
        if (cp) {
          discount = computeCouponDiscount(baseTotals.subtotal, cp as never);
        }
      }

      const cgstRate = Number.isFinite(Number(outlet?.cgst_rate)) ? Number(outlet!.cgst_rate) : 2.5;
      const sgstRate = Number.isFinite(Number(outlet?.sgst_rate)) ? Number(outlet!.sgst_rate) : 2.5;
      const taxInclusive = Boolean(outlet?.tax_inclusive);
      const totals = computeOrderTotals({
        items: itemsList.map((x) => ({ unit_price: x.unit_price, quantity: x.quantity })),
        discountAmount: discount,
        cgstRate,
        sgstRate,
        taxInclusive,
      });

      safeOrder = {
        ...rawOrder,
        source: "qr",
        status: "new",
        payment_status: "unpaid",
        payment_method: "cash",
        table_id: matchedTable ? String(matchedTable.id) : rawOrder.table_id || null,
        table_number: matchedTable ? String(matchedTable.table_number) : rawOrder.table_number || null,
        outlet_id: matchedTable?.outlet_id ? String(matchedTable.outlet_id) : outlet ? String(outlet.id) : rawOrder.outlet_id,
        items: itemsList,
        subtotal: totals.subtotal,
        discount_amount: totals.discount_amount,
        coupon_code: discount > 0 ? couponCode : undefined,
        cgst_amount: totals.cgst_amount,
        sgst_amount: totals.sgst_amount,
        igst_amount: totals.igst_amount,
        total_amount: totals.total_amount,
        idempotency_key: rawOrder.idempotency_key || rawOrder.id,
      };
    }

    const expectedBillId = body?.expected_bill_id ? String(body.expected_bill_id) : null;
    const pushed = await pushLiveOrderAtomic(tenantCode, safeOrder, kot, expectedBillId);
    if (!pushed) {
      return NextResponse.json(
        { ok: false, error: "Tenant state not found" },
        { status: 404 }
      );
    }
    if (pushed.error) {
      return NextResponse.json(
        { ok: false, error: pushed.error },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      tenant_code: tenantCode,
      order_number: pushed.order?.order_number || safeOrder.order_number,
      invoice_number: pushed.order?.invoice_number || safeOrder.invoice_number,
      total_amount: pushed.order?.total_amount ?? safeOrder.total_amount,
      order: pushed.order,
      session: pushed.session,
      bill: pushed.bill,
      kot_number: pushed.kotNumber,
      duplicate: Boolean(pushed.duplicate),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to push live KOT",
      },
      { status: 500 }
    );
  }
}

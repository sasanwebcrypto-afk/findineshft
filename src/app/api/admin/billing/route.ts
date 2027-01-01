import { NextRequest, NextResponse } from "next/server";
import {
  getRequestIp,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import {
  buildPlatformSnapshot,
  listBillingAdjustmentsDb,
} from "@/lib/adminAnalytics";
import { createBillingAdjustmentDb } from "@/lib/adminStore";
import { resolveDateBounds } from "@/lib/adminTypes";
import { invalidateCache } from "@/lib/fastCache";
import { publishRealtimeEvent } from "@/lib/realtimeBus";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "billing:read");
  if (!auth.ok) return auth.response;

  const snap = await buildPlatformSnapshot();
  const bounds = resolveDateBounds(
    req.nextUrl.searchParams.get("range") || "all",
    req.nextUrl.searchParams.get("from"),
    req.nextUrl.searchParams.get("to")
  );
  const statusFilter = req.nextUrl.searchParams.get("status") || "all";
  const tenantCode = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";
  const includeDemo = req.nextUrl.searchParams.get("includeDemo") === "1";

  const adjustments = await listBillingAdjustmentsDb(500);
  const ledgerAll = snap.ledger.filter((l) => (includeDemo ? true : !l.is_demo));
  const ledgerInRange = ledgerAll.filter((l) => {
    const ms = Date.parse(l.billing_date);
    return ms >= bounds.startMs && ms <= bounds.endMs;
  });

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86_400_000;
  const startWeek = startToday - 6 * 86_400_000;
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const startYear = new Date(now.getFullYear(), 0, 1).getTime();

  const sumNonReversed = (arr: typeof ledgerAll) =>
    Number(
      arr
        .filter((l) => l.payment_status !== "reversed")
        .reduce((s, l) => s + l.billable_amount, 0)
        .toFixed(2)
    );

  const revenueToday = sumNonReversed(
    ledgerAll.filter((l) => Date.parse(l.billing_date) >= startToday)
  );
  const revenueYesterday = sumNonReversed(
    ledgerAll.filter((l) => {
      const ms = Date.parse(l.billing_date);
      return ms >= startYesterday && ms < startToday;
    })
  );
  const revenueWeek = sumNonReversed(
    ledgerAll.filter((l) => Date.parse(l.billing_date) >= startWeek)
  );
  const revenueMonth = sumNonReversed(
    ledgerAll.filter((l) => Date.parse(l.billing_date) >= startMonth)
  );
  const revenueYear = sumNonReversed(
    ledgerAll.filter((l) => Date.parse(l.billing_date) >= startYear)
  );
  const revenueLifetime = sumNonReversed(ledgerAll);

  const restaurants = snap.restaurants.filter((r) => (includeDemo ? true : !r.is_demo));
  const collectedFees = Number(
    restaurants.reduce((s, r) => s + r.collected_fees, 0).toFixed(2)
  );
  const outstandingFees = Number(
    restaurants.reduce((s, r) => s + r.outstanding_fees, 0).toFixed(2)
  );
  const refundsTotal = Number(
    adjustments
      .filter((a) => (includeDemo ? true : !a.is_demo))
      .filter((a) => a.entry_type === "refund" || a.entry_type === "reversal")
      .reduce((s, a) => s + a.amount, 0)
      .toFixed(2)
  );
  const totalBillable = ledgerAll.filter((l) => l.payment_status !== "reversed").length;
  const totalDueBase = collectedFees + outstandingFees;
  const collectionRate =
    totalDueBase > 0 ? Number(((collectedFees / totalDueBase) * 100).toFixed(1)) : 100;
  const activeCount = restaurants.filter((r) => r.account_status === "active").length;
  const arpar =
    activeCount > 0 ? Number((revenueMonth / activeCount).toFixed(2)) : 0;

  // Daily and monthly series
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  const monthlyMap = new Map<string, { month: string; revenue: number; orders: number }>();
  const cityMap = new Map<string, { city: string; revenue: number; orders: number }>();
  const stateMap = new Map<string, { state: string; revenue: number; orders: number }>();

  for (const l of ledgerInRange) {
    if (l.payment_status === "reversed") continue;
    const dk = l.billing_date.slice(0, 10);
    const dCur = dailyMap.get(dk) || { date: dk, revenue: 0, orders: 0 };
    dCur.revenue += l.billable_amount;
    dCur.orders += 1;
    dailyMap.set(dk, dCur);

    const mk = l.billing_date.slice(0, 7);
    const mCur = monthlyMap.get(mk) || { month: mk, revenue: 0, orders: 0 };
    mCur.revenue += l.billable_amount;
    mCur.orders += 1;
    monthlyMap.set(mk, mCur);

    const cKey = l.city || "Unspecified";
    const cCur = cityMap.get(cKey) || { city: cKey, revenue: 0, orders: 0 };
    cCur.revenue += l.billable_amount;
    cCur.orders += 1;
    cityMap.set(cKey, cCur);

    const sKey = l.state_name || "Unspecified";
    const sCur = stateMap.get(sKey) || { state: sKey, revenue: 0, orders: 0 };
    sCur.revenue += l.billable_amount;
    sCur.orders += 1;
    stateMap.set(sKey, sCur);
  }

  let filteredLedger = ledgerInRange;
  if (tenantCode) filteredLedger = filteredLedger.filter((l) => l.tenant_code === tenantCode);
  if (statusFilter !== "all") {
    filteredLedger = filteredLedger.filter((l) => l.payment_status === statusFilter);
  }

  return NextResponse.json({
    ok: true,
    fee_rate_inr: snap.settings.fee_per_order_inr,
    eligible_statuses: snap.settings.eligible_order_statuses,
    summary: {
      revenue_today: revenueToday,
      revenue_yesterday: revenueYesterday,
      revenue_week: revenueWeek,
      revenue_month: revenueMonth,
      revenue_year: revenueYear,
      revenue_lifetime: revenueLifetime,
      total_billable_orders: totalBillable,
      collected_fees: collectedFees,
      outstanding_fees: outstandingFees,
      refunds_and_reversals: refundsTotal,
      collection_rate: collectionRate,
      arpar,
      total_restaurant_sales: Number(
        restaurants.reduce((s, r) => s + r.restaurant_sales, 0).toFixed(2)
      ),
    },
    reports: {
      daily: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
      monthly: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
      by_city: Array.from(cityMap.values()).sort((a, b) => b.revenue - a.revenue),
      by_state: Array.from(stateMap.values()).sort((a, b) => b.revenue - a.revenue),
      by_restaurant: restaurants
        .map((r) => ({
          id: r.id,
          tenant_code: r.tenant_code,
          restaurant_name: r.restaurant_name,
          city: r.city || "",
          billable_orders: r.billable_orders_count,
          platform_revenue: r.platform_revenue,
          collected_fees: r.collected_fees,
          outstanding_fees: r.outstanding_fees,
          restaurant_sales: r.restaurant_sales,
        }))
        .sort((a, b) => b.platform_revenue - a.platform_revenue),
    },
    ledger: filteredLedger.slice(0, 300),
    ledger_total: filteredLedger.length,
    adjustments: adjustments.filter((a) => (includeDemo ? true : !a.is_demo)).slice(0, 100),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminAuth(req, "billing:manage");
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      idempotency_key?: string;
      tenant_id?: string;
      tenant_code?: string;
      outlet_id?: string;
      order_id?: string;
      entry_type?: "settlement" | "refund" | "reversal" | "adjustment";
      amount?: number;
      reason?: string;
      reference_no?: string;
    };

    const amount = Number(body.amount);
    const validTypes = new Set(["settlement", "refund", "reversal", "adjustment"]);
    if (
      !body.tenant_code?.trim() ||
      !body.entry_type ||
      !validTypes.has(body.entry_type) ||
      !body.reason?.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "tenant_code, valid entry_type (settlement/refund/reversal/adjustment), finite positive amount, and reason are required.",
        },
        { status: 400 }
      );
    }

    const idempotencyKey =
      body.idempotency_key?.trim() ||
      `adj_${body.entry_type}_${body.tenant_code.toUpperCase()}_${body.order_id || "acct"}_${amount}_${Date.now()}`;

    const res = await createBillingAdjustmentDb({
      idempotency_key: idempotencyKey,
      tenant_id: body.tenant_id || body.tenant_code.toUpperCase(),
      tenant_code: body.tenant_code.toUpperCase(),
      outlet_id: body.outlet_id || null,
      order_id: body.order_id || null,
      entry_type: body.entry_type,
      amount,
      reason: body.reason.trim(),
      reference_no: body.reference_no?.trim() || null,
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
    });

    invalidateCache("admin:platform-snapshot", true);

    await Promise.allSettled([
      publishRealtimeEvent({
        scope: "billing",
        eventType: "billing_updated",
        tenantCode: body.tenant_code.toUpperCase(),
        entityId: res.adjustment.id,
        payload: { entry_type: body.entry_type, amount },
      }),
      publishRealtimeEvent({
        scope: "admin",
        eventType: "billing_updated",
        tenantCode: body.tenant_code.toUpperCase(),
        entityId: res.adjustment.id,
        payload: { entry_type: body.entry_type, amount },
      }),
    ]);

    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: `billing_${body.entry_type}`,
      target_entity: "billing_ledger",
      target_id: body.order_id || body.tenant_code.toUpperCase(),
      new_value: {
        entry_type: body.entry_type,
        amount,
        reason: body.reason.trim(),
        idempotency_key: idempotencyKey,
        duplicate: !res.created,
      },
      ip_address: getRequestIp(req),
    });

    return NextResponse.json({
      ok: true,
      created: res.created,
      duplicate: !res.created,
      adjustment: res.adjustment,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

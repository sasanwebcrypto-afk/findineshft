import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";
import { resolveDateBounds } from "@/lib/adminTypes";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "orders:read");
  if (!auth.ok) return auth.response;

  const snap = await buildPlatformSnapshot();
  const bounds = resolveDateBounds(
    req.nextUrl.searchParams.get("range") || "all",
    req.nextUrl.searchParams.get("from"),
    req.nextUrl.searchParams.get("to")
  );
  const q = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";
  const channel = req.nextUrl.searchParams.get("channel")?.trim().toLowerCase() || "";
  const status = req.nextUrl.searchParams.get("status")?.trim().toLowerCase() || "";
  const billable = req.nextUrl.searchParams.get("billable") || "";
  const tenantCode = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || 1));
  const pageSize = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get("pageSize") || 50)));

  let items = snap.orders.filter((o) => {
    const ms = Date.parse(o.created_at);
    return ms >= bounds.startMs && ms <= bounds.endMs;
  });

  if (tenantCode) items = items.filter((o) => o.tenant_code === tenantCode);
  if (channel && channel !== "all") items = items.filter((o) => o.source.toLowerCase() === channel);
  if (status && status !== "all") items = items.filter((o) => o.status.toLowerCase() === status);
  if (billable === "yes") items = items.filter((o) => o.is_billable);
  if (billable === "no") items = items.filter((o) => !o.is_billable);
  if (q) {
    items = items.filter(
      (o) =>
        o.order_number.toLowerCase().includes(q) ||
        o.restaurant_name.toLowerCase().includes(q) ||
        o.outlet_name.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.tenant_code.toLowerCase().includes(q)
    );
  }

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startWeek = startToday - 6 * 86_400_000;
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const nonCancelled = items.filter((o) => o.status !== "cancelled" && o.status !== "refunded");
  const prepTimes = items.map((o) => o.prep_minutes).filter((v): v is number => v !== null);
  const avgPrep =
    prepTimes.length > 0
      ? Number((prepTimes.reduce((s, v) => s + v, 0) / prepTimes.length).toFixed(1))
      : 0;
  const aov =
    nonCancelled.length > 0
      ? Number((nonCancelled.reduce((s, o) => s + o.total_amount, 0) / nonCancelled.length).toFixed(2))
      : 0;

  return NextResponse.json({
    ok: true,
    orders: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
    summary: {
      orders_today: snap.orders.filter((o) => Date.parse(o.created_at) >= startToday).length,
      orders_this_week: snap.orders.filter((o) => Date.parse(o.created_at) >= startWeek).length,
      orders_this_month: snap.orders.filter((o) => Date.parse(o.created_at) >= startMonth).length,
      lifetime_orders: snap.orders.length,
      pos_orders: items.filter((o) => o.source === "pos").length,
      qr_orders: items.filter((o) => o.source === "qr").length,
      takeaway_orders: items.filter((o) => o.order_type === "takeaway").length,
      completed_orders: items.filter((o) => o.status === "completed").length,
      cancelled_orders: items.filter((o) => o.status === "cancelled").length,
      pending_orders: items.filter((o) => ["new", "accepted", "preparing", "ready"].includes(o.status)).length,
      billable_orders: items.filter((o) => o.is_billable).length,
      avg_order_value: aov,
      avg_prep_minutes: avgPrep,
    },
  });
}

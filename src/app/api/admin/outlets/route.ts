import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "outlets:read");
  if (!auth.ok) return auth.response;

  const snap = await buildPlatformSnapshot();
  const q = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";
  const city = req.nextUrl.searchParams.get("city")?.trim().toLowerCase() || "";
  const tenantCode = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";

  let outlets = snap.outlets;
  if (tenantCode) outlets = outlets.filter((o) => o.tenant_code === tenantCode);
  if (city && city !== "all") outlets = outlets.filter((o) => o.city.toLowerCase() === city);
  if (q) {
    outlets = outlets.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.restaurant_name.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        o.tenant_code.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({
    ok: true,
    outlets,
    cities: Array.from(new Set(snap.outlets.map((o) => o.city).filter(Boolean))).sort(),
    summary: {
      total: snap.outlets.length,
      active: snap.outlets.filter((o) => o.is_active).length,
      inactive: snap.outlets.filter((o) => !o.is_active).length,
      total_tables: snap.outlets.reduce((s, o) => s + o.tables_count, 0),
      upi_connected: snap.outlets.filter((o) => o.upi_connected).length,
      total_orders: snap.outlets.reduce((s, o) => s + o.orders_count, 0),
      total_sales: Number(
        snap.outlets.reduce((s, o) => s + o.restaurant_sales, 0).toFixed(2)
      ),
      platform_revenue: Number(
        snap.outlets.reduce((s, o) => s + o.platform_revenue, 0).toFixed(2)
      ),
    },
  });
}

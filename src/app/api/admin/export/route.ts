import { NextRequest, NextResponse } from "next/server";
import {
  buildCsv,
  getRequestIp,
  listAuditLogsDb,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") || "restaurants";
  const perm =
    type === "billing" || type === "ledger"
      ? "billing:export"
      : type === "audit"
      ? "audit:read"
      : type === "orders"
      ? "orders:read"
      : type === "outlets"
      ? "outlets:read"
      : "tenants:read";

  const auth = await requireAdminAuth(req, perm);
  if (!auth.ok) return auth.response;

  const includeDemo = req.nextUrl.searchParams.get("includeDemo") === "1";
  const snap = await buildPlatformSnapshot();
  const restaurants = snap.restaurants.filter((r) => (includeDemo ? true : !r.is_demo));
  const orders = snap.orders.filter((o) => (includeDemo ? true : !o.is_demo));
  const ledger = snap.ledger.filter((l) => (includeDemo ? true : !l.is_demo));
  const outlets = snap.outlets.filter((o) => (includeDemo ? true : !o.is_demo));
  let csv = "";
  let filename = `findine-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

  if (type === "restaurants") {
    csv = buildCsv(
      [
        "Tenant Code",
        "Restaurant Name",
        "Owner",
        "Email",
        "Phone",
        "City",
        "State",
        "Status",
        "Verified",
        "Outlets",
        "Total Orders",
        "Billable Orders",
        "Platform Revenue (INR)",
        "Outstanding (INR)",
        "Created At",
      ],
      restaurants.map((r) => [
        r.tenant_code,
        r.restaurant_name,
        r.owner_name,
        r.email,
        r.phone || "",
        r.city || "",
        r.state_name || "",
        r.account_status,
        r.is_verified ? "Yes" : "No",
        r.outlets_count,
        r.live_orders_count,
        r.billable_orders_count,
        r.platform_revenue,
        r.outstanding_fees,
        r.created_at,
      ])
    );
  } else if (type === "orders") {
    csv = buildCsv(
      [
        "Order Number",
        "Restaurant",
        "Tenant Code",
        "Outlet",
        "Channel",
        "Type",
        "Amount (INR)",
        "Status",
        "Payment Status",
        "Billable",
        "Platform Fee (INR)",
        "Created At",
      ],
      orders.map((o) => [
        o.order_number,
        o.restaurant_name,
        o.tenant_code,
        o.outlet_name,
        o.source,
        o.order_type,
        o.total_amount,
        o.status,
        o.payment_status,
        o.is_billable ? "Yes" : "No",
        o.platform_fee,
        o.created_at,
      ])
    );
  } else if (type === "billing" || type === "ledger") {
    csv = buildCsv(
      [
        "Ledger ID",
        "Idempotency Key",
        "Tenant Code",
        "Restaurant",
        "Order Number",
        "City",
        "Fee Amount (INR)",
        "Payment Status",
        "Reconciliation",
        "Billing Date",
      ],
      ledger.map((l) => [
        l.id,
        l.idempotency_key,
        l.tenant_code,
        l.restaurant_name,
        l.order_number,
        l.city,
        l.billable_amount,
        l.payment_status,
        l.reconciliation_status,
        l.billing_date,
      ])
    );
  } else if (type === "outlets") {
    csv = buildCsv(
      [
        "Outlet Name",
        "Restaurant",
        "Tenant Code",
        "City",
        "Orders",
        "Billable",
        "Sales (INR)",
        "Platform Revenue (INR)",
        "Tables",
        "UPI Connected",
        "Printer",
      ],
      outlets.map((o) => [
        o.name,
        o.restaurant_name,
        o.tenant_code,
        o.city,
        o.orders_count,
        o.billable_orders_count,
        o.restaurant_sales,
        o.platform_revenue,
        o.tables_count,
        o.upi_connected ? "Yes" : "No",
        o.printer_width,
      ])
    );
  } else if (type === "audit") {
    const logs = await listAuditLogsDb(500);
    csv = buildCsv(
      ["Timestamp", "Admin", "Role", "Action", "Entity", "Target ID", "Result", "IP"],
      logs.map((l) => [
        l.created_at,
        l.admin_email,
        l.admin_role,
        l.action,
        l.target_entity,
        l.target_id || "",
        l.result,
        l.ip_address || "",
      ])
    );
  } else {
    filename = "findine-export.csv";
    csv = "No data";
  }

  await logAuditEvent({
    admin_id: auth.session.sub,
    admin_email: auth.session.email,
    admin_role: auth.session.role,
    action: "csv_export",
    target_entity: type,
    ip_address: getRequestIp(req),
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

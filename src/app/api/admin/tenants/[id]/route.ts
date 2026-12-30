import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth, listAuditLogsDb } from "@/lib/adminAuth";
import {
  buildPlatformSnapshot,
  listBillingAdjustmentsDb,
  listSmsLogsDb,
  listSupportTicketsDb,
} from "@/lib/adminAnalytics";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(req, "tenants:read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const decoded = decodeURIComponent(id || "").trim();
  const snap = await buildPlatformSnapshot();

  const restaurant = snap.restaurants.find(
    (r) =>
      r.id === decoded ||
      r.tenant_code.toUpperCase() === decoded.toUpperCase()
  );
  if (!restaurant) {
    return NextResponse.json(
      { ok: false, error: "Restaurant not found" },
      { status: 404 }
    );
  }

  const code = restaurant.tenant_code.toUpperCase();
  const state = snap.statesByCode[code] || {};
  const [adjustments, tickets, smsLogs, auditLogs] = await Promise.all([
    listBillingAdjustmentsDb(500),
    listSupportTicketsDb(),
    listSmsLogsDb(300),
    listAuditLogsDb(300),
  ]);

  const outlets = snap.outlets.filter((o) => o.tenant_code === code);
  const orders = snap.orders.filter((o) => o.tenant_code === code);
  const ledger = snap.ledger.filter((l) => l.tenant_code === code);
  const payments = snap.payments.filter(
    (p) => p.org_id === restaurant.id || p.tenant_code?.toUpperCase() === code
  );
  const tenantTickets = tickets.filter(
    (t) =>
      t.tenant_code?.toUpperCase() === code ||
      t.contact_email.toLowerCase() === restaurant.email.toLowerCase()
  );
  const tenantSms = smsLogs.filter(
    (s) =>
      s.tenant_code?.toUpperCase() === code ||
      (s.restaurant_name || "").toLowerCase() === restaurant.restaurant_name.toLowerCase()
  );
  const tenantAudits = auditLogs.filter(
    (a) => a.target_id === code || a.target_id === restaurant.id
  );
  const tenantAdj = adjustments.filter((a) => a.tenant_code.toUpperCase() === code);

  const kots = Array.isArray(state.kots) ? state.kots : [];
  const ingredients = Array.isArray(state.ingredients) ? state.ingredients : [];
  const recipes = Array.isArray(state.recipes) ? state.recipes : [];
  const staff = Array.isArray(state.staff) ? state.staff : [];
  const customers = Array.isArray(state.customers) ? state.customers : [];
  const tables = Array.isArray(state.tables) ? state.tables : [];
  const reviews = Array.isArray(state.reviews) ? state.reviews : [];

  return NextResponse.json({
    ok: true,
    restaurant,
    profile: {
      org: state.org || {},
      outlets,
      tables_count: tables.length,
      staff: staff.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        role: s.role,
        is_active: s.is_active,
        created_at: s.created_at,
      })),
      customers_count: customers.length,
      reviews_count: reviews.length,
      orders: orders.slice(0, 100),
      orders_summary: {
        total: orders.length,
        pos: orders.filter((o) => o.source === "pos").length,
        qr: orders.filter((o) => o.source === "qr").length,
        completed: orders.filter((o) => o.status === "completed").length,
        cancelled: orders.filter((o) => o.status === "cancelled").length,
        billable: orders.filter((o) => o.is_billable).length,
      },
      ledger: ledger.slice(0, 100),
      adjustments: tenantAdj,
      payments: payments.slice(0, 100),
      kds: {
        total_tickets: kots.length,
        active_tickets: kots.filter((k) => k.status !== "ready").length,
        ready_tickets: kots.filter((k) => k.status === "ready").length,
      },
      inventory: {
        ingredients_count: ingredients.length,
        low_stock_count: ingredients.filter(
          (i) => Number(i.current_stock || 0) <= Number(i.min_stock_alert || 0)
        ).length,
        recipes_count: recipes.length,
      },
      sms_logs: tenantSms.slice(0, 50),
      tickets: tenantTickets,
      audit_logs: tenantAudits,
      login_history: tenantAudits.filter((a) => a.action.includes("login")),
    },
  });
}

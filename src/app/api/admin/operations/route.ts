import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  buildPlatformSnapshot,
  listFeatureEventsDb,
  listSmsLogsDb,
} from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "operations:read");
  if (!auth.ok) return auth.response;

  const moduleKey = req.nextUrl.searchParams.get("module") || "all";
  const [snap, smsLogs, featureEvents] = await Promise.all([
    buildPlatformSnapshot(),
    listSmsLogsDb(300),
    listFeatureEventsDb(500),
  ]);

  const posOrders = snap.orders.filter((o) => o.source === "pos");
  const qrOrders = snap.orders.filter((o) => o.source === "qr");
  const kots = Object.entries(snap.statesByCode).flatMap(([code, st]) =>
    (Array.isArray(st.kots) ? st.kots : []).map((k) => ({
      ...k,
      tenant_code: code,
      restaurant_name: st.org?.name || code,
    }))
  );
  const ingredients = Object.entries(snap.statesByCode).flatMap(([code, st]) =>
    (Array.isArray(st.ingredients) ? st.ingredients : []).map((i) => ({
      ...i,
      tenant_code: code,
      restaurant_name: st.org?.name || code,
      is_low: Number(i.current_stock || 0) <= Number(i.min_stock_alert || 0),
      is_out: Number(i.current_stock || 0) <= 0,
    }))
  );
  const recipesCount = Object.values(snap.statesByCode).reduce(
    (s, st) => s + (Array.isArray(st.recipes) ? st.recipes.length : 0),
    0
  );
  const coupons = Object.entries(snap.statesByCode).flatMap(([code, st]) =>
    (Array.isArray(st.coupons) ? st.coupons : []).map((c) => ({
      ...c,
      tenant_code: code,
      restaurant_name: st.org?.name || code,
    }))
  );
  const reviews = Object.entries(snap.statesByCode).flatMap(([code, st]) =>
    (Array.isArray(st.reviews) ? st.reviews : []).map((r) => ({
      ...r,
      tenant_code: code,
      restaurant_name: st.org?.name || code,
    }))
  );
  const loyaltyMembers = Object.values(snap.statesByCode).reduce(
    (s, st) =>
      s +
      (Array.isArray(st.customers)
        ? st.customers.filter((c) => Number(c.loyalty_points || 0) > 0).length
        : 0),
    0
  );
  const totalLoyaltyPoints = Object.values(snap.statesByCode).reduce(
    (s, st) =>
      s +
      (Array.isArray(st.customers)
        ? st.customers.reduce((acc, c) => acc + Number(c.loyalty_points || 0), 0)
        : 0),
    0
  );

  const gstInvoices = snap.orders.filter(
    (o) => o.cgst_amount + o.sgst_amount > 0 || Boolean(o.invoice_number)
  );
  const totalGstCollected = Number(
    gstInvoices
      .reduce((s, o) => s + o.cgst_amount + o.sgst_amount + o.igst_amount, 0)
      .toFixed(2)
  );

  const smsSent = smsLogs.filter((s) => s.status === "sent" || s.status === "delivered").length;
  const smsFailed = smsLogs.filter((s) => s.status === "failed").length;
  const smsRate =
    smsLogs.length > 0 ? Number(((smsSent / smsLogs.length) * 100).toFixed(1)) : 0;

  const delayedKots = kots.filter(
    (k) =>
      k.status !== "ready" &&
      Date.now() - Date.parse(k.created_at || "") > 20 * 60_000
  );

  const prepTimes = snap.orders
    .map((o) => o.prep_minutes)
    .filter((v): v is number => v !== null);
  const avgPrep =
    prepTimes.length > 0
      ? Number((prepTimes.reduce((s, v) => s + v, 0) / prepTimes.length).toFixed(1))
      : 0;

  const payload = {
    ok: true,
    module: moduleKey,
    pos: {
      orders_processed: posOrders.length,
      sales_inr: Number(posOrders.reduce((s, o) => s + o.total_amount, 0).toFixed(2)),
      billing_errors: featureEvents.filter((e) => e.feature_key === "pos" && e.status === "failure").length,
      printer_failures: featureEvents.filter((e) => e.feature_key === "thermal_printing" && e.status === "failure").length,
      recent_orders: posOrders.slice(0, 60),
    },
    qr: {
      qr_tables_total: snap.outlets.reduce((s, o) => s + o.tables_count, 0),
      qr_sessions: snap.qr_registered_customers,
      qr_orders: qrOrders.length,
      conversion_rate:
        snap.qr_registered_customers > 0
          ? Number(
              Math.min(100, (qrOrders.length / snap.qr_registered_customers) * 100).toFixed(1)
            )
          : 0,
      invalid_qr_requests: featureEvents.filter((e) => e.event_type === "invalid_qr").length,
      recent_orders: qrOrders.slice(0, 60),
    },
    kds: {
      total_tickets: kots.length,
      new_tickets: kots.filter((k) => k.status === "new").length,
      preparing_tickets: kots.filter((k) => k.status === "preparing").length,
      ready_tickets: kots.filter((k) => k.status === "ready").length,
      delayed_tickets: delayedKots.length,
      avg_prep_minutes: avgPrep,
      sync_failures: featureEvents.filter((e) => e.feature_key === "kds" && e.status === "failure").length,
      recent_tickets: kots
        .sort((a, b) => Date.parse(b.created_at || "") - Date.parse(a.created_at || ""))
        .slice(0, 60),
    },
    inventory: {
      total_ingredients: ingredients.length,
      low_stock_count: ingredients.filter((i) => i.is_low).length,
      stockout_count: ingredients.filter((i) => i.is_out).length,
      recipes_count: recipesCount,
      failed_deductions: featureEvents.filter((e) => e.feature_key === "inventory" && e.status === "failure").length,
      items: ingredients.slice(0, 100),
    },
    sms: {
      total_logged: smsLogs.length,
      sent: smsSent,
      failed: smsFailed,
      email_fallbacks: smsLogs.filter((s) => s.status === "email_fallback").length,
      delivery_rate: smsRate,
      waiter_alerts: smsLogs.filter((s) => s.recipient_role === "waiter").length,
      owner_alerts: smsLogs.filter((s) => s.recipient_role === "owner").length,
      gateway_configured: Boolean(process.env.FAST2SMS_API_KEY || process.env.TWILIO_ACCOUNT_SID),
      provider: process.env.FAST2SMS_API_KEY ? "Fast2SMS" : process.env.TWILIO_ACCOUNT_SID ? "Twilio" : "Unconfigured",
      logs: smsLogs.slice(0, 120),
    },
    gst: {
      invoices_generated: gstInvoices.length,
      total_gst_collected: totalGstCollected,
      failed_invoices: featureEvents.filter((e) => e.feature_key === "gst_billing" && e.status === "failure").length,
      print_jobs_80mm: snap.outlets.filter((o) => o.printer_width === "80mm").length,
      print_jobs_58mm: snap.outlets.filter((o) => o.printer_width === "58mm").length,
      failed_print_jobs: featureEvents.filter((e) => e.feature_key === "thermal_printing" && e.status === "failure").length,
      recent_invoices: gstInvoices.slice(0, 60),
    },
    loyalty: {
      total_coupons: coupons.length,
      active_coupons: coupons.filter((c) => c.is_active).length,
      total_coupon_redemptions: coupons.reduce((s, c) => s + Number(c.used_count || 0), 0),
      loyalty_members: loyaltyMembers,
      total_loyalty_points: totalLoyaltyPoints,
      coupons: coupons.slice(0, 100),
    },
    reviews: {
      total_reviews: reviews.length,
      avg_rating:
        reviews.length > 0
          ? Number(
              (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(2)
            )
          : 0,
      google_connected_restaurants: snap.restaurants.filter((r) => r.google_connected).length,
      review_requests_sent: snap.qr_review_sent_count,
      google_reviews_completed: snap.qr_reviewed_count,
      recent_reviews: reviews
        .sort((a, b) => Date.parse(b.created_at || "") - Date.parse(a.created_at || ""))
        .slice(0, 80),
    },
  };

  return NextResponse.json(payload);
}

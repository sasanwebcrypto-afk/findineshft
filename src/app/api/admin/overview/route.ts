import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  ALL_FEATURE_DEFINITIONS,
  buildLiveActivityFeed,
  buildPlatformSnapshot,
} from "@/lib/adminAnalytics";
import { resolveDateBounds } from "@/lib/adminTypes";

function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function monthKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 7);
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "overview:read");
  if (!auth.ok) return auth.response;

  const preset = req.nextUrl.searchParams.get("range") || "30d";
  const fromStr = req.nextUrl.searchParams.get("from");
  const toStr = req.nextUrl.searchParams.get("to");
  const includeDemo = req.nextUrl.searchParams.get("includeDemo") === "1";
  const bounds = resolveDateBounds(preset, fromStr, toStr);

  const [snap, liveFeed] = await Promise.all([
    buildPlatformSnapshot({
      forceRefresh: req.nextUrl.searchParams.get("refresh") === "1",
    }),
    buildLiveActivityFeed(12),
  ]);

  const restaurants = snap.restaurants.filter((r) => (includeDemo ? true : !r.is_demo));
  const orders = snap.orders.filter((o) => (includeDemo ? true : !o.is_demo));
  const ledger = snap.ledger.filter((l) => (includeDemo ? true : !l.is_demo));
  const outlets = snap.outlets.filter((o) => (includeDemo ? true : !o.is_demo));
  const payments = snap.payments.filter((p) => (includeDemo ? true : !p.is_demo));

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const ordersInRange = orders.filter((o) => {
    const ms = Date.parse(o.created_at);
    return ms >= bounds.startMs && ms <= bounds.endMs;
  });
  const ledgerInRange = ledger.filter((l) => {
    const ms = Date.parse(l.billing_date);
    return ms >= bounds.startMs && ms <= bounds.endMs;
  });

  const ordersToday = orders.filter((o) => Date.parse(o.created_at) >= startOfToday);
  const ordersThisMonth = orders.filter((o) => Date.parse(o.created_at) >= startOfMonth);

  const revToday = ledger
    .filter((l) => l.payment_status !== "reversed" && Date.parse(l.billing_date) >= startOfToday)
    .reduce((s, l) => s + l.billable_amount, 0);
  const revThisMonth = ledger
    .filter((l) => l.payment_status !== "reversed" && Date.parse(l.billing_date) >= startOfMonth)
    .reduce((s, l) => s + l.billable_amount, 0);
  const revLifetime = ledger
    .filter((l) => l.payment_status !== "reversed")
    .reduce((s, l) => s + l.billable_amount, 0);

  const activeInMonthCodes = new Set(
    ordersThisMonth.map((o) => o.tenant_code)
  );
  const churnThresholdMs = (snap.settings.churn_days_threshold || 30) * 86_400_000;
  const churnedCount = restaurants.filter((r) => {
    const lastMs = Math.max(
      Date.parse(r.last_active_at || "") || 0,
      Date.parse(r.last_order_at || "") || 0
    );
    return r.live_orders_count > 0 && lastMs > 0 && Date.now() - lastMs > churnThresholdMs;
  }).length;
  const churnRate =
    restaurants.length > 0
      ? Number(((churnedCount / restaurants.length) * 100).toFixed(1))
      : 0;

  const uniqueCustomers = new Set<string>();
  for (const r of restaurants) {
    const st = snap.statesByCode[r.tenant_code] || {};
    for (const c of st.customers || []) {
      const k = (c.phone || c.email || c.id || "").toString().trim();
      if (k) uniqueCustomers.add(k);
    }
  }

  // Time-series aggregations
  const revByDayMap = new Map<string, { date: string; revenue: number; orders: number }>();
  const regByDayMap = new Map<string, { date: string; registrations: number }>();
  const marByMonthMap = new Map<string, Set<string>>();

  for (const o of ordersInRange) {
    const k = dayKey(Date.parse(o.created_at));
    const cur = revByDayMap.get(k) || { date: k, revenue: 0, orders: 0 };
    cur.orders += 1;
    if (o.is_billable) cur.revenue += o.platform_fee;
    revByDayMap.set(k, cur);

    const mk = monthKey(Date.parse(o.created_at));
    const set = marByMonthMap.get(mk) || new Set<string>();
    set.add(o.tenant_code);
    marByMonthMap.set(mk, set);
  }
  for (const r of restaurants) {
    const ms = Date.parse(r.created_at);
    if (ms >= bounds.startMs && ms <= bounds.endMs) {
      const k = dayKey(ms);
      const cur = regByDayMap.get(k) || { date: k, registrations: 0 };
      cur.registrations += 1;
      regByDayMap.set(k, cur);
    }
  }

  // City revenue
  const cityMap = new Map<string, { city: string; revenue: number; orders: number; restaurants: number }>();
  for (const r of restaurants) {
    const c = r.city || "Unspecified";
    const cur = cityMap.get(c) || { city: c, revenue: 0, orders: 0, restaurants: 0 };
    cur.restaurants += 1;
    cityMap.set(c, cur);
  }
  for (const l of ledgerInRange) {
    if (l.payment_status === "reversed") continue;
    const c = l.city || "Unspecified";
    const cur = cityMap.get(c) || { city: c, revenue: 0, orders: 0, restaurants: 0 };
    cur.revenue += l.billable_amount;
    cur.orders += 1;
    cityMap.set(c, cur);
  }

  // Orders by channel
  const channelMap = new Map<string, number>();
  for (const o of ordersInRange) {
    const ch = (o.source || "pos").toUpperCase();
    channelMap.set(ch, (channelMap.get(ch) || 0) + 1);
  }

  // Feature adoption
  const featureUsage = ALL_FEATURE_DEFINITIONS.map((f) => {
    const count = restaurants.filter((r) => r.features_used.includes(f.key)).length;
    return {
      key: f.key,
      name: f.label,
      restaurants: count,
      adoptionPct:
        restaurants.length > 0 ? Math.round((count / restaurants.length) * 100) : 0,
    };
  });

  const outstandingFees = restaurants.reduce((s, r) => s + r.outstanding_fees, 0);

  const alerts: { id: string; severity: "critical" | "warning" | "info"; title: string; message: string; href: string }[] = [];
  if (!snap.db_healthy) {
    alerts.push({
      id: "alert-db",
      severity: "critical",
      title: "Database Connectivity Issue",
      message: "Supabase service ping did not respond cleanly. Falling back to local mirror.",
      href: "/admin/system-health",
    });
  }
  if (snap.pending_apps_count > 0) {
    alerts.push({
      id: "alert-apps",
      severity: "warning",
      title: `${snap.pending_apps_count} Pending Restaurant Application(s)`,
      message: "Review onboarding documents and approve or reject.",
      href: "/admin/applications",
    });
  }
  if (outstandingFees > 0) {
    alerts.push({
      id: "alert-fees",
      severity: "warning",
      title: `₹${outstandingFees.toFixed(2)} Outstanding Platform Fees`,
      message: "Reconcile unsettled ₹1/order charges in Revenue & Billing.",
      href: "/admin/revenue",
    });
  }
  if (churnedCount > 0) {
    alerts.push({
      id: "alert-churn",
      severity: "info",
      title: `${churnedCount} Inactive / Churned Restaurant(s)`,
      message: `No orders processed in over ${snap.settings.churn_days_threshold} days.`,
      href: "/admin/retention",
    });
  }

  return NextResponse.json({
    ok: true,
    generated_at: snap.generated_at,
    range: bounds,
    kpis: {
      total_restaurants: restaurants.length,
      active_restaurants: restaurants.filter((r) => r.account_status === "active").length,
      inactive_restaurants: restaurants.filter((r) => r.account_status === "inactive").length,
      suspended_restaurants: restaurants.filter((r) => r.account_status === "suspended").length,
      pending_applications: snap.pending_apps_count,
      total_outlets: outlets.length,
      orders_today: ordersToday.length,
      orders_this_month: ordersThisMonth.length,
      orders_in_range: ordersInRange.length,
      lifetime_orders: orders.length,
      revenue_today: Number(revToday.toFixed(2)),
      revenue_this_month: Number(revThisMonth.toFixed(2)),
      revenue_in_range: Number(
        ledgerInRange
          .filter((l) => l.payment_status !== "reversed")
          .reduce((s, l) => s + l.billable_amount, 0)
          .toFixed(2)
      ),
      revenue_lifetime: Number(revLifetime.toFixed(2)),
      active_customers: Math.max(uniqueCustomers.size, snap.qr_registered_customers),
      monthly_active_restaurants: activeInMonthCodes.size,
      churn_rate: churnRate,
      outstanding_platform_charges: Number(outstandingFees.toFixed(2)),
      api_health: snap.db_healthy ? "Healthy" : "Degraded",
      db_latency_ms: snap.db_latency_ms,
      fee_rate_inr: snap.settings.fee_per_order_inr,
    },
    charts: {
      revenue_over_time: Array.from(revByDayMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
      registration_growth: Array.from(regByDayMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
      monthly_active_restaurants: Array.from(marByMonthMap.entries())
        .map(([month, set]) => ({ month, restaurants: set.size }))
        .sort((a, b) => a.month.localeCompare(b.month)),
      revenue_by_city: Array.from(cityMap.values())
        .sort((a, b) => b.revenue - a.revenue || b.restaurants - a.restaurants)
        .slice(0, 10),
      orders_by_channel: Array.from(channelMap.entries()).map(([channel, count]) => ({
        channel,
        count,
      })),
      feature_usage: featureUsage,
    },
    top_restaurants: [...restaurants]
      .sort((a, b) => b.billable_orders_count - a.billable_orders_count || b.live_orders_count - a.live_orders_count)
      .slice(0, 8),
    recent_restaurants: [...restaurants]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, 8),
    recent_transactions: payments.slice(0, 8),
    live_activity: liveFeed.events,
    alerts,
    health: {
      database: { status: snap.db_healthy ? "operational" : "degraded", latency_ms: snap.db_latency_ms },
      sms: {
        status: process.env.FAST2SMS_API_KEY || process.env.TWILIO_ACCOUNT_SID ? "configured" : "unconfigured",
        provider: process.env.FAST2SMS_API_KEY ? "Fast2SMS" : process.env.TWILIO_ACCOUNT_SID ? "Twilio" : "None",
      },
      email: {
        status: process.env.SMTP_USER && process.env.SMTP_PASS ? "configured" : process.env.BREVO_API_KEY ? "configured" : process.env.RESEND_API_KEY ? "configured" : "unconfigured",
      },
      payments: {
        connected_merchants: snap.paymentConfigs.filter((p) => p.enabled).length,
      },
    },
  });
}

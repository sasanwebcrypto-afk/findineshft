import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "analytics:read");
  if (!auth.ok) return auth.response;

  const snap = await buildPlatformSnapshot();
  const now = Date.now();
  const inactiveMs = (snap.settings.inactivity_days_threshold || 14) * 86_400_000;
  const churnMs = (snap.settings.churn_days_threshold || 30) * 86_400_000;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();

  const atRisk = [];
  const churned = [];
  let active = 0;
  let newThisMonth = 0;
  let totalLifetimeDays = 0;

  for (const r of snap.restaurants) {
    const createdMs = Date.parse(r.created_at) || now;
    if (createdMs >= monthStart) newThisMonth++;
    const lastMs = Math.max(
      Date.parse(r.last_active_at || "") || 0,
      Date.parse(r.last_order_at || "") || 0,
      createdMs
    );
    const idleMs = Math.max(0, now - lastMs);
    const idleDays = Math.floor(idleMs / 86_400_000);
    totalLifetimeDays += Math.max(1, Math.floor((now - createdMs) / 86_400_000));

    if (r.blocked || (r.live_orders_count > 0 && idleMs > churnMs)) {
      churned.push({ ...r, idle_days: idleDays });
    } else if (idleMs > inactiveMs) {
      atRisk.push({ ...r, idle_days: idleDays });
    } else {
      active++;
    }
  }

  const total = snap.restaurants.length;
  const churnRate = total > 0 ? Number(((churned.length / total) * 100).toFixed(1)) : 0;
  const retentionRate = Number((100 - churnRate).toFixed(1));
  const avgLifetimeDays = total > 0 ? Math.round(totalLifetimeDays / total) : 0;

  return NextResponse.json({
    ok: true,
    thresholds: {
      inactivity_days: snap.settings.inactivity_days_threshold || 14,
      churn_days: snap.settings.churn_days_threshold || 30,
    },
    summary: {
      monthly_active: active,
      monthly_inactive: atRisk.length + churned.length,
      new_this_month: newThisMonth,
      at_risk_count: atRisk.length,
      churned_count: churned.length,
      churn_rate: churnRate,
      retention_rate: retentionRate,
      avg_lifetime_days: avgLifetimeDays,
    },
    at_risk_restaurants: atRisk.sort((a, b) => b.idle_days - a.idle_days),
    churned_restaurants: churned.sort((a, b) => b.idle_days - a.idle_days),
  });
}

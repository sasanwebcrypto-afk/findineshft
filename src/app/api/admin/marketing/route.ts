import { NextRequest, NextResponse } from "next/server";
import {
  getRequestIp,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import { buildPlatformSnapshot, listCampaignsDb } from "@/lib/adminAnalytics";
import { upsertCampaignDb } from "@/lib/adminStore";
import type { MarketingCampaign } from "@/lib/adminTypes";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "analytics:read");
  if (!auth.ok) return auth.response;

  const [snap, campaigns] = await Promise.all([
    buildPlatformSnapshot(),
    listCampaignsDb(),
  ]);

  const channelMap = new Map<string, number>();
  const cityMap = new Map<string, number>();
  const monthlyGrowth = new Map<string, number>();

  for (const r of snap.restaurants) {
    const ch = r.acquisition_channel || "organic";
    channelMap.set(ch, (channelMap.get(ch) || 0) + 1);

    const city = r.city || "Unspecified";
    cityMap.set(city, (cityMap.get(city) || 0) + 1);

    const mk = r.created_at.slice(0, 7);
    monthlyGrowth.set(mk, (monthlyGrowth.get(mk) || 0) + 1);
  }

  const totalSpend = campaigns.reduce((s, c) => s + Number(c.spend_inr || 0), 0);
  const totalSignups = campaigns.reduce((s, c) => s + Number(c.signups || 0), 0);
  const totalVisitors = campaigns.reduce((s, c) => s + Number(c.visitors || 0), 0);
  const totalDemos = campaigns.reduce((s, c) => s + Number(c.demos || 0), 0);
  const activatedRestaurants = snap.restaurants.filter((r) => r.live_orders_count > 0).length;

  return NextResponse.json({
    ok: true,
    campaigns,
    summary: {
      total_restaurants: snap.restaurants.length,
      activated_restaurants: activatedRestaurants,
      activation_rate:
        snap.restaurants.length > 0
          ? Number(((activatedRestaurants / snap.restaurants.length) * 100).toFixed(1))
          : 0,
      total_spend_inr: totalSpend,
      total_visitors: totalVisitors,
      total_demos: totalDemos,
      avg_cac_inr:
        totalSignups > 0 ? Number((totalSpend / totalSignups).toFixed(2)) : 0,
    },
    by_channel: Array.from(channelMap.entries()).map(([channel, count]) => ({ channel, count })),
    by_city: Array.from(cityMap.entries())
      .map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count),
    growth_trend: Array.from(monthlyGrowth.entries())
      .map(([month, registrations]) => ({ month, registrations }))
      .sort((a, b) => a.month.localeCompare(b.month)),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminAuth(req, "marketing:manage");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body?.name?.trim() || !body?.channel?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Campaign name and channel are required." },
        { status: 400 }
      );
    }
    const now = new Date().toISOString();
    const rec: MarketingCampaign = {
      id: body.id || `cmp-${Date.now()}`,
      name: String(body.name).trim(),
      channel: String(body.channel).trim(),
      city: String(body.city || "All India").trim(),
      referral_code: body.referral_code ? String(body.referral_code).trim().toUpperCase() : null,
      spend_inr: Math.max(0, Number(body.spend_inr || 0)),
      visitors: Math.max(0, Number(body.visitors || 0)),
      demos: Math.max(0, Number(body.demos || 0)),
      signups: Math.max(0, Number(body.signups || 0)),
      activated: Math.max(0, Number(body.activated || 0)),
      status: body.status || "active",
      created_at: body.created_at || now,
      updated_at: now,
    };
    const saved = await upsertCampaignDb(rec);
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: "campaign_upsert",
      target_entity: "campaign",
      target_id: saved.id,
      new_value: { name: saved.name, channel: saved.channel, spend_inr: saved.spend_inr },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, campaign: saved });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

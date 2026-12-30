import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";
import { hasPermission } from "@/lib/adminTypes";
import { maskPhone } from "@/lib/adminStore";

function maskEmail(email?: string): string {
  if (!email || !email.includes("@")) return "—";
  const [user, dom] = email.split("@");
  return `${user.slice(0, 2)}***@${dom}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "customers:read");
  if (!auth.ok) return auth.response;

  const canSeePii = hasPermission(auth.session, "customers:pii");
  const snap = await buildPlatformSnapshot();
  const q = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";

  const now = Date.now();
  const thirtyDaysMs = 30 * 86_400_000;

  interface AggCustomer {
    key: string;
    name: string;
    phone: string;
    email: string;
    restaurant_name: string;
    tenant_code: string;
    orders_count: number;
    total_spent: number;
    loyalty_points: number;
    first_seen: string;
    last_seen: string;
  }

  const map = new Map<string, AggCustomer>();
  for (const r of snap.restaurants) {
    const st = snap.statesByCode[r.tenant_code] || {};
    for (const c of st.customers || []) {
      const normPhone = String(c.phone || "").replace(/\D/g, "").slice(-10);
      const k = `${r.tenant_code}:${normPhone || c.id}`;
      const prev = map.get(k);
      const visits = Number(c.visit_count || 0);
      const spent = Number(c.total_spent || 0);
      const created = c.created_at || r.created_at;
      if (!prev) {
        map.set(k, {
          key: k,
          name: c.name || "Guest",
          phone: canSeePii ? String(c.phone || "") : maskPhone(c.phone),
          email: canSeePii ? String(c.email || "") : maskEmail(c.email),
          restaurant_name: r.restaurant_name,
          tenant_code: r.tenant_code,
          orders_count: visits,
          total_spent: spent,
          loyalty_points: Number(c.loyalty_points || 0),
          first_seen: created,
          last_seen: created,
        });
      }
    }
  }

  const orderCountsByCustKey = new Map<string, { count: number; lastSeen: string }>();
  for (const o of snap.orders) {
    const rawCustId = (o as unknown as { customer_id?: string }).customer_id;
    const nameKey = o.customer_name || "Guest";
    let matchedKey: string | undefined;
    if (rawCustId) {
      matchedKey = Array.from(map.keys()).find((k) => k.endsWith(`:${rawCustId}`));
    }
    if (!matchedKey && nameKey !== "Guest" && nameKey !== "Walk-in Guest") {
      const matches = Array.from(map.values()).filter(
        (c) =>
          c.tenant_code === o.tenant_code &&
          c.name.toLowerCase() === nameKey.toLowerCase()
      );
      // Only match by name when unambiguous within the same restaurant
      if (matches.length === 1) matchedKey = matches[0].key;
    }
    if (matchedKey) {
      const cur = orderCountsByCustKey.get(matchedKey) || { count: 0, lastSeen: o.created_at };
      cur.count += 1;
      if (Date.parse(o.created_at) > Date.parse(cur.lastSeen)) cur.lastSeen = o.created_at;
      orderCountsByCustKey.set(matchedKey, cur);
    }
  }
  for (const [k, stats] of orderCountsByCustKey.entries()) {
    const rec = map.get(k);
    if (!rec) continue;
    // Take max instead of double-adding visit_count + matched orders
    rec.orders_count = Math.max(rec.orders_count, stats.count);
    if (Date.parse(stats.lastSeen) > Date.parse(rec.last_seen)) {
      rec.last_seen = stats.lastSeen;
    }
  }

  let customers = Array.from(map.values());
  const totalUnique = customers.length;
  const newCount = customers.filter(
    (c) => now - Date.parse(c.first_seen) <= thirtyDaysMs
  ).length;
  const returningCount = customers.filter((c) => c.orders_count >= 2).length;
  const activeCount = customers.filter(
    (c) => now - Date.parse(c.last_seen) <= thirtyDaysMs
  ).length;
  const inactiveCount = Math.max(0, totalUnique - activeCount);
  const repeatRate =
    totalUnique > 0 ? Number(((returningCount / totalUnique) * 100).toFixed(1)) : 0;
  const totalOrdersAcross = customers.reduce((s, c) => s + c.orders_count, 0);
  const totalSpentAcross = customers.reduce((s, c) => s + c.total_spent, 0);

  if (q) {
    customers = customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.restaurant_name.toLowerCase().includes(q) ||
        c.tenant_code.toLowerCase().includes(q)
    );
  }
  customers.sort((a, b) => b.total_spent - a.total_spent || b.orders_count - a.orders_count);

  return NextResponse.json({
    ok: true,
    pii_unmasked: canSeePii,
    customers: customers.slice(0, 250),
    summary: {
      total_unique_customers: totalUnique,
      qr_registered_devices: snap.qr_registered_customers,
      new_customers_30d: newCount,
      returning_customers: returningCount,
      active_customers_30d: activeCount,
      inactive_customers: inactiveCount,
      repeat_purchase_rate: repeatRate,
      avg_orders_per_customer:
        totalUnique > 0 ? Number((totalOrdersAcross / totalUnique).toFixed(2)) : 0,
      avg_clv_inr:
        totalUnique > 0 ? Number((totalSpentAcross / totalUnique).toFixed(2)) : 0,
    },
  });
}

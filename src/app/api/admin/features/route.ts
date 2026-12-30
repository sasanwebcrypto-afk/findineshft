import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  ALL_FEATURE_DEFINITIONS,
  buildPlatformSnapshot,
  listFeatureEventsDb,
} from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "analytics:read");
  if (!auth.ok) return auth.response;

  const [snap, events] = await Promise.all([
    buildPlatformSnapshot(),
    listFeatureEventsDb(1000),
  ]);

  const totalRestaurants = snap.restaurants.length;
  const now = Date.now();
  const sevenDays = 7 * 86_400_000;

  const features = ALL_FEATURE_DEFINITIONS.map((def) => {
    const activeRestaurants = snap.restaurants.filter((r) =>
      r.features_used.includes(def.key)
    );
    const featEvents = events.filter((e) => e.feature_key === def.key);
    const failedEvents = featEvents.filter((e) => e.status === "failure").length;
    const recentEvents = featEvents.filter(
      (e) => now - Date.parse(e.created_at) <= sevenDays
    ).length;

    // Combine explicit logged events with actual qualifying persisted records
    let recordEvents = featEvents.length;
    if (def.key === "pos") {
      recordEvents += snap.orders.filter((o) => o.source === "pos").length;
    } else if (def.key === "qr_ordering") {
      recordEvents += snap.orders.filter((o) => o.source === "qr").length;
    } else if (def.key === "kds") {
      recordEvents += Object.values(snap.statesByCode).reduce(
        (s, st) => s + (Array.isArray(st.kots) ? st.kots.length : 0),
        0
      );
    } else if (def.key === "upi_payments") {
      recordEvents += snap.payments.length;
    } else if (def.key === "gst_billing") {
      recordEvents += snap.orders.filter(
        (o) => o.cgst_amount + o.sgst_amount > 0
      ).length;
    } else if (def.key === "table_management") {
      recordEvents += Object.values(snap.statesByCode).reduce(
        (s, st) => s + (Array.isArray(st.tables) ? st.tables.length : 0),
        0
      );
    } else if (def.key === "inventory") {
      recordEvents += Object.values(snap.statesByCode).reduce(
        (s, st) => s + (Array.isArray(st.ingredients) ? st.ingredients.length : 0),
        0
      );
    } else if (def.key === "recipe_management") {
      recordEvents += Object.values(snap.statesByCode).reduce(
        (s, st) => s + (Array.isArray(st.recipes) ? st.recipes.length : 0),
        0
      );
    } else if (def.key === "coupons") {
      recordEvents += Object.values(snap.statesByCode).reduce(
        (s, st) => s + (Array.isArray(st.coupons) ? st.coupons.length : 0),
        0
      );
    } else if (def.key === "google_reviews") {
      recordEvents += snap.qr_review_sent_count + snap.qr_reviewed_count;
    }

    return {
      key: def.key,
      label: def.label,
      category: def.category,
      restaurants_using: activeRestaurants.length,
      adoption_rate:
        totalRestaurants > 0
          ? Number(((activeRestaurants.length / totalRestaurants) * 100).toFixed(1))
          : 0,
      total_events: recordEvents,
      events_last_7d: recentEvents,
      failed_operations: failedEvents,
      active_users: activeRestaurants.reduce(
        (s, r) => s + Math.max(1, r.staff_count),
        0
      ),
    };
  });

  return NextResponse.json({
    ok: true,
    total_restaurants: totalRestaurants,
    features,
  });
}

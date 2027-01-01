import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";

export async function GET(req: NextRequest) {
  const session = await verifySessionToken(
    req.cookies.get(SESSION_COOKIE_NAME)?.value
  );
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  const guard = await enforceOperationalAccessGuard(session.tenant_code);
  if (!guard.allowed) return guard.response;

  const placeId = req.nextUrl.searchParams.get("placeId")?.trim();
  if (!placeId) {
    return NextResponse.json(
      { error: "placeId query parameter is required" },
      { status: 400 }
    );
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      live: false,
      reviews: [],
      message: "GOOGLE_PLACES_API_KEY not configured; showing synced local reviews.",
    });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
      placeId
    )}&fields=name,rating,user_ratings_total,reviews,url&key=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json();

    if (data.status !== "OK" || !data.result) {
      return NextResponse.json(
        {
          live: false,
          error: data.error_message || `Google Places returned ${data.status}`,
          reviews: [],
        },
        { status: 200 }
      );
    }

    const mapped = (data.result.reviews || []).map(
      (
        r: {
          author_name?: string;
          rating?: number;
          text?: string;
          time?: number;
        },
        idx: number
      ) => ({
        id: `gmb-${placeId}-${r.time || idx}`,
        customer_name: r.author_name || "Google User",
        rating: r.rating || 5,
        comment: r.text || "",
        created_at: r.time
          ? new Date(r.time * 1000).toISOString()
          : new Date().toISOString(),
      })
    );

    return NextResponse.json({
      live: true,
      name: data.result.name,
      rating: data.result.rating,
      user_ratings_total: data.result.user_ratings_total,
      mapsUrl: data.result.url,
      reviews: mapped,
    });
  } catch (err) {
    return NextResponse.json(
      {
        live: false,
        error: err instanceof Error ? err.message : "Failed to fetch Google reviews",
        reviews: [],
      },
      { status: 200 }
    );
  }
}

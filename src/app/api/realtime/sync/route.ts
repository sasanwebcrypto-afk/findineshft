import { NextRequest, NextResponse } from "next/server";
import { authorizeRealtimeContext, listEventsForTopics } from "@/lib/realtimeServer";

/**
 * Gap reconciliation endpoint: returns missed events since `since_version` across
 * authorized topics only, preventing initialization race gaps & reconnect drift.
 */
export async function GET(req: NextRequest) {
  const ctx = await authorizeRealtimeContext(req);
  if (!ctx.ok) {
    return NextResponse.json({ ok: false, error: ctx.error }, { status: ctx.status });
  }

  const sinceVersion = Number(req.nextUrl.searchParams.get("since_version") || 0);
  const { events, latestVersion } = await listEventsForTopics({
    topics: ctx.topics.map((t) => t.topic),
    sinceVersion: Number.isFinite(sinceVersion) ? sinceVersion : 0,
    limit: 150,
  });

  return NextResponse.json(
    {
      ok: true,
      restricted: Boolean(ctx.restricted),
      events,
      latest_version: latestVersion,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

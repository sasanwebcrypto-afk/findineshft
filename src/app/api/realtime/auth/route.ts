import { NextRequest, NextResponse } from "next/server";
import { authorizeRealtimeContext, listEventsForTopics } from "@/lib/realtimeServer";

/**
 * Authenticated bootstrap endpoint for client WebSocket/SSE Realtime connection manager.
 * Returns only opaque HMAC-scoped topics and current server cursor (`latest_version`).
 * Never exposes service-role keys.
 */
export async function GET(req: NextRequest) {
  const ctx = await authorizeRealtimeContext(req);
  if (!ctx.ok) {
    return NextResponse.json({ ok: false, error: ctx.error }, { status: ctx.status });
  }

  const { latestVersion } = await listEventsForTopics({
    topics: ctx.topics.map((t) => t.topic),
    sinceVersion: Number.MAX_SAFE_INTEGER,
    limit: 1,
  });

  return NextResponse.json(
    {
      ok: true,
      auth_scope: ctx.auth_scope,
      tenant_code: ctx.tenant_code || null,
      outlet_id: ctx.outlet_id || null,
      role: ctx.role || null,
      restricted: Boolean(ctx.restricted),
      topics: ctx.topics,
      latest_version: latestVersion,
      supabase_url: process.env.NEXT_PUBLIC_SUPABASE_URL || null,
      supabase_anon_key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || null,
      expires_at: new Date(Date.now() + 55 * 60_000).toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

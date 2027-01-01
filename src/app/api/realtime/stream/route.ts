import { NextRequest, NextResponse } from "next/server";
import {
  authorizeRealtimeContext,
  listEventsForTopics,
  subscribeInProcessRealtime,
} from "@/lib/realtimeServer";

export const dynamic = "force-dynamic";

/**
 * Authenticated Server-Sent Events (SSE) push stream.
 * Used cleanly in local/single-node runtime and automatically as fallback whenever
 * external Supabase WebSocket transport is unavailable or unconfigured.
 */
export async function GET(req: NextRequest) {
  const ctx = await authorizeRealtimeContext(req);
  if (!ctx.ok) {
    return NextResponse.json({ ok: false, error: ctx.error }, { status: ctx.status });
  }

  const topicSet = new Set(ctx.topics.map((t) => t.topic));
  const sinceVersion = Number(req.nextUrl.searchParams.get("since_version") || 0);
  const encoder = new TextEncoder();

  let unsubscribe = () => {};
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
          unsubscribe();
          if (keepAliveTimer) clearInterval(keepAliveTimer);
        }
      };

      const sendEvent = (eventName: string, data: unknown, id?: string) => {
        const lines: string[] = [];
        if (id) lines.push(`id: ${id}`);
        lines.push(`event: ${eventName}`);
        lines.push(`data: ${JSON.stringify(data)}`);
        safeEnqueue(`${lines.join("\n")}\n\n`);
      };

      sendEvent("connected", {
        ok: true,
        auth_scope: ctx.auth_scope,
        topics: ctx.topics,
        timestamp: new Date().toISOString(),
      });

      // Catch up any gap events between initial fetch & stream open
      if (sinceVersion > 0) {
        try {
          const gap = await listEventsForTopics({
            topics: Array.from(topicSet),
            sinceVersion,
            limit: 100,
          });
          for (const ev of gap.events) {
            sendEvent("findine_event", ev, ev.event_id);
          }
        } catch {
          // ignore catch-up read failure
        }
      }

      unsubscribe = subscribeInProcessRealtime((ev) => {
        if (!topicSet.has(ev.channel_topic)) return;
        sendEvent("findine_event", ev, ev.event_id);
      });

      keepAliveTimer = setInterval(() => {
        safeEnqueue(`: keepalive ${Date.now()}\n\n`);
      }, 20_000);

      req.signal.addEventListener("abort", () => {
        closed = true;
        unsubscribe();
        if (keepAliveTimer) clearInterval(keepAliveTimer);
        try {
          controller.close();
        } catch {
          // ignore already closed
        }
      });
    },
    cancel() {
      unsubscribe();
      if (keepAliveTimer) clearInterval(keepAliveTimer);
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

import { NextRequest, NextResponse } from "next/server";
import { logSystemError } from "@/lib/errorMonitor";
import { getRequestIp } from "@/lib/adminAuth";

const recentReports = new Map<string, number>();

export async function POST(req: NextRequest) {
  try {
    const ip = getRequestIp(req);
    const now = Date.now();
    const last = recentReports.get(ip) || 0;
    if (now - last < 1500) {
      return NextResponse.json({ ok: true, throttled: true });
    }
    recentReports.set(ip, now);
    if (recentReports.size > 500) recentReports.clear();

    const body = (await req.json().catch(() => ({}))) as {
      module?: string;
      message?: string;
      digest?: string;
      pathname?: string;
      severity?: "low" | "medium" | "high" | "critical";
    };

    const entry = await logSystemError({
      module: body.module || "frontend",
      severity: body.severity || "high",
      eventType: "client_boundary_error",
      message: body.message || "Unhandled client error",
      ipAddress: ip,
      meta: {
        digest: body.digest || null,
        pathname: body.pathname || null,
      },
    });

    return NextResponse.json({ ok: true, error_id: entry.error_id });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

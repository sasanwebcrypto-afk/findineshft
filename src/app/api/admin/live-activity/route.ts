import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { buildLiveActivityFeed } from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "overview:read");
  if (!auth.ok) return auth.response;
  const limit = Math.min(200, Math.max(10, Number(req.nextUrl.searchParams.get("limit") || 80)));
  const data = await buildLiveActivityFeed(limit);
  return NextResponse.json({ ok: true, ...data });
}

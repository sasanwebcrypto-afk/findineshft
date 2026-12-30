import { NextRequest, NextResponse } from "next/server";
import { listAuditLogsDb, requireAdminAuth } from "@/lib/adminAuth";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "audit:read");
  if (!auth.ok) return auth.response;

  const q = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";
  const result = req.nextUrl.searchParams.get("result") || "all";
  const logs = await listAuditLogsDb(500);

  let filtered = logs;
  if (result !== "all") filtered = filtered.filter((l) => l.result === result);
  if (q) {
    filtered = filtered.filter(
      (l) =>
        l.admin_email.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target_entity.toLowerCase().includes(q) ||
        (l.target_id || "").toLowerCase().includes(q)
    );
  }

  return NextResponse.json({
    ok: true,
    logs: filtered,
    summary: {
      total: logs.length,
      success: logs.filter((l) => l.result === "success").length,
      failure: logs.filter((l) => l.result === "failure").length,
      denied: logs.filter((l) => l.result === "denied").length,
    },
  });
}

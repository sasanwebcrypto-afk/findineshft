import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { buildPlatformSnapshot } from "@/lib/adminAnalytics";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "payments:read");
  if (!auth.ok) return auth.response;

  const snap = await buildPlatformSnapshot();
  const statusFilter = req.nextUrl.searchParams.get("status") || "all";
  const q = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";

  let txs = snap.payments;
  if (statusFilter !== "all") txs = txs.filter((t) => t.status === statusFilter);
  if (q) {
    txs = txs.filter(
      (t) =>
        t.order_ref.toLowerCase().includes(q) ||
        t.merchant_name.toLowerCase().includes(q) ||
        (t.utr || "").toLowerCase().includes(q) ||
        t.upi_vpa.toLowerCase().includes(q)
    );
  }

  const verified = snap.payments.filter((t) => t.status === "VERIFIED");
  const failed = snap.payments.filter((t) => t.status === "FAILED");
  const pending = snap.payments.filter(
    (t) => t.status === "INITIATED" || t.status === "MANUAL_REVIEW"
  );
  const mismatches = snap.payments.filter(
    (t) => t.status === "MANUAL_REVIEW" && !t.utr
  );
  const successRate =
    snap.payments.length > 0
      ? Number(((verified.length / snap.payments.length) * 100).toFixed(1))
      : 0;

  return NextResponse.json({
    ok: true,
    transactions: txs.slice(0, 250),
    connected_merchants: snap.paymentConfigs,
    summary: {
      total_tx: snap.payments.length,
      successful: verified.length,
      failed: failed.length,
      pending: pending.length,
      reconciliation_mismatches: mismatches.length,
      upi_volume_inr: Number(verified.reduce((s, t) => s + t.amount, 0).toFixed(2)),
      pending_volume_inr: Number(pending.reduce((s, t) => s + t.amount, 0).toFixed(2)),
      success_rate: successRate,
      platform_fees_collected_separate: Number(
        snap.restaurants.reduce((s, r) => s + r.collected_fees, 0).toFixed(2)
      ),
      platform_fees_outstanding_separate: Number(
        snap.restaurants.reduce((s, r) => s + r.outstanding_fees, 0).toFixed(2)
      ),
      connected_merchants_count: snap.paymentConfigs.filter((c) => c.enabled).length,
    },
  });
}

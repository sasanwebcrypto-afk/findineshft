import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  settleOrUpdateBillingTransaction,
  verifyWebhookSignature,
} from "@/lib/saasBillingEngine";
import { normalizeTenantCode } from "@/lib/tenantStateStore";

/**
 * Authoritative Billing Payment Webhook & Verified Admin Settlement endpoint.
 * Strictly requires EITHER:
 * 1) Valid HMAC-SHA256 gateway webhook signature (`x-findine-signature` or `x-razorpay-signature`)
 * 2) Authenticated Super Admin session with `billing:manage` permission
 * Never unlocks accounts from unverified frontend payment success claims!
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const sigHeader =
      req.headers.get("x-findine-signature")?.trim() ||
      req.headers.get("x-razorpay-signature")?.trim() ||
      "";
    const rzpSecret = process.env.RAZORPAY_KEY_SECRET || "";
    const sigValid =
      verifyWebhookSignature(rawBody, sigHeader) ||
      (rzpSecret ? verifyWebhookSignature(rawBody, sigHeader, rzpSecret) : false);

    const adminAuth = sigValid ? null : await requireAdminAuth(req, "billing:manage");
    if (!sigValid && !adminAuth?.ok) {
      return NextResponse.json(
        { ok: false, error: "Invalid payment signature or unauthorized webhook caller." },
        { status: 403 }
      );
    }

    const body = JSON.parse(rawBody || "{}") as {
      tenant_code?: string;
      invoice_id?: string;
      tx_id?: string;
      gateway_transaction_id?: string;
      webhook_event_id?: string;
      status?: "PENDING" | "SUCCESS" | "FAILED";
      amount?: number;
      method?: string;
      utr?: string;
      failure_reason?: string;
    };

    const code = normalizeTenantCode(body?.tenant_code);
    if (!code || code === "FN-000000" || !body?.invoice_id || !body?.status) {
      return NextResponse.json(
        { ok: false, error: "tenant_code, invoice_id, and status are required." },
        { status: 400 }
      );
    }

    if (!["PENDING", "SUCCESS", "FAILED"].includes(body.status)) {
      return NextResponse.json(
        { ok: false, error: "status must be PENDING, SUCCESS, or FAILED." },
        { status: 400 }
      );
    }

    const actor = sigValid
      ? "gateway_webhook"
      : adminAuth?.ok
      ? adminAuth.session.email
      : "gateway";

    const result = await settleOrUpdateBillingTransaction({
      tenantCode: code,
      invoiceId: body.invoice_id,
      txId: body.tx_id,
      gatewayTransactionId: body.gateway_transaction_id,
      webhookEventId: body.webhook_event_id,
      status: body.status,
      amount: body.amount,
      method: body.method,
      utr: body.utr,
      failureReason: body.failure_reason,
      actor,
    });

    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      duplicate: Boolean(result.duplicate),
      unlocked: Boolean(result.unlocked),
      message: result.message,
      invoice: result.invoice,
      transaction: result.transaction,
      summary: result.summary || null,
    });
  } catch (err) {
    const { logSystemError } = await import("@/lib/errorMonitor");
    await logSystemError({
      module: "billing_webhook",
      severity: "critical",
      eventType: "webhook_exception",
      message: err instanceof Error ? err.message : "Webhook processing error.",
      statusCode: 500,
    });
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Webhook processing error." },
      { status: 500 }
    );
  }
}

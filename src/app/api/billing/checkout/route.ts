import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  initiateInvoiceCheckout,
  reconcileTenantBilling,
  settleOrUpdateBillingTransaction,
} from "@/lib/saasBillingEngine";
import { normalizeTenantCode } from "@/lib/tenantStateStore";

export async function POST(req: NextRequest) {
  try {
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const adminOk = !session && (await requireAdminAuth(req, "billing:manage")).ok;

    if (!session && !adminOk) {
      return NextResponse.json(
        { ok: false, error: "Authentication required to initiate billing payment." },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      tenant_code?: string;
      invoice_id?: string;
      method?: string;
      idempotency_key?: string;
    };

    const reqCode = normalizeTenantCode(body?.tenant_code);
    const sessionCode = session ? normalizeTenantCode(session.tenant_code) : "";
    if (session && reqCode && reqCode !== "FN-000000" && reqCode !== sessionCode) {
      return NextResponse.json(
        { ok: false, error: "Cross-tenant checkout denied." },
        { status: 403 }
      );
    }

    const targetCode = adminOk ? reqCode : sessionCode;
    if (!targetCode || targetCode === "FN-000000") {
      return NextResponse.json({ ok: false, error: "tenant_code is required." }, { status: 400 });
    }

    // Do not allow ADMIN_BLOCKED accounts to self-unlock via billing checkout
    const pre = await reconcileTenantBilling(targetCode);
    if (!pre) {
      return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
    }
    if (pre.decision.effective_status === "ADMIN_BLOCKED" || pre.decision.effective_status === "SUSPENDED") {
      return NextResponse.json(
        {
          ok: false,
          restricted: true,
          error: "Account is administratively blocked/suspended. Contact Findine support first.",
        },
        { status: 403 }
      );
    }

    const res = await initiateInvoiceCheckout({
      tenantCode: targetCode,
      invoiceId: body?.invoice_id,
      method: body?.method || "upi",
      idempotencyKey: body?.idempotency_key,
    });

    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      duplicate: Boolean(res.duplicate),
      transaction: res.transaction,
      invoice: res.invoice,
      checkout: res.checkout,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to initiate payment." },
      { status: 500 }
    );
  }
}

/**
 * Allows restaurant owner to submit a manual UPI UTR reference for verification.
 * Moves status to PENDING (payment_pending) — NEVER unlocks the account until verified via
 * payment gateway webhook or Super Admin verification.
 */
export async function PATCH(req: NextRequest) {
  try {
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      invoice_id?: string;
      tx_id?: string;
      utr?: string;
      status?: "PENDING" | "FAILED";
      failure_reason?: string;
    };
    const code = normalizeTenantCode(session.tenant_code);
    if (!body.invoice_id) {
      return NextResponse.json({ ok: false, error: "invoice_id is required." }, { status: 400 });
    }
    if (body.status !== "FAILED" && (!body.utr || body.utr.trim().length < 6)) {
      return NextResponse.json(
        { ok: false, error: "Valid UTR reference (at least 6 characters) is required." },
        { status: 400 }
      );
    }

    const res = await settleOrUpdateBillingTransaction({
      tenantCode: code,
      invoiceId: body.invoice_id,
      txId: body.tx_id,
      utr: body.utr?.trim(),
      status: body.status === "FAILED" ? "FAILED" : "PENDING",
      failureReason: body.failure_reason,
      actor: session.email,
    });

    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      unlocked: false,
      message: res.message,
      invoice: res.invoice,
      transaction: res.transaction,
      summary: res.summary || null,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update payment status." },
      { status: 500 }
    );
  }
}

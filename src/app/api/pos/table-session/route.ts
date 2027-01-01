import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { mutateTableSessionAtomic, normalizeTenantCode } from "@/lib/tenantStateStore";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";
import { emitWorkspaceDomainMutation } from "@/lib/realtimeBus";
import type { PaymentMethod } from "@/types/dineos";

/**
 * Staff/Owner authenticated endpoint for persistent Table Session & Consolidated Bill operations:
 * - record_payment (full, partial, split)
 * - close_session (table turnover: close occupancy, free table)
 * - transfer_table (move open session + bill + active orders to another table)
 * - apply_adjustment (discount / service charge / tip / refund)
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      tenant_code?: string;
      type?: "record_payment" | "close_session" | "transfer_table" | "apply_adjustment";
      bill_id?: string;
      session_id?: string;
      table_id?: string;
      to_table_id?: string;
      amount?: number;
      method?: PaymentMethod;
      reference_no?: string;
      payer_label?: string;
      idempotency_key?: string;
      adjustment_type?: "discount" | "service_charge" | "tip" | "refund";
      reason?: string;
      force_close?: boolean;
      next_table_status?: "available" | "cleaning";
    };

    const code = normalizeTenantCode(body?.tenant_code);
    if (!code || code === "FN-000000" || !body?.type) {
      return NextResponse.json(
        { ok: false, error: "tenant_code and action type are required." },
        { status: 400 }
      );
    }

    const session = await verifySessionToken(
      req.cookies.get(SESSION_COOKIE_NAME)?.value
    );
    const adminAuth = session ? null : await requireAdminAuth(req, "tenants:manage");
    if (!session && !adminAuth?.ok) {
      return NextResponse.json(
        { ok: false, error: "Staff authentication required." },
        { status: 401 }
      );
    }
    if (session && normalizeTenantCode(session.tenant_code) !== code) {
      return NextResponse.json(
        { ok: false, error: "Cross-workspace access denied." },
        { status: 403 }
      );
    }
    if (!adminAuth?.ok) {
      const guard = await enforceOperationalAccessGuard(code);
      if (!guard.allowed) return guard.response;
    }

    const actor =
      session?.email || (adminAuth?.ok ? adminAuth.session.email : "staff") || "staff";
    const result = await mutateTableSessionAtomic(code, {
      type: body.type,
      bill_id: body.bill_id,
      session_id: body.session_id,
      table_id: body.table_id,
      to_table_id: body.to_table_id,
      amount: body.amount,
      method: body.method,
      reference_no: body.reference_no,
      payer_label: body.payer_label,
      idempotency_key: body.idempotency_key,
      adjustment_type: body.adjustment_type,
      reason: body.reason,
      force_close: body.force_close,
      next_table_status: body.next_table_status,
      actor,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "Operation failed." },
        { status: 409 }
      );
    }

    if (!result.duplicate) {
      const evtType =
        body.type === "record_payment"
          ? "payment_confirmed"
          : body.type === "close_session" || body.type === "transfer_table"
          ? "table_updated"
          : "order_updated";
      await emitWorkspaceDomainMutation({
        tenantCode: code,
        outletId: result.bill?.outlet_id || undefined,
        tableId: result.session?.table_id || result.bill?.table_id || body.table_id || undefined,
        entityId: result.bill?.id || body.bill_id || body.session_id || undefined,
        eventType: evtType,
        payload: {
          action: body.type,
          bill_id: result.bill?.id || null,
          session_id: result.session?.id || null,
          remaining_balance: result.bill?.remaining_balance ?? null,
        },
        publicQrPayload: {
          action: body.type,
          bill_id: result.bill?.id || null,
          status: result.bill?.status || result.session?.status || null,
          remaining_balance: result.bill?.remaining_balance ?? null,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      session: result.session || null,
      bill: result.bill || null,
      duplicate: Boolean(result.duplicate),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

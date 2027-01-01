import { NextRequest, NextResponse } from "next/server";
import { getRequestIp, logAuditEvent, requireAdminAuth } from "@/lib/adminAuth";
import {
  adminBlockRestaurant,
  adminRemoveTemporaryAccess,
  adminSetTemporaryAccess,
  adminUnblockRestaurant,
  buildAdminBillingAccessOverview,
  istDateTimeToUtcIso,
  settleOrUpdateBillingTransaction,
} from "@/lib/saasBillingEngine";
import { normalizeTenantCode } from "@/lib/tenantStateStore";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "billing:read");
  if (!auth.ok) return auth.response;

  const search = req.nextUrl.searchParams.get("search")?.trim().toLowerCase() || "";
  const statusFilter = req.nextUrl.searchParams.get("status")?.trim().toLowerCase() || "all";

  const overview = await buildAdminBillingAccessOverview();
  let list = overview.restaurants;

  if (search) {
    list = list.filter(
      (r) =>
        r.restaurant_name.toLowerCase().includes(search) ||
        r.owner_name.toLowerCase().includes(search) ||
        r.email.toLowerCase().includes(search) ||
        r.phone.toLowerCase().includes(search) ||
        r.tenant_code.toLowerCase().includes(search) ||
        r.city.toLowerCase().includes(search)
    );
  }

  switch (statusFilter) {
    case "active":
      list = list.filter((r) => r.decision.effective_status === "ACTIVE");
      break;
    case "payment_due":
      list = list.filter((r) => r.decision.effective_status === "PAYMENT_DUE");
      break;
    case "temporarily_blocked":
      list = list.filter(
        (r) => !r.decision.allowed && r.decision.effective_status === "PAYMENT_DUE"
      );
      break;
    case "admin_blocked":
      list = list.filter((r) => r.decision.effective_status === "ADMIN_BLOCKED");
      break;
    case "suspended":
      list = list.filter((r) => r.decision.effective_status === "SUSPENDED");
      break;
    case "temporary_access":
      list = list.filter((r) => r.decision.effective_status === "TEMPORARY_ACCESS");
      break;
    case "upcoming_expiry":
      list = list.filter(
        (r) =>
          (r.days_remaining > 0 && r.days_remaining <= 5) ||
          r.decision.temp_access_active
      );
      break;
    case "overdue_payments":
      list = list.filter((r) => r.decision.has_unpaid_invoice && r.decision.amount_due > 0);
      break;
    default:
      break;
  }

  return NextResponse.json(
    {
      ok: true,
      generated_at: new Date().toISOString(),
      kpis: overview.kpis,
      restaurants: list,
      expiring_temp_access: overview.expiring_temp_access,
      audit_logs: overview.audit_logs,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?:
        | "block"
        | "unblock"
        | "grant_temp_access"
        | "set_access_expiry"
        | "extend_temp_access"
        | "remove_temp_access"
        | "verify_settle_invoice";
      tenant_code?: string;
      reason?: string;
      notes?: string;
      immediate?: boolean;
      scheduled_date?: string;
      scheduled_time?: string;
      start_date?: string;
      start_time?: string;
      expires_date?: string;
      expires_time?: string;
      expires_at_utc?: string;
      invoice_id?: string;
      utr?: string;
      gateway_transaction_id?: string;
    };

    const action = body.action;
    const code = normalizeTenantCode(body.tenant_code);
    if (!action || !code || code === "FN-000000") {
      return NextResponse.json(
        { ok: false, error: "action and tenant_code are required." },
        { status: 400 }
      );
    }

    const permNeeded =
      action === "verify_settle_invoice"
        ? "billing:manage"
        : action === "block"
        ? "tenants:suspend"
        : "tenants:manage";

    const auth = await requireAdminAuth(req, permNeeded);
    if (!auth.ok) return auth.response;

    const adminId = auth.session.sub;
    const adminEmail = auth.session.email;
    const ip = getRequestIp(req);

    if (action === "block") {
      if (!body.reason?.trim()) {
        return NextResponse.json(
          { ok: false, error: "Reason for blocking is required." },
          { status: 400 }
        );
      }
      const isImmediate = body.immediate !== false;
      let scheduledAtUtc: string | null = null;
      if (!isImmediate) {
        if (!body.scheduled_date) {
          return NextResponse.json(
            { ok: false, error: "Scheduled date is required for scheduled block." },
            { status: 400 }
          );
        }
        scheduledAtUtc = istDateTimeToUtcIso(body.scheduled_date, body.scheduled_time || "23:59");
      }

      const updated = await adminBlockRestaurant({
        tenantCode: code,
        adminId,
        adminEmail,
        reason: body.reason.trim(),
        notes: body.notes,
        immediate: isImmediate,
        scheduledAtUtc,
      });
      if (!updated) {
        return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
      }

      await logAuditEvent({
        admin_id: adminId,
        admin_email: adminEmail,
        admin_role: auth.session.role,
        action: isImmediate ? "access_control_block" : "access_control_scheduled_block",
        target_entity: "restaurant_access_control",
        target_id: code,
        new_value: {
          effective_status: updated.decision.effective_status,
          reason: body.reason.trim(),
          scheduled_at: scheduledAtUtc,
        },
        ip_address: ip,
      });

      return NextResponse.json({ ok: true, summary: updated });
    }

    if (action === "unblock") {
      const updated = await adminUnblockRestaurant({
        tenantCode: code,
        adminId,
        adminEmail,
        reason: body.reason,
        notes: body.notes,
      });
      if (!updated) {
        return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
      }

      await logAuditEvent({
        admin_id: adminId,
        admin_email: adminEmail,
        admin_role: auth.session.role,
        action: "access_control_unblock",
        target_entity: "restaurant_access_control",
        target_id: code,
        new_value: {
          effective_status: updated.decision.effective_status,
          reason: body.reason || "Unblocked",
        },
        ip_address: ip,
      });

      return NextResponse.json({ ok: true, summary: updated });
    }

    if (
      action === "grant_temp_access" ||
      action === "set_access_expiry" ||
      action === "extend_temp_access"
    ) {
      if (!body.reason?.trim()) {
        return NextResponse.json(
          { ok: false, error: "Reason for granting temporary access is required." },
          { status: 400 }
        );
      }
      let expiresAtUtc = body.expires_at_utc || "";
      if (!expiresAtUtc) {
        if (!body.expires_date) {
          return NextResponse.json(
            { ok: false, error: "Access expiry date (IST) is required." },
            { status: 400 }
          );
        }
        expiresAtUtc = istDateTimeToUtcIso(body.expires_date, body.expires_time || "23:59");
      }
      const startAtUtc = body.start_date
        ? istDateTimeToUtcIso(body.start_date, body.start_time || "00:00")
        : undefined;

      const updated = await adminSetTemporaryAccess({
        tenantCode: code,
        adminId,
        adminEmail,
        startAtUtc,
        expiresAtUtc,
        reason: body.reason.trim(),
        notes: body.notes,
        actionName: action,
      });
      if (!updated) {
        return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
      }

      await logAuditEvent({
        admin_id: adminId,
        admin_email: adminEmail,
        admin_role: auth.session.role,
        action: `access_control_${action}`,
        target_entity: "restaurant_access_control",
        target_id: code,
        new_value: {
          effective_status: updated.decision.effective_status,
          expires_at_utc: expiresAtUtc,
          reason: body.reason.trim(),
        },
        ip_address: ip,
      });

      return NextResponse.json({ ok: true, summary: updated });
    }

    if (action === "remove_temp_access") {
      const updated = await adminRemoveTemporaryAccess({
        tenantCode: code,
        adminId,
        adminEmail,
        reason: body.reason,
      });
      if (!updated) {
        return NextResponse.json({ ok: false, error: "Restaurant not found." }, { status: 404 });
      }

      await logAuditEvent({
        admin_id: adminId,
        admin_email: adminEmail,
        admin_role: auth.session.role,
        action: "access_control_remove_temp_access",
        target_entity: "restaurant_access_control",
        target_id: code,
        new_value: { effective_status: updated.decision.effective_status },
        ip_address: ip,
      });

      return NextResponse.json({ ok: true, summary: updated });
    }

    if (action === "verify_settle_invoice") {
      if (!body.invoice_id) {
        return NextResponse.json(
          { ok: false, error: "invoice_id is required to settle an invoice." },
          { status: 400 }
        );
      }
      const res = await settleOrUpdateBillingTransaction({
        tenantCode: code,
        invoiceId: body.invoice_id,
        utr: body.utr,
        gatewayTransactionId:
          body.gateway_transaction_id || `adm_${Date.now().toString(36)}`,
        status: "SUCCESS",
        method: "upi",
        actor: adminEmail,
      });
      if (!res.ok) {
        return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
      }

      await logAuditEvent({
        admin_id: adminId,
        admin_email: adminEmail,
        admin_role: auth.session.role,
        action: "admin_verify_settle_invoice",
        target_entity: "billing_invoices",
        target_id: body.invoice_id,
        new_value: {
          tenant_code: code,
          unlocked: res.unlocked,
          utr: body.utr || null,
        },
        ip_address: ip,
      });

      return NextResponse.json({
        ok: true,
        unlocked: res.unlocked,
        message: res.message,
        summary: res.summary,
      });
    }

    return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

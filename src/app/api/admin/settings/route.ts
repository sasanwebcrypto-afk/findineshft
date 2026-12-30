import { NextRequest, NextResponse } from "next/server";
import {
  getRequestIp,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import {
  getPlatformSettingsDb,
  savePlatformSettingsDb,
} from "@/lib/adminStore";
import { hasPermission, type PlatformSettings } from "@/lib/adminTypes";
import { invalidateCache } from "@/lib/fastCache";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "settings:read");
  if (!auth.ok) return auth.response;
  const settings = await getPlatformSettingsDb();
  return NextResponse.json({ ok: true, settings });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminAuth(req, "settings:manage");
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as Partial<PlatformSettings>;
    const current = await getPlatformSettingsDb();

    // Changing the ₹1/order billing rate requires elevated permission + explicit audit
    if (
      body.fee_per_order_inr !== undefined &&
      Number(body.fee_per_order_inr) !== Number(current.fee_per_order_inr) &&
      !hasPermission(auth.session, "settings:billing_rate")
    ) {
      await logAuditEvent({
        admin_id: auth.session.sub,
        admin_email: auth.session.email,
        admin_role: auth.session.role,
        action: "billing_rate_change",
        target_entity: "platform_settings",
        target_id: "default",
        previous_value: { fee_per_order_inr: current.fee_per_order_inr },
        new_value: { fee_per_order_inr: body.fee_per_order_inr },
        ip_address: getRequestIp(req),
        result: "denied",
        reason: "Requires settings:billing_rate permission",
      });
      return NextResponse.json(
        {
          ok: false,
          error: "Elevated permission (settings:billing_rate) required to change the platform fee rate.",
        },
        { status: 403 }
      );
    }

    const allowed: Partial<PlatformSettings> = {};
    if (typeof body.platform_name === "string") allowed.platform_name = body.platform_name.trim().slice(0, 80);
    if (typeof body.brand_tagline === "string") allowed.brand_tagline = body.brand_tagline.trim().slice(0, 160);
    if (typeof body.support_email === "string") allowed.support_email = body.support_email.trim().slice(0, 120);
    if (typeof body.support_phone === "string") allowed.support_phone = body.support_phone.trim().slice(0, 32);
    if (typeof body.primary_color === "string" && /^#[0-9a-fA-F]{6}$/.test(body.primary_color)) {
      allowed.primary_color = body.primary_color;
    }
    if (body.fee_per_order_inr !== undefined) {
      const rate = Number(body.fee_per_order_inr);
      if (!Number.isFinite(rate) || rate < 0 || rate > 1000) {
        return NextResponse.json({ ok: false, error: "Invalid fee rate (0–1000)." }, { status: 400 });
      }
      allowed.fee_per_order_inr = Number(rate.toFixed(2));
    }
    if (Array.isArray(body.eligible_order_statuses) && body.eligible_order_statuses.length > 0) {
      allowed.eligible_order_statuses = body.eligible_order_statuses.map((s) => String(s));
    }
    if (typeof body.exclude_cancelled === "boolean") allowed.exclude_cancelled = body.exclude_cancelled;
    if (typeof body.exclude_refunded === "boolean") allowed.exclude_refunded = body.exclude_refunded;
    if (typeof body.exclude_test_orders === "boolean") allowed.exclude_test_orders = body.exclude_test_orders;
    if (body.session_timeout_hours !== undefined) {
      allowed.session_timeout_hours = Math.max(1, Math.min(168, Math.round(Number(body.session_timeout_hours) || 24)));
    }
    if (body.max_failed_logins !== undefined) {
      allowed.max_failed_logins = Math.max(3, Math.min(20, Math.round(Number(body.max_failed_logins) || 5)));
    }
    if (body.lockout_minutes !== undefined) {
      allowed.lockout_minutes = Math.max(1, Math.min(1440, Math.round(Number(body.lockout_minutes) || 15)));
    }
    if (typeof body.require_2fa_for_super_admin === "boolean") {
      allowed.require_2fa_for_super_admin = body.require_2fa_for_super_admin;
    }
    if (typeof body.maintenance_mode === "boolean") allowed.maintenance_mode = body.maintenance_mode;
    if (typeof body.maintenance_message === "string") {
      allowed.maintenance_message = body.maintenance_message.trim().slice(0, 300);
    }
    if (typeof body.sms_gateway_provider === "string") allowed.sms_gateway_provider = body.sms_gateway_provider.trim().slice(0, 32);
    if (typeof body.email_sender === "string") allowed.email_sender = body.email_sender.trim().slice(0, 120);
    if (typeof body.webhooks_enabled === "boolean") allowed.webhooks_enabled = body.webhooks_enabled;

    const updated = await savePlatformSettingsDb(allowed, auth.session.email);
    invalidateCache("admin:platform-snapshot", true);

    const prevDiff: Record<string, unknown> = {};
    const nextDiff: Record<string, unknown> = {};
    for (const k of Object.keys(allowed) as (keyof PlatformSettings)[]) {
      if (JSON.stringify(current[k]) !== JSON.stringify(updated[k])) {
        prevDiff[k] = current[k];
        nextDiff[k] = updated[k];
      }
    }

    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action:
        allowed.fee_per_order_inr !== undefined &&
        Number(allowed.fee_per_order_inr) !== Number(current.fee_per_order_inr)
          ? "billing_rate_change"
          : "platform_settings_update",
      target_entity: "platform_settings",
      target_id: "default",
      previous_value: prevDiff,
      new_value: nextDiff,
      ip_address: getRequestIp(req),
    });

    return NextResponse.json({ ok: true, settings: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

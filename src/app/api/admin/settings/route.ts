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

    const updated = await savePlatformSettingsDb(body, auth.session.email);
    invalidateCache("admin:platform-snapshot", true);

    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action:
        body.fee_per_order_inr !== undefined &&
        Number(body.fee_per_order_inr) !== Number(current.fee_per_order_inr)
          ? "billing_rate_change"
          : "platform_settings_update",
      target_entity: "platform_settings",
      target_id: "default",
      previous_value: {
        fee_per_order_inr: current.fee_per_order_inr,
        maintenance_mode: current.maintenance_mode,
        email_sender: current.email_sender,
      },
      new_value: {
        fee_per_order_inr: updated.fee_per_order_inr,
        maintenance_mode: updated.maintenance_mode,
        email_sender: updated.email_sender,
      },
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

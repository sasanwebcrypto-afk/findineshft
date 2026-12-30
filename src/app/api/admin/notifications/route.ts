import { NextRequest, NextResponse } from "next/server";
import {
  getRequestIp,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import {
  createAdminNotificationDb,
  listAdminNotificationsDb,
  markAdminNotificationReadDb,
  markAllAdminNotificationsReadDb,
} from "@/lib/adminStore";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "overview:read");
  if (!auth.ok) return auth.response;

  const notifications = await listAdminNotificationsDb(200);
  return NextResponse.json({
    ok: true,
    notifications,
    unread_count: notifications.filter((n) => !n.is_read).length,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminAuth(req, "notifications:manage");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body?.title?.trim() || !body?.message?.trim()) {
      return NextResponse.json(
        { ok: false, error: "title and message are required." },
        { status: 400 }
      );
    }
    const created = await createAdminNotificationDb({
      title: String(body.title).trim(),
      message: String(body.message).trim(),
      severity: body.severity || "info",
      category: body.category || "broadcast",
      target_tenant_code: body.target_tenant_code ? String(body.target_tenant_code).toUpperCase() : null,
      action_url: body.action_url || null,
      created_by: auth.session.email,
    });
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: "admin_notification_create",
      target_entity: "notification",
      target_id: created.id,
      new_value: { title: created.title, severity: created.severity },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, notification: created });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminAuth(req, "notifications:manage");
  if (!auth.ok) return auth.response;
  const body = (await req.json().catch(() => ({}))) as { id?: string; markAll?: boolean };
  if (body.markAll) {
    await markAllAdminNotificationsReadDb();
  } else if (body.id) {
    await markAdminNotificationReadDb(body.id);
  }
  await logAuditEvent({
    admin_id: auth.session.sub,
    admin_email: auth.session.email,
    admin_role: auth.session.role,
    action: body.markAll ? "notifications_mark_all_read" : "notification_mark_read",
    target_entity: "notification",
    target_id: body.id || "all",
    ip_address: getRequestIp(req),
  });
  return NextResponse.json({ ok: true });
}

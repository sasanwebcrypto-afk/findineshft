import { NextRequest, NextResponse } from "next/server";
import {
  getRequestIp,
  logAuditEvent,
  requireAdminAuth,
} from "@/lib/adminAuth";
import {
  listApplicationsDb,
  upsertApplicationDb,
} from "@/lib/adminStore";
import { upsertAdminTenantDb } from "@/lib/tenantAdminStore";
import { invalidateCache } from "@/lib/fastCache";
import type { RestaurantApplication } from "@/lib/adminTypes";

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "tenants:read");
  if (!auth.ok) return auth.response;
  const apps = await listApplicationsDb();
  return NextResponse.json({
    ok: true,
    applications: apps,
    summary: {
      total: apps.length,
      pending: apps.filter((a) => a.status === "pending").length,
      under_review: apps.filter((a) => a.status === "under_review").length,
      approved: apps.filter((a) => a.status === "approved").length,
      rejected: apps.filter((a) => a.status === "rejected").length,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminAuth(req, "applications:manage");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    if (!body?.restaurant_name?.trim() || !body?.owner_name?.trim() || !body?.email?.trim()) {
      return NextResponse.json(
        { ok: false, error: "restaurant_name, owner_name, and email are required." },
        { status: 400 }
      );
    }
    const now = new Date().toISOString();
    const rec: RestaurantApplication = {
      id: `app-${Date.now()}`,
      restaurant_name: String(body.restaurant_name).trim(),
      owner_name: String(body.owner_name).trim(),
      email: String(body.email).trim().toLowerCase(),
      phone: String(body.phone || "").trim(),
      city: String(body.city || "").trim(),
      state_name: String(body.state_name || "").trim(),
      business_category: String(body.business_category || "Cafe & Bistro"),
      gstin: body.gstin ? String(body.gstin).trim() : null,
      fssai_license: body.fssai_license ? String(body.fssai_license).trim() : null,
      outlets_requested: Math.max(1, Number(body.outlets_requested || 1)),
      acquisition_channel: String(body.acquisition_channel || "organic"),
      status: "pending",
      created_at: now,
      updated_at: now,
    };
    const saved = await upsertApplicationDb(rec);
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: "application_create",
      target_entity: "application",
      target_id: saved.id,
      new_value: { restaurant_name: saved.restaurant_name, email: saved.email },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, application: saved });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminAuth(req, "applications:manage");
  if (!auth.ok) return auth.response;
  try {
    const { id, status, review_notes } = (await req.json()) as {
      id?: string;
      status?: RestaurantApplication["status"];
      review_notes?: string;
    };
    if (!id || !status) {
      return NextResponse.json(
        { ok: false, error: "id and status are required." },
        { status: 400 }
      );
    }
    const apps = await listApplicationsDb();
    const existing = apps.find((a) => a.id === id);
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Application not found." }, { status: 404 });
    }
    const updated = await upsertApplicationDb({
      ...existing,
      status,
      review_notes: review_notes ?? existing.review_notes,
      reviewed_by: auth.session.email,
      reviewed_at: new Date().toISOString(),
    });

    if (status === "approved") {
      await upsertAdminTenantDb({
        email: existing.email,
        owner_name: existing.owner_name,
        restaurant_name: existing.restaurant_name,
        phone: existing.phone,
        city: existing.city,
        state_name: existing.state_name,
        acquisition_channel: existing.acquisition_channel,
        is_verified: true,
        verified_at: new Date().toISOString(),
        account_status: "active",
      });
      invalidateCache("admin:platform-snapshot", true);
    }

    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: `application_${status}`,
      target_entity: "application",
      target_id: existing.id,
      previous_value: { status: existing.status },
      new_value: { status, review_notes },
      ip_address: getRequestIp(req),
    });

    return NextResponse.json({ ok: true, application: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

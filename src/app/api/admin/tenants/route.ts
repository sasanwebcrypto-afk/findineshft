import { NextRequest, NextResponse } from "next/server";
import {
  readAdminTenants,
  upsertAdminTenant,
  writeAdminTenants,
} from "@/lib/tenantAdminStore";

export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase();
  const code = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase();
  const tenants = readAdminTenants();

  if (email || code) {
    const match = tenants.find(
      (t) =>
        (email && t.email.toLowerCase() === email) ||
        (code && t.tenant_code.toUpperCase() === code)
    );
    return NextResponse.json({
      ok: true,
      found: Boolean(match),
      blocked: Boolean(match?.blocked),
      tenant: match || null,
    });
  }

  return NextResponse.json({ ok: true, tenants });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.email) {
      return NextResponse.json(
        { ok: false, error: "email is required" },
        { status: 400 }
      );
    }
    const tenant = upsertAdminTenant(body);
    return NextResponse.json({ ok: true, tenant });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, blocked, markSettled, total_orders, settled_income, pending_payment } =
      (await req.json()) as {
        id?: string;
        blocked?: boolean;
        markSettled?: boolean;
        total_orders?: number;
        settled_income?: number;
        pending_payment?: number;
      };

    if (!id) {
      return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    }

    const tenants = readAdminTenants();
    let updatedTenant = null;
    const next = tenants.map((t) => {
      if (t.id !== id) return t;
      const nextSettled = markSettled
        ? t.settled_income + t.pending_payment
        : settled_income ?? t.settled_income;
      const nextPending = markSettled
        ? 0
        : pending_payment ?? t.pending_payment;

      updatedTenant = {
        ...t,
        ...(blocked !== undefined
          ? {
              blocked,
              blocked_at: blocked ? new Date().toISOString() : undefined,
            }
          : {}),
        total_orders: total_orders ?? t.total_orders,
        settled_income: nextSettled,
        pending_payment: nextPending,
        last_active_at: new Date().toISOString(),
      };
      return updatedTenant;
    });

    if (!updatedTenant) {
      return NextResponse.json({ ok: false, error: "Tenant not found" }, { status: 404 });
    }
    writeAdminTenants(next);
    return NextResponse.json({ ok: true, tenant: updatedTenant });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

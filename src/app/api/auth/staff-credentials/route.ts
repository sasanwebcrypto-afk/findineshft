import { NextRequest, NextResponse } from "next/server";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";
import { findAdminTenantDb } from "@/lib/tenantAdminStore";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, role, restName, org_id, tenant_code } =
      (await req.json()) as {
        name?: string;
        email?: string;
        password?: string;
        role?: string;
        restName?: string;
        org_id?: string;
        tenant_code?: string;
      };

    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { ok: false, error: "Valid email is required." },
        { status: 400 }
      );
    }
    if (!password || password.length < 4) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 4 characters." },
        { status: 400 }
      );
    }

    const existing = await getAccountDb(cleanEmail);
    const cleanCode = (tenant_code || existing?.tenant_code || "")
      .trim()
      .toUpperCase();
    const matchedTenant = await findAdminTenantDb({
      email: cleanEmail,
      tenant_code: cleanCode,
    });
    const isRegisteredOwner =
      existing?.role === "owner" ||
      Boolean(
        matchedTenant &&
          matchedTenant.email.toLowerCase() === cleanEmail &&
          (!cleanCode || matchedTenant.tenant_code.toUpperCase() === cleanCode)
      );
    const safeRole = isRegisteredOwner
      ? "owner"
      : role || existing?.role || "waiter";

    await upsertAccountDb({
      ...existing,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      ownerName: name?.trim() || existing?.ownerName || "Staff Member",
      restName: restName?.trim() || existing?.restName || "Findine Workspace",
      org_id: org_id?.trim() || existing?.org_id || "",
      tenant_code: cleanCode,
      role: safeRole,
      verified: true,
      createdAt: existing?.createdAt || new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, email: cleanEmail });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save credentials" },
      { status: 500 }
    );
  }
}

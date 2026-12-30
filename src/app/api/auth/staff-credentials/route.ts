import { NextRequest, NextResponse } from "next/server";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";
import { findAdminTenantDb } from "@/lib/tenantAdminStore";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";

const ALLOWED_STAFF_ROLES = new Set(["manager", "cashier", "kitchen", "waiter"]);

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await requireAdminAuth(req, "tenants:manage");
    const isSuperAdmin = adminAuth.ok;
    const callerSession = await verifySessionToken(
      req.cookies.get(SESSION_COOKIE_NAME)?.value
    );

    if (!isSuperAdmin && !callerSession) {
      return NextResponse.json(
        { ok: false, error: "Authentication required to manage staff credentials." },
        { status: 401 }
      );
    }

    const callerRole = (callerSession?.role || "").toLowerCase();
    if (!isSuperAdmin && callerRole !== "owner" && callerRole !== "manager") {
      return NextResponse.json(
        { ok: false, error: "Access controlled: only Owners or Managers can manage staff credentials." },
        { status: 403 }
      );
    }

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

    const existing = await getAccountDb(cleanEmail);
    const cleanCode = (
      tenant_code ||
      existing?.tenant_code ||
      callerSession?.tenant_code ||
      ""
    )
      .trim()
      .toUpperCase();

    if (
      !isSuperAdmin &&
      callerSession?.tenant_code &&
      cleanCode &&
      callerSession.tenant_code.toUpperCase() !== cleanCode
    ) {
      return NextResponse.json(
        { ok: false, error: "Cross-workspace credential update denied." },
        { status: 403 }
      );
    }

    const matchedTenant = await findAdminTenantDb({
      email: cleanEmail,
      tenant_code: cleanCode,
    });
    const isProtectedRole =
      existing?.role === "super_admin" ||
      existing?.role === "owner" ||
      Boolean(
        matchedTenant &&
          matchedTenant.email.toLowerCase() === cleanEmail &&
          (!cleanCode || matchedTenant.tenant_code.toUpperCase() === cleanCode)
      );

    // Prevent ANY staff credential mutation from touching super_admin or overwriting owners via managers
    if (existing?.role === "super_admin") {
      return NextResponse.json(
        { ok: false, error: "Cannot modify a platform super admin account from staff management." },
        { status: 403 }
      );
    }
    if (isProtectedRole && !isSuperAdmin && callerRole !== "owner") {
      return NextResponse.json(
        { ok: false, error: "Only workspace owners can modify owner credentials." },
        { status: 403 }
      );
    }

    // Require password only when creating a new account; optional when updating role/name
    const wantsPasswordUpdate = typeof password === "string" && password.length > 0;
    if (!existing && (!password || password.length < 6)) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 6 characters for new staff accounts." },
        { status: 400 }
      );
    }
    if (wantsPasswordUpdate && password.length < 6) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    // Strict non-admin staff role allowlist
    const requestedRole = (role || existing?.role || "waiter").toLowerCase();
    const safeRole = isProtectedRole
      ? "owner"
      : ALLOWED_STAFF_ROLES.has(requestedRole)
      ? requestedRole
      : "waiter";

    await upsertAccountDb({
      ...existing,
      email: cleanEmail,
      passwordHash: wantsPasswordUpdate
        ? hashPassword(password)
        : existing!.passwordHash,
      ownerName: name?.trim() || existing?.ownerName || "Staff Member",
      restName: restName?.trim() || existing?.restName || "Findine Workspace",
      org_id: org_id?.trim() || existing?.org_id || "",
      tenant_code: cleanCode,
      role: safeRole,
      verified: true,
      createdAt: existing?.createdAt || new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, email: cleanEmail, role: safeRole });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to save credentials",
      },
      { status: 500 }
    );
  }
}

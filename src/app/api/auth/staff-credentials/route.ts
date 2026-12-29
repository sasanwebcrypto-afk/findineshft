import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";
import { findAdminTenantDb } from "@/lib/tenantAdminStore";
import {
  ADMIN_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/sessionCookie";

const ADMIN_EMAIL = "sasanwebcrypto@gmail.com";
const ADMIN_PASS = "sasanwebcrypto@gmail.com";
const EXPECTED_ADMIN_TOKEN = crypto
  .createHash("sha256")
  .update(`${ADMIN_EMAIL}:${ADMIN_PASS}:findine-admin`)
  .digest("hex");

export async function POST(req: NextRequest) {
  try {
    const adminCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const isSuperAdmin = Boolean(adminCookie && adminCookie === EXPECTED_ADMIN_TOKEN);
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
    if (!password || password.length < 4) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 4 characters." },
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
    const isRegisteredOwner =
      existing?.role === "owner" ||
      Boolean(
        matchedTenant &&
          matchedTenant.email.toLowerCase() === cleanEmail &&
          (!cleanCode || matchedTenant.tenant_code.toUpperCase() === cleanCode)
      );

    // Prevent managers from escalating accounts to owner
    const requestedRole = (role || existing?.role || "waiter").toLowerCase();
    const safeRole = isRegisteredOwner
      ? "owner"
      : !isSuperAdmin && callerRole !== "owner" && requestedRole === "owner"
      ? "manager"
      : requestedRole;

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

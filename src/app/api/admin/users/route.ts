import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  findAdminUserByEmail,
  findAdminUserById,
  getRequestIp,
  hashAdminPassword,
  listAdminUsersDb,
  logAuditEvent,
  requireAdminAuth,
  stripAdminUser,
  upsertAdminUserDb,
} from "@/lib/adminAuth";
import {
  ALL_ADMIN_PERMISSIONS,
  ROLE_LABELS,
  type AdminPermission,
  type AdminRole,
  type AdminUserRecord,
} from "@/lib/adminTypes";

const VALID_PERMS_SET = new Set<string>(ALL_ADMIN_PERMISSIONS);

function sanitizePermissions(
  raw?: Partial<Record<AdminPermission, boolean>>
): Partial<Record<AdminPermission, boolean>> {
  const clean: Partial<Record<AdminPermission, boolean>> = {};
  if (!raw || typeof raw !== "object") return clean;
  for (const [k, v] of Object.entries(raw)) {
    if (VALID_PERMS_SET.has(k) && typeof v === "boolean") {
      clean[k as AdminPermission] = v;
    }
  }
  return clean;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminAuth(req, "users:manage");
  if (!auth.ok) return auth.response;

  const users = await listAdminUsersDb();
  return NextResponse.json({
    ok: true,
    users: users.map(stripAdminUser),
    roles: ROLE_LABELS,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminAuth(req, "users:manage");
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      email?: string;
      name?: string;
      password?: string;
      role?: AdminRole;
      permissions?: Partial<Record<AdminPermission, boolean>>;
    };
    const email = body.email?.trim().toLowerCase() || "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: false, error: "Valid email is required." }, { status: 400 });
    }
    if (!body.name?.trim() || !body.password || body.password.length < 8) {
      return NextResponse.json(
        { ok: false, error: "Name and password (min 8 chars) are required." },
        { status: 400 }
      );
    }
    const existing = await findAdminUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "An admin user with this email already exists." },
        { status: 409 }
      );
    }
    const role: AdminRole =
      body.role && body.role in ROLE_LABELS ? body.role : "read_only_analyst";
    const perms = sanitizePermissions(body.permissions);
    // Only super_admin can create another super_admin or grant users:manage
    if (
      auth.session.role !== "super_admin" &&
      (role === "super_admin" || perms["users:manage"] === true)
    ) {
      return NextResponse.json(
        { ok: false, error: "Only a Super Admin can create Super Admins or grant users:manage." },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();
    const record: AdminUserRecord = {
      id: `adm-${crypto.randomBytes(5).toString("hex")}`,
      email,
      name: body.name.trim(),
      password_hash: hashAdminPassword(body.password),
      role,
      permissions: perms,
      is_active: true,
      two_factor_enabled: false,
      token_version: 1,
      created_at: now,
      updated_at: now,
    };
    const saved = await upsertAdminUserDb(record);
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: "admin_user_create",
      target_entity: "admin_user",
      target_id: saved.id,
      new_value: { email: saved.email, role: saved.role, name: saved.name },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, user: stripAdminUser(saved) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminAuth(req, "users:manage");
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      id?: string;
      role?: AdminRole;
      permissions?: Partial<Record<AdminPermission, boolean>>;
      is_active?: boolean;
      two_factor_enabled?: boolean;
      revoke_sessions?: boolean;
      new_password?: string;
    };
    if (!body.id) {
      return NextResponse.json({ ok: false, error: "id is required." }, { status: 400 });
    }
    if (body.new_password !== undefined && body.new_password.length > 0 && body.new_password.length < 8) {
      return NextResponse.json(
        { ok: false, error: "New password must be at least 8 characters." },
        { status: 400 }
      );
    }
    const existing = await findAdminUserById(body.id);
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Admin user not found." }, { status: 404 });
    }
    // Privilege escalation guard
    const nextRole = body.role && body.role in ROLE_LABELS ? body.role : existing.role;
    const nextPerms = body.permissions ? sanitizePermissions(body.permissions) : existing.permissions;
    if (
      auth.session.role !== "super_admin" &&
      (existing.role === "super_admin" ||
        nextRole === "super_admin" ||
        nextPerms["users:manage"] === true)
    ) {
      return NextResponse.json(
        { ok: false, error: "Only a Super Admin can modify Super Admin accounts or users:manage." },
        { status: 403 }
      );
    }
    // Prevent self-lockout
    if (existing.id === auth.session.sub && (body.is_active === false || nextRole !== existing.role)) {
      return NextResponse.json(
        { ok: false, error: "You cannot deactivate or demote your own admin account." },
        { status: 400 }
      );
    }
    // Prevent removing the last active super_admin
    if (
      existing.role === "super_admin" &&
      (body.is_active === false || nextRole !== "super_admin")
    ) {
      const allUsers = await listAdminUsersDb();
      const otherActiveSupers = allUsers.filter(
        (u) => u.id !== existing.id && u.role === "super_admin" && u.is_active
      );
      if (otherActiveSupers.length === 0) {
        return NextResponse.json(
          { ok: false, error: "Cannot demote or disable the last active Super Admin." },
          { status: 400 }
        );
      }
    }

    const passwordChanged = Boolean(body.new_password && body.new_password.length >= 8);
    const next: AdminUserRecord = {
      ...existing,
      role: nextRole,
      permissions: nextPerms,
      ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
      ...(body.two_factor_enabled !== undefined
        ? { two_factor_enabled: body.two_factor_enabled }
        : {}),
      ...(passwordChanged ? { password_hash: hashAdminPassword(body.new_password!) } : {}),
      token_version:
        body.revoke_sessions || body.is_active === false || body.role || passwordChanged
          ? (existing.token_version || 1) + 1
          : existing.token_version || 1,
    };
    const saved = await upsertAdminUserDb(next);
    await logAuditEvent({
      admin_id: auth.session.sub,
      admin_email: auth.session.email,
      admin_role: auth.session.role,
      action: body.revoke_sessions
        ? "admin_session_revoke"
        : passwordChanged
        ? "admin_password_reset"
        : "admin_user_update",
      target_entity: "admin_user",
      target_id: saved.id,
      previous_value: { role: existing.role, is_active: existing.is_active },
      new_value: { role: saved.role, is_active: saved.is_active, token_version: saved.token_version },
      ip_address: getRequestIp(req),
    });
    return NextResponse.json({ ok: true, user: stripAdminUser(saved) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

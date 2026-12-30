import crypto from "crypto";
import fs from "fs";
import path from "path";
import os from "os";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/adminSession";
import {
  hasPermission,
  resolveEffectivePermissions,
  type AdminPermission,
  type AdminRole,
  type AdminSessionPayload,
  type AdminUserRecord,
  type AuditLogEntry,
  type PublicAdminUser,
} from "@/lib/adminTypes";

const ADMIN_USERS_FILE = path.join(os.tmpdir(), "findine_admin_users.json");
const AUDIT_LOG_FILE = path.join(os.tmpdir(), "findine_admin_audit_logs.json");
const LOGIN_ATTEMPTS_FILE = path.join(os.tmpdir(), "findine_admin_login_attempts.json");

interface LoginAttemptRec {
  key: string;
  attempts: number;
  locked_until?: string | null;
  last_attempt_at: string;
}

export function getRequestIp(req: NextRequest): string {
  // Prefer Vercel-verified IP header; otherwise take rightmost forwarded hop to resist client spoofing
  const vercelIp = req.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "unknown";
}

export function hashAdminPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  // Colon-delimited format avoids dotenv-expand `$` interpolation issues
  return `scrypt:${salt}:${derived}`;
}

export function verifyAdminPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  if (storedHash.startsWith("scrypt$") || storedHash.startsWith("scrypt:")) {
    const sep = storedHash.startsWith("scrypt:") ? ":" : "$";
    const parts = storedHash.split(sep);
    if (parts.length !== 3) return false;
    const [, salt, hex] = parts;
    if (!salt || !hex) return false;
    try {
      const expected = Buffer.from(hex, "hex");
      const actual = crypto.scryptSync(password, salt, expected.length);
      if (expected.length !== actual.length) return false;
      return crypto.timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }
  return false;
}

export function stripAdminUser(user: AdminUserRecord): PublicAdminUser {
  const { password_hash: _ignored, ...rest } = user;
  void _ignored;
  return rest;
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(filePath: string, value: T): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf8");
  } catch {
    // ignore read-only fs errors
  }
}

export async function listAdminUsersDb(): Promise<AdminUserRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_users")
        .select("*")
        .order("created_at", { ascending: true });
      if (Array.isArray(data) && data.length > 0) {
        return data as AdminUserRecord[];
      }
    } catch {
      // fallback to local tmpdir
    }
  }
  return readJsonFile<AdminUserRecord[]>(ADMIN_USERS_FILE, []);
}

export async function findAdminUserByEmail(
  email: string
): Promise<AdminUserRecord | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_users")
        .select("*")
        .eq("email", clean)
        .limit(1)
        .maybeSingle();
      if (data) return data as AdminUserRecord;
    } catch {
      // fallback
    }
  }
  const local = readJsonFile<AdminUserRecord[]>(ADMIN_USERS_FILE, []);
  return local.find((u) => u.email.toLowerCase() === clean) || null;
}

export async function findAdminUserById(id: string): Promise<AdminUserRecord | null> {
  if (!id) return null;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_users")
        .select("*")
        .eq("id", id)
        .limit(1)
        .maybeSingle();
      if (data) return data as AdminUserRecord;
    } catch {
      // fallback
    }
  }
  const local = readJsonFile<AdminUserRecord[]>(ADMIN_USERS_FILE, []);
  return local.find((u) => u.id === id) || null;
}

export async function upsertAdminUserDb(user: AdminUserRecord): Promise<AdminUserRecord> {
  const clean: AdminUserRecord = {
    ...user,
    email: user.email.trim().toLowerCase(),
    updated_at: new Date().toISOString(),
  };
  const local = readJsonFile<AdminUserRecord[]>(ADMIN_USERS_FILE, []);
  const idx = local.findIndex(
    (u) => u.id === clean.id || u.email.toLowerCase() === clean.email
  );
  const next =
    idx >= 0
      ? local.map((u, i) => (i === idx ? clean : u))
      : [...local, clean];
  writeJsonFile(ADMIN_USERS_FILE, next);

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_users").upsert(clean, { onConflict: "id" });
    } catch {
      // ignore if migration not yet run
    }
  }
  return clean;
}

export async function checkAdminLoginRateLimit(
  key: string,
  maxAttempts = 5,
  lockoutMinutes = 15
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  let rec: LoginAttemptRec | null = null;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_login_attempts")
        .select("*")
        .eq("key", key)
        .maybeSingle();
      if (data) rec = data as LoginAttemptRec;
    } catch {
      // fallback
    }
  }
  if (!rec) {
    const all = readJsonFile<Record<string, LoginAttemptRec>>(LOGIN_ATTEMPTS_FILE, {});
    rec = all[key] || null;
  }
  if (rec?.locked_until) {
    const lockedMs = Date.parse(rec.locked_until);
    if (Number.isFinite(lockedMs) && lockedMs > now) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((lockedMs - now) / 1000),
      };
    }
  }
  if (rec && rec.attempts >= maxAttempts) {
    const lastMs = Date.parse(rec.last_attempt_at);
    if (Number.isFinite(lastMs) && now - lastMs < lockoutMinutes * 60_000) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((lockoutMinutes * 60_000 - (now - lastMs)) / 1000),
      };
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

export async function recordAdminLoginFailure(
  key: string,
  maxAttempts = 5,
  lockoutMinutes = 15
): Promise<void> {
  const now = new Date();
  let prev: LoginAttemptRec | null = null;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_login_attempts")
        .select("*")
        .eq("key", key)
        .maybeSingle();
      if (data) prev = data as LoginAttemptRec;
    } catch {
      // fallback to local
    }
  }
  const all = readJsonFile<Record<string, LoginAttemptRec>>(LOGIN_ATTEMPTS_FILE, {});
  if (!prev) prev = all[key] || null;
  const stale =
    !prev || now.getTime() - Date.parse(prev.last_attempt_at || "") > lockoutMinutes * 60_000;
  const attempts = stale ? 1 : prev.attempts + 1;
  const lockedUntil =
    attempts >= maxAttempts
      ? new Date(now.getTime() + lockoutMinutes * 60_000).toISOString()
      : null;
  const next: LoginAttemptRec = {
    key,
    attempts,
    locked_until: lockedUntil,
    last_attempt_at: now.toISOString(),
  };
  all[key] = next;
  writeJsonFile(LOGIN_ATTEMPTS_FILE, all);

  if (sb) {
    try {
      await sb.from("findine_admin_login_attempts").upsert(next, { onConflict: "key" });
    } catch {
      // ignore if migration not yet run
    }
  }
}

export async function clearAdminLoginAttempts(key: string): Promise<void> {
  const all = readJsonFile<Record<string, LoginAttemptRec>>(LOGIN_ATTEMPTS_FILE, {});
  if (all[key]) {
    delete all[key];
    writeJsonFile(LOGIN_ATTEMPTS_FILE, all);
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_login_attempts").delete().eq("key", key);
    } catch {
      // ignore
    }
  }
}

/**
 * Authenticates an admin login attempt strictly from:
 * 1. Environment-configured bootstrap super admin (FINDINE_ADMIN_EMAIL + FINDINE_ADMIN_PASSWORD / _HASH)
 *    — checked first for the bootstrap root email so env credential rotations always take effect.
 * 2. findine_admin_users (DB-backed RBAC with salted scrypt)
 *
 * ZERO hardcoded credentials and ZERO auto-promotion from restaurant accounts.
 */
export async function authenticateAdminCredentials(
  rawEmail: string,
  password: string,
  ip: string
): Promise<AdminUserRecord | null> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !password) return null;

  // 1. Environment-configured bootstrap super admin (supports rotation)
  const envEmail = process.env.FINDINE_ADMIN_EMAIL?.trim().toLowerCase() || "";
  const envPass = process.env.FINDINE_ADMIN_PASSWORD || "";
  const envHash = process.env.FINDINE_ADMIN_PASSWORD_HASH || "";
  if (envEmail && email === envEmail && (envPass || envHash)) {
    let valid = false;
    if (envHash) {
      valid = verifyAdminPassword(password, envHash);
    } else if (envPass) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPass);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    }
    if (valid) {
      const existing = await findAdminUserById("adm-bootstrap-root");
      const now = new Date().toISOString();
      const bootstrap: AdminUserRecord = {
        id: "adm-bootstrap-root",
        email: envEmail,
        name: process.env.FINDINE_ADMIN_NAME?.trim() || existing?.name || "Findine Super Admin",
        password_hash: envHash || hashAdminPassword(envPass),
        role: "super_admin",
        permissions: {},
        is_active: true,
        two_factor_enabled: existing?.two_factor_enabled || false,
        token_version: existing?.token_version || 1,
        last_login_at: now,
        last_login_ip: ip,
        created_at: existing?.created_at || now,
        updated_at: now,
      };
      return upsertAdminUserDb(bootstrap);
    }
    // If env bootstrap is explicitly configured for this email and failed, deny fallback
    return null;
  }

  // 2. DB-backed admin users table
  const dbUser = await findAdminUserByEmail(email);
  if (dbUser) {
    if (!dbUser.is_active) return null;
    if (!verifyAdminPassword(password, dbUser.password_hash)) return null;
    return upsertAdminUserDb({
      ...dbUser,
      last_login_at: new Date().toISOString(),
      last_login_ip: ip,
    });
  }

  return null;
}

export async function getAdminSessionFromRequest(
  req: NextRequest
): Promise<AdminSessionPayload | null> {
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const payload = await verifyAdminSession(token);
  if (!payload) return null;

  // Check revocation / role freshness against DB
  const dbUser = await findAdminUserById(payload.sub);
  if (dbUser) {
    if (!dbUser.is_active) return null;
    if (dbUser.token_version !== payload.tv) return null;
    return {
      ...payload,
      role: dbUser.role,
      name: dbUser.name,
      permissions: resolveEffectivePermissions(dbUser.role, dbUser.permissions),
    };
  }
  // Fail closed when user record is missing, except env-configured bootstrap root
  const envEmail = process.env.FINDINE_ADMIN_EMAIL?.trim().toLowerCase() || "";
  if (
    payload.sub === "adm-bootstrap-root" &&
    envEmail &&
    payload.email.toLowerCase() === envEmail
  ) {
    return payload;
  }
  return null;
}

export async function requireAdminAuth(
  req: NextRequest,
  requiredPermission?: AdminPermission
): Promise<
  | { ok: true; session: AdminSessionPayload }
  | { ok: false; response: NextResponse }
> {
  const session = await getAdminSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Administrator authentication required." },
        { status: 401 }
      ),
    };
  }
  if (requiredPermission && !hasPermission(session, requiredPermission)) {
    await logAuditEvent({
      admin_id: session.sub,
      admin_email: session.email,
      admin_role: session.role,
      action: "permission_denied",
      target_entity: requiredPermission,
      ip_address: getRequestIp(req),
      result: "denied",
      reason: `Missing required permission: ${requiredPermission}`,
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: `Forbidden: missing permission "${requiredPermission}".`,
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, session };
}

export async function logAuditEvent(input: {
  admin_id: string;
  admin_email: string;
  admin_role: AdminRole | string;
  action: string;
  target_entity: string;
  target_id?: string | null;
  previous_value?: Record<string, unknown> | null;
  new_value?: Record<string, unknown> | null;
  ip_address?: string | null;
  result?: "success" | "failure" | "denied";
  reason?: string | null;
}): Promise<AuditLogEntry> {
  const entry: AuditLogEntry = {
    id: `aud-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    admin_id: input.admin_id,
    admin_email: input.admin_email,
    admin_role: input.admin_role,
    action: input.action,
    target_entity: input.target_entity,
    target_id: input.target_id || null,
    previous_value: input.previous_value || null,
    new_value: input.new_value || null,
    ip_address: input.ip_address || null,
    result: input.result || "success",
    reason: input.reason || null,
    created_at: new Date().toISOString(),
  };

  const existing = readJsonFile<AuditLogEntry[]>(AUDIT_LOG_FILE, []);
  writeJsonFile(AUDIT_LOG_FILE, [entry, ...existing].slice(0, 1000));

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_admin_audit_logs").insert(entry);
    } catch {
      // ignore if migration not yet applied
    }
  }
  return entry;
}

export async function listAuditLogsDb(limit = 300): Promise<AuditLogEntry[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_admin_audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (Array.isArray(data) && data.length > 0) {
        return data as AuditLogEntry[];
      }
    } catch {
      // fallback
    }
  }
  return readJsonFile<AuditLogEntry[]>(AUDIT_LOG_FILE, []).slice(0, limit);
}

export function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  // Protect against spreadsheet formula injection (including leading whitespace)
  const neutralized = /^\s*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(csvCell).join(","),
    ...rows.map((r) => r.map(csvCell).join(",")),
  ].join("\n");
}

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getCached, invalidateCache, setCached } from "@/lib/fastCache";
import { normalizeTenantCode, pushCustomerAtomic } from "@/lib/tenantStateStore";
import { emitWorkspaceDomainMutation } from "@/lib/realtimeBus";

export interface IpCustomerRecord {
  name: string;
  phone: string;
  email?: string;
  ip: string;
  deviceId?: string;
  orgId?: string;
  tenantCode?: string;
  registeredAt: string;
  reviewLinkSent?: boolean;
  reviewLinkSentAt?: string;
  hasReviewed?: boolean;
  reviewedAt?: string;
}

interface RegistryStore {
  byDevice: Record<string, IpCustomerRecord>;
  byPhone: Record<string, IpCustomerRecord>;
}

const QR_DEVICE_COOKIE = "findine_qr_device";
const REGISTRY_FILE = path.join(os.tmpdir(), "dineos_qr_device_registry_v3.json");
const CUSTOMER_CACHE_TTL_MS = 15_000;

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "127.0.0.1";
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-10);
}

function getDeviceId(req: NextRequest): string {
  const raw = req.cookies.get(QR_DEVICE_COOKIE)?.value || "";
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}

function readRegistry(): RegistryStore {
  try {
    if (fs.existsSync(REGISTRY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REGISTRY_FILE, "utf8"));
      return {
        byDevice: parsed.byDevice || {},
        byPhone: parsed.byPhone || {},
      };
    }
  } catch {
    // ignore read error
  }
  return { byDevice: {}, byPhone: {} };
}

function writeRegistry(data: RegistryStore) {
  try {
    fs.writeFileSync(REGISTRY_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // ignore write error
  }
}

function encodeQrRole(rec: IpCustomerRecord): string {
  const flags = [
    "qr_customer",
    rec.reviewLinkSent ? "sent" : "",
    rec.hasReviewed ? "reviewed" : "",
  ].filter(Boolean);
  return flags.join("|");
}

function fromDbRow(
  row: Record<string, unknown>,
  fallbackIp = "127.0.0.1"
): IpCustomerRecord {
  const roleStr = String(row.role || "");
  const parts = new Set(roleStr.split("|"));
  const updatedAt = String(row.updated_at || new Date().toISOString());
  const rawKey = String(row.ip || "");
  const deviceId = rawKey.startsWith("qrdev:") ? rawKey.slice(6) : undefined;
  return {
    name: String(row.name || "Guest"),
    phone: String(row.phone || ""),
    email: row.email ? String(row.email) : "",
    ip: fallbackIp,
    deviceId,
    orgId: row.tenant_code ? String(row.tenant_code) : undefined,
    registeredAt: updatedAt,
    reviewLinkSent: parts.has("sent"),
    hasReviewed: parts.has("reviewed"),
  };
}

async function syncCustomerToSupabase(rec: IpCustomerRecord): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const now = rec.registeredAt || new Date().toISOString();
  const role = encodeQrRole(rec);
  const phoneKey = normalizePhone(rec.phone);
  const rows: Record<string, unknown>[] = [];
  // Store strictly by per-device ID (never by shared Wi-Fi IP) so two different
  // mobiles on the same Wi-Fi/NAT never inherit each other's customer session.
  if (rec.deviceId) {
    rows.push({
      ip: `qrdev:${rec.deviceId}`,
      email: rec.email || "",
      name: rec.name,
      phone: rec.phone,
      role,
      tenant_code: rec.orgId || "",
      updated_at: now,
    });
  }
  if (phoneKey) {
    rows.push({
      ip: `qrphone:${phoneKey}`,
      email: rec.email || "",
      name: rec.name,
      phone: rec.phone,
      role,
      tenant_code: rec.orgId || "",
      updated_at: now,
    });
  }
  if (rows.length > 0) {
    try {
      await sb.from("findine_ip_sessions").upsert(rows, { onConflict: "ip" });
    } catch {
      // ignore fallback errors
    }
  }
}

import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const deviceId = getDeviceId(req);
  const allParam = req.nextUrl.searchParams.get("all");
  const filterOrgId = req.nextUrl.searchParams.get("orgId")?.trim() || "";
  const registry = readRegistry();

  if (allParam === "1") {
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const adminOk = session ? false : (await requireAdminAuth(req, "customers:read")).ok;
    if (!session && !adminOk) {
      return NextResponse.json(
        { ok: false, error: "Authentication required to list customers." },
        { status: 401 }
      );
    }
    let customers = Object.values(registry.byPhone);
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        let query = sb
          .from("findine_ip_sessions")
          .select("*")
          .like("ip", "qrphone:%");
        if (filterOrgId) {
          query = query.eq("tenant_code", filterOrgId);
        }
        const { data } = await query
          .order("updated_at", { ascending: false })
          .limit(300);
        if (Array.isArray(data) && data.length > 0) {
          customers = data.map((r) => fromDbRow(r as Record<string, unknown>, ip));
        }
      } catch {
        // fallback to tmpdir
      }
    }
    if (filterOrgId && customers.some((c) => c.orgId)) {
      customers = customers.filter((c) => !c.orgId || c.orgId === filterOrgId);
    }
    return NextResponse.json({
      ok: true,
      customers,
    });
  }

  // Only look up customer by THIS device's HttpOnly cookie — never expose arbitrary ?phone= lookups!
  if (!deviceId) {
    return NextResponse.json({ registered: false, ip });
  }
  const phoneKey = "";

  const cacheKey = `qrcust:${deviceId || ""}:${phoneKey || ""}`;
  const cached = getCached<IpCustomerRecord | null>(cacheKey);
  if (cached) {
    if (cached.value) {
      return NextResponse.json({ registered: true, ip, customer: cached.value });
    }
    return NextResponse.json({ registered: false, ip });
  }

  let record: IpCustomerRecord | null =
    (deviceId ? registry.byDevice[deviceId] : undefined) ||
    (phoneKey ? registry.byPhone[phoneKey] : undefined) ||
    null;

  if (!record) {
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const lookupKeys = [
          ...(deviceId ? [`qrdev:${deviceId}`] : []),
          ...(phoneKey ? [`qrphone:${phoneKey}`] : []),
        ];
        if (lookupKeys.length > 0) {
          const { data } = await sb
            .from("findine_ip_sessions")
            .select("*")
            .in("ip", lookupKeys)
            .limit(2);
          if (Array.isArray(data) && data.length > 0) {
            const best =
              (deviceId &&
                data.find((d) => String(d.ip) === `qrdev:${deviceId}`)) ||
              (phoneKey &&
                data.find((d) => String(d.ip) === `qrphone:${phoneKey}`)) ||
              data[0];
            record = fromDbRow(best as Record<string, unknown>, ip);
          }
        }
      } catch {
        // fallback
      }
    }
  }

  setCached(cacheKey, record, CUSTOMER_CACHE_TTL_MS);

  if (record) {
    return NextResponse.json({ registered: true, ip, customer: record });
  }
  return NextResponse.json({ registered: false, ip });
}

export async function POST(req: NextRequest) {
  try {
    const { name, phone, email, orgId, tenantCode } = (await req.json()) as {
      name?: string;
      phone?: string;
      email?: string;
      orgId?: string;
      tenantCode?: string;
    };
    if (!name?.trim() || !phone?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Name and mobile number are required" },
        { status: 400 }
      );
    }
    const ip = getClientIp(req);
    const existingDeviceId = getDeviceId(req);
    const deviceId = existingDeviceId || crypto.randomBytes(16).toString("hex");
    const registry = readRegistry();
    const phoneKey = normalizePhone(phone);
    const existing = phoneKey ? registry.byPhone[phoneKey] : undefined;

    const record: IpCustomerRecord = {
      ...existing,
      name: name.trim(),
      phone: phone.trim(),
      email: email?.trim() || existing?.email || "",
      ip,
      deviceId,
      orgId: orgId || existing?.orgId,
      tenantCode: normalizeTenantCode(tenantCode) || existing?.tenantCode,
      registeredAt: existing?.registeredAt || new Date().toISOString(),
    };
    registry.byDevice[deviceId] = record;
    if (phoneKey) registry.byPhone[phoneKey] = record;
    writeRegistry(registry);
    invalidateCache("qrcust:", true);
    await syncCustomerToSupabase(record);

    const tc = normalizeTenantCode(tenantCode);
    if (tc && tc !== "FN-000000") {
      await pushCustomerAtomic(tc, {
        name: record.name,
        phone: record.phone,
        email: record.email,
        tags: ["QR Guest"],
      });
      await emitWorkspaceDomainMutation({
        tenantCode: tc,
        entityId: record.phone,
        eventType: "customer_registered",
        payload: { name: record.name },
      }).catch(() => {});
    }

    const res = NextResponse.json({ ok: true, registered: true, ip, customer: record });
    res.cookies.set(QR_DEVICE_COOKIE, deviceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { phone, hasReviewed, reviewLinkSent } = (await req.json()) as {
      phone?: string;
      hasReviewed?: boolean;
      reviewLinkSent?: boolean;
    };
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const ip = getClientIp(req);
    const deviceId = getDeviceId(req);
    if (!deviceId && !session) {
      return NextResponse.json(
        { ok: false, error: "Device cookie or staff authentication required." },
        { status: 401 }
      );
    }
    const registry = readRegistry();
    const phoneKey = session && phone ? normalizePhone(phone) : "";
    let existing: IpCustomerRecord | undefined =
      (deviceId ? registry.byDevice[deviceId] : undefined) ||
      (phoneKey ? registry.byPhone[phoneKey] : undefined);

    if (!existing) {
      const sb = getSupabaseAdmin();
      if (sb) {
        try {
          const lookupKeys = [
            ...(deviceId ? [`qrdev:${deviceId}`] : []),
            ...(phoneKey ? [`qrphone:${phoneKey}`] : []),
          ];
          if (lookupKeys.length > 0) {
            const { data } = await sb
              .from("findine_ip_sessions")
              .select("*")
              .in("ip", lookupKeys)
              .limit(1);
            if (Array.isArray(data) && data.length > 0) {
              existing = fromDbRow(data[0] as Record<string, unknown>, ip);
            }
          }
        } catch {
          // ignore
        }
      }
    }

    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Customer session not found" },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const updated: IpCustomerRecord = {
      ...existing,
      deviceId: existing.deviceId || deviceId || undefined,
      ...(hasReviewed !== undefined
        ? { hasReviewed, reviewedAt: hasReviewed ? now : existing.reviewedAt }
        : {}),
      ...(reviewLinkSent !== undefined
        ? {
            reviewLinkSent,
            reviewLinkSentAt: reviewLinkSent ? now : existing.reviewLinkSentAt,
          }
        : {}),
    };

    if (updated.deviceId) registry.byDevice[updated.deviceId] = updated;
    const existingPhoneKey = normalizePhone(existing.phone);
    if (existingPhoneKey) registry.byPhone[existingPhoneKey] = updated;
    writeRegistry(registry);
    invalidateCache("qrcust:", true);
    await syncCustomerToSupabase(updated);

    return NextResponse.json({ ok: true, customer: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

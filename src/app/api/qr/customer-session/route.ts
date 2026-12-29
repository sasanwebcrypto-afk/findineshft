import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getCached, invalidateCache, setCached } from "@/lib/fastCache";
import { normalizeTenantCode, pushCustomerAtomic } from "@/lib/tenantStateStore";

export interface IpCustomerRecord {
  name: string;
  phone: string;
  email?: string;
  ip: string;
  orgId?: string;
  tenantCode?: string;
  registeredAt: string;
  reviewLinkSent?: boolean;
  reviewLinkSentAt?: string;
  hasReviewed?: boolean;
  reviewedAt?: string;
}

interface RegistryStore {
  byIp: Record<string, IpCustomerRecord>;
  byPhone: Record<string, IpCustomerRecord>;
}

const REGISTRY_FILE = path.join(os.tmpdir(), "dineos_qr_ip_registry_v2.json");
const LEGACY_FILE = path.join(os.tmpdir(), "dineos_qr_ip_registry.json");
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

function readRegistry(): RegistryStore {
  try {
    if (fs.existsSync(REGISTRY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REGISTRY_FILE, "utf8"));
      return {
        byIp: parsed.byIp || {},
        byPhone: parsed.byPhone || {},
      };
    }
    if (fs.existsSync(LEGACY_FILE)) {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_FILE, "utf8")) as Record<
        string,
        IpCustomerRecord
      >;
      const byPhone: Record<string, IpCustomerRecord> = {};
      Object.values(legacy).forEach((rec) => {
        const key = normalizePhone(rec.phone);
        if (key) byPhone[key] = rec;
      });
      return { byIp: legacy, byPhone };
    }
  } catch {
    // ignore read error
  }
  return { byIp: {}, byPhone: {} };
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
  const rawIp = String(row.ip || "")
    .replace(/^qr:/, "")
    .replace(/^qrphone:/, "");
  return {
    name: String(row.name || "Guest"),
    phone: String(row.phone || ""),
    email: row.email ? String(row.email) : "",
    ip: rawIp && !rawIp.match(/^\d{10}$/) ? rawIp : fallbackIp,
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
  if (rec.ip) {
    rows.push({
      ip: `qr:${rec.ip}`,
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

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const phoneParam = req.nextUrl.searchParams.get("phone") || "";
  const allParam = req.nextUrl.searchParams.get("all");
  const filterOrgId = req.nextUrl.searchParams.get("orgId")?.trim() || "";
  const registry = readRegistry();

  if (allParam === "1") {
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

  const phoneKey = normalizePhone(phoneParam);
  const cacheKey = `qrcust:${phoneKey || ip}`;
  const cached = getCached<IpCustomerRecord | null>(cacheKey);
  if (cached) {
    if (cached.value) {
      return NextResponse.json({ registered: true, ip, customer: cached.value });
    }
    return NextResponse.json({ registered: false, ip });
  }

  let record: IpCustomerRecord | null =
    (phoneKey ? registry.byPhone[phoneKey] : undefined) || registry.byIp[ip] || null;

  if (!record) {
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const lookupKeys = [
          ...(phoneKey ? [`qrphone:${phoneKey}`] : []),
          `qr:${ip}`,
        ];
        const { data } = await sb
          .from("findine_ip_sessions")
          .select("*")
          .in("ip", lookupKeys)
          .limit(2);
        if (Array.isArray(data) && data.length > 0) {
          const best =
            (phoneKey &&
              data.find((d) => String(d.ip) === `qrphone:${phoneKey}`)) ||
            data[0];
          record = fromDbRow(best as Record<string, unknown>, ip);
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
    const registry = readRegistry();
    const phoneKey = normalizePhone(phone);
    const existing =
      (phoneKey ? registry.byPhone[phoneKey] : undefined) || registry.byIp[ip];

    const record: IpCustomerRecord = {
      ...existing,
      name: name.trim(),
      phone: phone.trim(),
      email: email?.trim() || existing?.email || "",
      ip,
      orgId: orgId || existing?.orgId,
      tenantCode: normalizeTenantCode(tenantCode) || existing?.tenantCode,
      registeredAt: existing?.registeredAt || new Date().toISOString(),
    };
    registry.byIp[ip] = record;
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
    }

    return NextResponse.json({ ok: true, registered: true, ip, customer: record });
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
    const ip = getClientIp(req);
    const registry = readRegistry();
    const phoneKey = phone ? normalizePhone(phone) : "";
    let existing: IpCustomerRecord | undefined =
      (phoneKey ? registry.byPhone[phoneKey] : undefined) || registry.byIp[ip];

    if (!existing) {
      const sb = getSupabaseAdmin();
      if (sb) {
        try {
          const lookupKeys = [
            ...(phoneKey ? [`qrphone:${phoneKey}`] : []),
            `qr:${ip}`,
          ];
          const { data } = await sb
            .from("findine_ip_sessions")
            .select("*")
            .in("ip", lookupKeys)
            .limit(1);
          if (Array.isArray(data) && data.length > 0) {
            existing = fromDbRow(data[0] as Record<string, unknown>, ip);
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

    registry.byIp[existing.ip] = updated;
    registry.byIp[ip] = updated;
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

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

export interface IpCustomerRecord {
  name: string;
  phone: string;
  email?: string;
  ip: string;
  orgId?: string;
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

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const phoneParam = req.nextUrl.searchParams.get("phone") || "";
  const allParam = req.nextUrl.searchParams.get("all");
  const registry = readRegistry();

  if (allParam === "1") {
    return NextResponse.json({
      ok: true,
      customers: Object.values(registry.byPhone),
    });
  }

  const phoneKey = normalizePhone(phoneParam);
  const record =
    (phoneKey ? registry.byPhone[phoneKey] : undefined) || registry.byIp[ip];

  if (record) {
    return NextResponse.json({ registered: true, ip, customer: record });
  }
  return NextResponse.json({ registered: false, ip });
}

export async function POST(req: NextRequest) {
  try {
    const { name, phone, email, orgId } = (await req.json()) as {
      name?: string;
      phone?: string;
      email?: string;
      orgId?: string;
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
      registeredAt: existing?.registeredAt || new Date().toISOString(),
    };
    registry.byIp[ip] = record;
    if (phoneKey) registry.byPhone[phoneKey] = record;
    writeRegistry(registry);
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
    const existing =
      (phoneKey ? registry.byPhone[phoneKey] : undefined) || registry.byIp[ip];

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

    return NextResponse.json({ ok: true, customer: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { findAdminTenantDb } from "@/lib/tenantAdminStore";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface IpAuthSession {
  ip: string;
  email: string;
  name: string;
  phone?: string;
  role: "owner" | "waiter" | "manager" | "cashier" | "kitchen";
  tenant_code?: string;
  loggedInAt: string;
}

const SESSION_FILE = path.join(os.tmpdir(), "findine_ip_auth_sessions.json");

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "127.0.0.1";
}

function readSessions(): Record<string, IpAuthSession> {
  try {
    if (fs.existsSync(SESSION_FILE)) {
      return JSON.parse(fs.readFileSync(SESSION_FILE, "utf8"));
    }
  } catch {
    // ignore
  }
  return {};
}

function writeSessions(data: Record<string, IpAuthSession>) {
  try {
    fs.writeFileSync(SESSION_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  let sess: IpAuthSession | undefined = readSessions()[ip];

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_ip_sessions")
        .select("*")
        .eq("ip", ip)
        .maybeSingle();
      if (data?.email) {
        sess = {
          ip: String(data.ip),
          email: String(data.email),
          name: String(data.name || "User"),
          phone: data.phone ? String(data.phone) : "",
          role: (data.role as IpAuthSession["role"]) || "owner",
          tenant_code: data.tenant_code ? String(data.tenant_code) : "",
          loggedInAt: String(data.updated_at || new Date().toISOString()),
        };
      }
    } catch {
      // fallback
    }
  }

  if (
    !sess ||
    !sess.email ||
    sess.role?.startsWith("qr_customer") ||
    sess.email.toLowerCase() === "sasanwebcrypto@gmail.com"
  ) {
    return NextResponse.json({ authenticated: false, ip });
  }

  const matched = await findAdminTenantDb({ email: sess.email });
  if (matched?.blocked && matched.email.toLowerCase() === sess.email.toLowerCase()) {
    return NextResponse.json({ authenticated: false, blocked: true, ip });
  }

  return NextResponse.json({ authenticated: true, ip, session: sess });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<IpAuthSession>;
    if (!body.email?.trim() || body.email.trim().toLowerCase() === "sasanwebcrypto@gmail.com") {
      return NextResponse.json(
        { ok: false, error: "Valid non-admin email is required" },
        { status: 400 }
      );
    }
    const ip = getClientIp(req);
    const sessions = readSessions();
    const record: IpAuthSession = {
      ip,
      email: body.email.trim().toLowerCase(),
      name: body.name?.trim() || "User",
      phone: body.phone?.trim() || "",
      role: body.role || "owner",
      tenant_code: body.tenant_code || "",
      loggedInAt: new Date().toISOString(),
    };
    sessions[ip] = record;
    writeSessions(sessions);

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("findine_ip_sessions").upsert(
          {
            ip,
            email: record.email,
            name: record.name,
            phone: record.phone || "",
            role: record.role,
            tenant_code: record.tenant_code || "",
            updated_at: record.loggedInAt,
          },
          { onConflict: "ip" }
        );
      } catch {
        // ignore
      }
    }

    return NextResponse.json({ ok: true, ip, session: record });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const ip = getClientIp(req);
  const sessions = readSessions();
  if (sessions[ip]) {
    delete sessions[ip];
    writeSessions(sessions);
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_ip_sessions").delete().eq("ip", ip);
    } catch {
      // ignore
    }
  }
  return NextResponse.json({ ok: true, ip });
}

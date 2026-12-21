import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const MENU_FILE = path.join(process.cwd(), ".findine-menu.json");

interface MenuSnapshot {
  org_id: string;
  org_name?: string;
  tenant_code?: string;
  qr_tokens?: string[];
  categories: unknown[];
  menuItems: unknown[];
  addons: unknown[];
  updated_at: string;
}

function readAllMenus(): Record<string, MenuSnapshot> {
  try {
    if (!fs.existsSync(MENU_FILE)) return {};
    const raw = fs.readFileSync(MENU_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllMenus(data: Record<string, MenuSnapshot>) {
  try {
    fs.writeFileSync(MENU_FILE, JSON.stringify(data), "utf8");
  } catch {
    // ignore read-only fs errors
  }
}

export async function GET(req: NextRequest) {
  const orgId = req.nextUrl.searchParams.get("org_id")?.trim() || "";
  const tenantCode = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";
  const qrToken = req.nextUrl.searchParams.get("qr_token")?.trim() || "";

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb.from("findine_menus").select("*");
      if (Array.isArray(data) && data.length > 0) {
        const mapped: MenuSnapshot[] = data.map((r) => ({
          org_id: String(r.org_id || ""),
          org_name: r.org_name ? String(r.org_name) : undefined,
          tenant_code: r.tenant_code ? String(r.tenant_code) : undefined,
          qr_tokens: Array.isArray(r.qr_tokens) ? r.qr_tokens : [],
          categories: Array.isArray(r.categories) ? r.categories : [],
          menuItems: Array.isArray(r.menu_items) ? r.menu_items : [],
          addons: Array.isArray(r.addons) ? r.addons : [],
          updated_at: String(r.updated_at || ""),
        }));
        const match =
          (qrToken && mapped.find((m) => m.qr_tokens?.includes(qrToken))) ||
          (orgId && mapped.find((m) => m.org_id === orgId)) ||
          (tenantCode && mapped.find((m) => m.tenant_code?.toUpperCase() === tenantCode)) ||
          mapped.sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""))[0] ||
          null;
        if (match) {
          return NextResponse.json({ found: true, ...match });
        }
      }
    } catch {
      // fallback
    }
  }

  const all = readAllMenus();
  const entries = Object.values(all);
  const match =
    (qrToken && entries.find((m) => m.qr_tokens?.includes(qrToken))) ||
    (orgId && all[orgId]) ||
    (tenantCode && entries.find((m) => m.tenant_code?.toUpperCase() === tenantCode)) ||
    entries.sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""))[0] ||
    null;

  if (!match) {
    return NextResponse.json({ found: false });
  }
  return NextResponse.json({ found: true, ...match });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orgId = String(body?.org_id || "").trim();
    if (!orgId) {
      return NextResponse.json({ error: "org_id is required" }, { status: 400 });
    }
    const all = readAllMenus();
    const prev = all[orgId];
    const snapshot: MenuSnapshot = {
      org_id: orgId,
      org_name: body?.org_name ? String(body.org_name).trim() : prev?.org_name,
      tenant_code: body?.tenant_code
        ? String(body.tenant_code).trim().toUpperCase()
        : prev?.tenant_code,
      qr_tokens: Array.isArray(body?.qr_tokens) ? body.qr_tokens : prev?.qr_tokens,
      categories: Array.isArray(body?.categories) ? body.categories : [],
      menuItems: Array.isArray(body?.menuItems) ? body.menuItems : [],
      addons: Array.isArray(body?.addons) ? body.addons : [],
      updated_at: new Date().toISOString(),
    };
    all[orgId] = snapshot;
    writeAllMenus(all);

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("findine_menus").upsert(
          {
            org_id: snapshot.org_id,
            org_name: snapshot.org_name || null,
            tenant_code: snapshot.tenant_code || null,
            qr_tokens: snapshot.qr_tokens || [],
            categories: snapshot.categories,
            menu_items: snapshot.menuItems,
            addons: snapshot.addons,
            updated_at: snapshot.updated_at,
          },
          { onConflict: "org_id" }
        );
      } catch {
        // ignore
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}

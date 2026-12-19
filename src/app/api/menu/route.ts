import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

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
    all[orgId] = {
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
    writeAllMenus(all);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}

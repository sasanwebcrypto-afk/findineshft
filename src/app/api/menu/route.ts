import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  computeWeakEtag,
  getCached,
  invalidateCache,
  isIfNoneMatchHit,
  setCached,
  singleFlight,
} from "@/lib/fastCache";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";
import { emitWorkspaceDomainMutation } from "@/lib/realtimeBus";

const MENU_FILE = path.join(os.tmpdir(), "findine_menu.json");
const MENU_CACHE_TTL_MS = 20_000;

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
    if (!fs.existsSync(/*turbopackIgnore: true*/ MENU_FILE)) return {};
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ MENU_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, MenuSnapshot>)
      : {};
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

function mapMenuRow(r: Record<string, unknown>): MenuSnapshot {
  return {
    org_id: String(r.org_id || ""),
    org_name: r.org_name ? String(r.org_name) : undefined,
    tenant_code: r.tenant_code ? String(r.tenant_code) : undefined,
    qr_tokens: Array.isArray(r.qr_tokens) ? (r.qr_tokens as string[]) : [],
    categories: Array.isArray(r.categories) ? r.categories : [],
    menuItems: Array.isArray(r.menu_items) ? r.menu_items : [],
    addons: Array.isArray(r.addons) ? r.addons : [],
    updated_at: String(r.updated_at || ""),
  };
}

async function fetchMenuSnapshot({
  orgId,
  tenantCode,
  qrToken,
}: {
  orgId: string;
  tenantCode: string;
  qrToken: string;
}): Promise<MenuSnapshot | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      if (qrToken) {
        const { data } = await sb
          .from("findine_menus")
          .select(
            "org_id, org_name, tenant_code, qr_tokens, categories, menu_items, addons, updated_at"
          )
          .contains("qr_tokens", [qrToken])
          .limit(1)
          .maybeSingle();
        if (data) return mapMenuRow(data as Record<string, unknown>);
      }

      if (tenantCode && tenantCode !== "FN-000000") {
        const { data } = await sb
          .from("findine_menus")
          .select(
            "org_id, org_name, tenant_code, qr_tokens, categories, menu_items, addons, updated_at"
          )
          .eq("tenant_code", tenantCode)
          .limit(1)
          .maybeSingle();
        if (data) return mapMenuRow(data as Record<string, unknown>);
      }

      if (orgId && orgId !== "org-seed" && orgId !== "org-1") {
        const { data } = await sb
          .from("findine_menus")
          .select(
            "org_id, org_name, tenant_code, qr_tokens, categories, menu_items, addons, updated_at"
          )
          .eq("org_id", orgId)
          .limit(1)
          .maybeSingle();
        if (data) return mapMenuRow(data as Record<string, unknown>);
      }

      if (!qrToken && !tenantCode && !orgId) {
        const { data } = await sb
          .from("findine_menus")
          .select(
            "org_id, org_name, tenant_code, qr_tokens, categories, menu_items, addons, updated_at"
          )
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) return mapMenuRow(data as Record<string, unknown>);
      }
    } catch {
      // fallback to local file
    }
  }

  const all = readAllMenus();
  const entries = Object.values(all);
  return (
    (qrToken && entries.find((m) => m.qr_tokens?.includes(qrToken))) ||
    (orgId && all[orgId]) ||
    (tenantCode &&
      entries.find((m) => m.tenant_code?.toUpperCase() === tenantCode)) ||
    (!qrToken && !tenantCode && !orgId
      ? entries.sort((a, b) =>
          (b.updated_at || "").localeCompare(a.updated_at || "")
        )[0]
      : null) ||
    null
  );
}

export async function GET(req: NextRequest) {
  const orgId = req.nextUrl.searchParams.get("org_id")?.trim() || "";
  const tenantCode =
    req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";
  const qrToken = req.nextUrl.searchParams.get("qr_token")?.trim() || "";

  const cacheKey = `menu:${qrToken}:${tenantCode}:${orgId}`;
  const cached = getCached<MenuSnapshot | null>(cacheKey);

  const result = cached
    ? { match: cached.value, etag: cached.etag }
    : await singleFlight(`sf:${cacheKey}`, async () => {
        const match = await fetchMenuSnapshot({ orgId, tenantCode, qrToken });
        const etag = computeWeakEtag(
          match ? match : { found: false, qrToken, tenantCode, orgId }
        );
        setCached(cacheKey, match, MENU_CACHE_TTL_MS, etag);
        return { match, etag };
      });

  if (isIfNoneMatchHit(req.headers.get("if-none-match"), result.etag)) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: result.etag,
        "Cache-Control": "private, max-age=5",
      },
    });
  }

  if (!result.match) {
    return NextResponse.json(
      { found: false },
      {
        headers: {
          ETag: result.etag,
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const effectiveMenuCode = result.match.tenant_code || tenantCode;
  if (effectiveMenuCode && effectiveMenuCode !== "FN-000000") {
    const guard = await enforceOperationalAccessGuard(effectiveMenuCode);
    if (!guard.allowed && guard.summary) {
      return NextResponse.json(
        { found: false, restricted: true, access_status: guard.summary.decision.effective_status },
        { status: guard.summary.decision.http_status, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  return NextResponse.json(
    { found: true, ...result.match },
    {
      headers: {
        ETag: result.etag,
        "Cache-Control": "private, max-age=5",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orgId = String(body?.org_id || "").trim();
    const reqTenantCode = body?.tenant_code
      ? String(body.tenant_code).trim().toUpperCase()
      : "";
    if (!orgId) {
      return NextResponse.json({ error: "org_id is required" }, { status: 400 });
    }

    const session = await verifySessionToken(
      req.cookies.get(SESSION_COOKIE_NAME)?.value
    );
    const isAdmin = (await requireAdminAuth(req, "tenants:manage")).ok;
    const role = (session?.role || "").toLowerCase();
    const ownsTenant =
      Boolean(session) &&
      (!reqTenantCode ||
        session!.tenant_code.toUpperCase() === reqTenantCode) &&
      role !== "waiter";
    if (!isAdmin && !ownsTenant) {
      return NextResponse.json(
        { ok: false, error: "Authentication required to publish menu." },
        { status: 401 }
      );
    }
    const effectivePostCode = reqTenantCode || session?.tenant_code || "";
    if (!isAdmin && effectivePostCode && effectivePostCode !== "FN-000000") {
      const guard = await enforceOperationalAccessGuard(effectivePostCode);
      if (!guard.allowed) return guard.response;
    }
    const all = readAllMenus();
    const prev = all[orgId];
    const incomingTokens = Array.isArray(body?.qr_tokens)
      ? (body.qr_tokens as string[]).filter(Boolean)
      : [];
    const mergedTokens = Array.from(
      new Set([...(prev?.qr_tokens || []), ...incomingTokens])
    );

    const snapshot: MenuSnapshot = {
      org_id: orgId,
      org_name: body?.org_name ? String(body.org_name).trim() : prev?.org_name,
      tenant_code: body?.tenant_code
        ? String(body.tenant_code).trim().toUpperCase()
        : prev?.tenant_code,
      qr_tokens: mergedTokens,
      categories: Array.isArray(body?.categories) ? body.categories : [],
      menuItems: Array.isArray(body?.menuItems) ? body.menuItems : [],
      addons: Array.isArray(body?.addons) ? body.addons : [],
      updated_at: new Date().toISOString(),
    };
    all[orgId] = snapshot;
    writeAllMenus(all);
    invalidateCache("menu:", true);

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

    if (snapshot.tenant_code && snapshot.tenant_code !== "FN-000000") {
      await emitWorkspaceDomainMutation({
        tenantCode: snapshot.tenant_code,
        entityId: "menu",
        eventType: "menu_updated",
        payload: { items_count: snapshot.menuItems.length },
        publicQrPayload: { menu_updated: true },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}

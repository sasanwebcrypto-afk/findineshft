import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getCached, setCached, singleFlight } from "@/lib/fastCache";
import {
  normalizeTenantCode,
  pushLiveOrderAtomic,
} from "@/lib/tenantStateStore";
import { LooseKot, LooseOrder } from "@/lib/tenantStateMerge";

const MENU_FILE = path.join(os.tmpdir(), "findine_menu.json");

async function resolveTenantCodeFromQr(qrToken: string): Promise<string> {
  if (!qrToken) return "";
  const cacheKey = `qr-tc:${qrToken}`;
  const hit = getCached<string>(cacheKey);
  if (hit) return hit.value;

  return singleFlight(`sf:${cacheKey}`, async () => {
    const sb = getSupabaseAdmin();
    let code = "";
    if (sb) {
      try {
        const { data } = await sb
          .from("findine_menus")
          .select("tenant_code")
          .contains("qr_tokens", [qrToken])
          .limit(1)
          .maybeSingle();
        if (data?.tenant_code) {
          code = normalizeTenantCode(String(data.tenant_code));
        }
      } catch {
        // fallback to local menu snapshot
      }
    }

    if (!code) {
      try {
        if (fs.existsSync(/*turbopackIgnore: true*/ MENU_FILE)) {
          const all = JSON.parse(
            fs.readFileSync(/*turbopackIgnore: true*/ MENU_FILE, "utf8")
          ) as Record<string, { tenant_code?: string; qr_tokens?: string[] }>;
          const match = Object.values(all).find((m) =>
            m?.qr_tokens?.includes(qrToken)
          );
          if (match?.tenant_code) {
            code = normalizeTenantCode(match.tenant_code);
          }
        }
      } catch {
        // ignore
      }
    }

    if (code && code !== "FN-000000") {
      setCached(cacheKey, code, 60_000);
    }
    return code;
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let tenantCode = normalizeTenantCode(body?.tenant_code);
    const qrToken = String(body?.qr_token || "").trim();
    const order = body?.order as LooseOrder | undefined;
    const kot = body?.kot as LooseKot | null | undefined;

    if (!order || !order.id) {
      return NextResponse.json(
        { ok: false, error: "order is required" },
        { status: 400 }
      );
    }

    if ((!tenantCode || tenantCode === "FN-000000") && qrToken) {
      tenantCode = await resolveTenantCodeFromQr(qrToken);
    }

    if (!tenantCode || tenantCode === "FN-000000") {
      return NextResponse.json(
        { ok: false, error: "Could not resolve restaurant tenant_code" },
        { status: 404 }
      );
    }

    const pushed = await pushLiveOrderAtomic(tenantCode, order, kot);
    if (!pushed) {
      return NextResponse.json(
        { ok: false, error: "Tenant state not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      tenant_code: tenantCode,
      kot_number: pushed.kotNumber,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to push live KOT",
      },
      { status: 500 }
    );
  }
}

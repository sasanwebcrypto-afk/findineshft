import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  getCached,
  invalidateCache,
  setCached,
  singleFlight,
} from "@/lib/fastCache";

const CONFIG_FILE = path.join(os.tmpdir(), "findine_payments_config.json");
const PAY_CFG_CACHE_TTL_MS = 30_000;

export interface PaymentIntegrationConfig {
  org_id: string;
  tenant_code?: string;
  qr_tokens?: string[];
  provider: "youpi_pg" | "upi_direct";
  enabled: boolean;
  upi_vpa: string;
  merchant_name: string;
  youpi_api_url?: string;
  youpi_merchant_id?: string;
  youpi_api_key?: string;
  youpi_webhook_secret?: string;
  updated_at: string;
}

export function readAllPaymentConfigs(): Record<string, PaymentIntegrationConfig> {
  try {
    if (!fs.existsSync(CONFIG_FILE)) return {};
    const raw = fs.readFileSync(CONFIG_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllPaymentConfigs(data: Record<string, PaymentIntegrationConfig>) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export function findPaymentConfig({
  org_id,
  tenant_code,
  qr_token,
}: {
  org_id?: string;
  tenant_code?: string;
  qr_token?: string;
}): PaymentIntegrationConfig | null {
  const all = readAllPaymentConfigs();
  const list = Object.values(all);
  return (
    (qr_token && list.find((c) => c.qr_tokens?.includes(qr_token))) ||
    (org_id && all[org_id]) ||
    (tenant_code &&
      list.find((c) => c.tenant_code?.toUpperCase() === tenant_code.toUpperCase())) ||
    null
  );
}

export async function findPaymentConfigDb(params: {
  org_id?: string;
  tenant_code?: string;
  qr_token?: string;
}): Promise<PaymentIntegrationConfig | null> {
  const qrToken = params.qr_token?.trim() || "";
  const orgId = params.org_id?.trim() || "";
  const tenantCode = params.tenant_code?.trim().toUpperCase() || "";
  const cacheKey = `paycfg:${qrToken}:${orgId}:${tenantCode}`;
  const hit = getCached<PaymentIntegrationConfig | null>(cacheKey);
  if (hit) return hit.value;

  return singleFlight(`sf:${cacheKey}`, async () => {
    const sb = getSupabaseAdmin();
    let found: PaymentIntegrationConfig | null = null;

    if (sb) {
      try {
        if (qrToken) {
          const { data } = await sb
            .from("findine_payment_configs")
            .select("*")
            .contains("qr_tokens", [qrToken])
            .limit(1)
            .maybeSingle();
          if (data) found = data as PaymentIntegrationConfig;
        }
        if (!found && orgId) {
          const { data } = await sb
            .from("findine_payment_configs")
            .select("*")
            .eq("org_id", orgId)
            .limit(1)
            .maybeSingle();
          if (data) found = data as PaymentIntegrationConfig;
        }
        if (!found && tenantCode && tenantCode !== "FN-000000") {
          const { data } = await sb
            .from("findine_payment_configs")
            .select("*")
            .eq("tenant_code", tenantCode)
            .limit(1)
            .maybeSingle();
          if (data) found = data as PaymentIntegrationConfig;
        }
      } catch {
        // fallback to local file
      }
    }

    if (!found) {
      found = findPaymentConfig({
        org_id: orgId,
        tenant_code: tenantCode,
        qr_token: qrToken,
      });
    }

    setCached(cacheKey, found, PAY_CFG_CACHE_TTL_MS);
    return found;
  });
}

import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";

function isSafeExternalHttpsUrl(raw?: string): boolean {
  if (!raw) return true;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
      h.startsWith("169.254.") ||
      h.endsWith(".local")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const orgId = req.nextUrl.searchParams.get("org_id")?.trim() || "";
  const tenantCode = req.nextUrl.searchParams.get("tenant_code")?.trim() || "";
  const qrToken = req.nextUrl.searchParams.get("qr_token")?.trim() || "";
  const isPublic = req.nextUrl.searchParams.get("public") === "1";

  const cfg = await findPaymentConfigDb({
    org_id: orgId,
    tenant_code: tenantCode,
    qr_token: qrToken,
  });

  if (!cfg) {
    return NextResponse.json({ found: false });
  }

  if (isPublic) {
    return NextResponse.json({
      found: true,
      config: {
        org_id: cfg.org_id,
        tenant_code: cfg.tenant_code,
        provider: cfg.provider,
        enabled: cfg.enabled,
        upi_vpa: cfg.upi_vpa,
        merchant_name: cfg.merchant_name,
        has_youpi_server: Boolean(cfg.youpi_api_url && cfg.youpi_merchant_id),
      },
    });
  }

  // Never expose API keys or webhook secrets on GET without tenant/admin auth (and always mask them)
  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const adminOk = (await requireAdminAuth(req, "payments:read")).ok;
  const ownsTenant =
    Boolean(session) &&
    (!cfg.tenant_code ||
      session!.tenant_code.toUpperCase() === cfg.tenant_code.toUpperCase());
  if (!adminOk && !ownsTenant) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    found: true,
    config: {
      ...cfg,
      youpi_api_key: cfg.youpi_api_key ? "••••••••" : "",
      youpi_webhook_secret: cfg.youpi_webhook_secret ? "••••••••" : "",
      has_api_key: Boolean(cfg.youpi_api_key),
      has_webhook_secret: Boolean(cfg.youpi_webhook_secret),
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const adminOk = (await requireAdminAuth(req, "tenants:manage")).ok;
    const role = (session?.role || "").toLowerCase();
    if (!adminOk && (!session || (role !== "owner" && role !== "manager"))) {
      return NextResponse.json(
        { ok: false, error: "Owner or Manager authentication required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const orgId = String(body?.org_id || "").trim();
    const upiVpa = String(body?.upi_vpa || "").trim();
    const reqTenantCode = body?.tenant_code
      ? String(body.tenant_code).trim().toUpperCase()
      : "";
    if (!orgId || !upiVpa) {
      return NextResponse.json(
        { ok: false, error: "org_id and Merchant UPI ID (VPA) are required." },
        { status: 400 }
      );
    }
    if (
      !adminOk &&
      reqTenantCode &&
      session!.tenant_code.toUpperCase() !== reqTenantCode
    ) {
      return NextResponse.json(
        { ok: false, error: "Cross-workspace update denied." },
        { status: 403 }
      );
    }
    const effectiveCode = reqTenantCode || session?.tenant_code || "";
    if (!adminOk && effectiveCode && effectiveCode !== "FN-000000") {
      const { enforceOperationalAccessGuard } = await import("@/lib/saasBillingEngine");
      const guard = await enforceOperationalAccessGuard(effectiveCode);
      if (!guard.allowed) return guard.response;
    }
    const apiUrl = body?.youpi_api_url
      ? String(body.youpi_api_url).trim().replace(/\/$/, "")
      : "";
    if (apiUrl && !isSafeExternalHttpsUrl(apiUrl)) {
      return NextResponse.json(
        { ok: false, error: "YouPI-PG API URL must be a valid public https:// URL." },
        { status: 400 }
      );
    }

    const all = readAllPaymentConfigs();
    const prev = all[orgId];
    const incomingApiKey =
      body?.youpi_api_key && body.youpi_api_key !== "••••••••"
        ? String(body.youpi_api_key).trim()
        : prev?.youpi_api_key || "";
    const incomingWebhookSecret =
      body?.youpi_webhook_secret && body.youpi_webhook_secret !== "••••••••"
        ? String(body.youpi_webhook_secret).trim()
        : prev?.youpi_webhook_secret || "";

    all[orgId] = {
      org_id: orgId,
      tenant_code: reqTenantCode || prev?.tenant_code,
      qr_tokens: Array.isArray(body?.qr_tokens) ? body.qr_tokens : prev?.qr_tokens,
      provider: body?.provider === "upi_direct" ? "upi_direct" : "youpi_pg",
      enabled: body?.enabled !== false,
      upi_vpa: upiVpa,
      merchant_name: String(body?.merchant_name || prev?.merchant_name || "Findine Merchant").trim(),
      youpi_api_url: apiUrl,
      youpi_merchant_id: body?.youpi_merchant_id ? String(body.youpi_merchant_id).trim() : "",
      youpi_api_key: incomingApiKey,
      youpi_webhook_secret: incomingWebhookSecret,
      updated_at: new Date().toISOString(),
    };
    writeAllPaymentConfigs(all);
    invalidateCache("paycfg:", true);

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb
          .from("findine_payment_configs")
          .upsert(all[orgId], { onConflict: "org_id" });
      } catch {
        // ignore
      }
    }

    return NextResponse.json({
      ok: true,
      config: {
        ...all[orgId],
        youpi_api_key: all[orgId].youpi_api_key ? "••••••••" : "",
        youpi_webhook_secret: all[orgId].youpi_webhook_secret ? "••••••••" : "",
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const CONFIG_FILE = path.join(os.tmpdir(), "findine_payments_config.json");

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
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb.from("findine_payment_configs").select("*");
      if (Array.isArray(data) && data.length > 0) {
        const list = data as PaymentIntegrationConfig[];
        const found =
          (params.qr_token && list.find((c) => c.qr_tokens?.includes(params.qr_token!))) ||
          (params.org_id && list.find((c) => c.org_id === params.org_id)) ||
          (params.tenant_code &&
            list.find((c) => c.tenant_code?.toUpperCase() === params.tenant_code!.toUpperCase())) ||
          null;
        if (found) return found;
      }
    } catch {
      // fallback
    }
  }
  return findPaymentConfig(params);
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

  return NextResponse.json({ found: true, config: cfg });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orgId = String(body?.org_id || "").trim();
    const upiVpa = String(body?.upi_vpa || "").trim();
    if (!orgId || !upiVpa) {
      return NextResponse.json(
        { ok: false, error: "org_id and Merchant UPI ID (VPA) are required." },
        { status: 400 }
      );
    }

    const all = readAllPaymentConfigs();
    const prev = all[orgId];
    all[orgId] = {
      org_id: orgId,
      tenant_code: body?.tenant_code
        ? String(body.tenant_code).trim().toUpperCase()
        : prev?.tenant_code,
      qr_tokens: Array.isArray(body?.qr_tokens) ? body.qr_tokens : prev?.qr_tokens,
      provider: body?.provider === "upi_direct" ? "upi_direct" : "youpi_pg",
      enabled: body?.enabled !== false,
      upi_vpa: upiVpa,
      merchant_name: String(body?.merchant_name || prev?.merchant_name || "Findine Merchant").trim(),
      youpi_api_url: body?.youpi_api_url ? String(body.youpi_api_url).trim().replace(/\/$/, "") : "",
      youpi_merchant_id: body?.youpi_merchant_id ? String(body.youpi_merchant_id).trim() : "",
      youpi_api_key: body?.youpi_api_key ? String(body.youpi_api_key).trim() : "",
      youpi_webhook_secret: body?.youpi_webhook_secret
        ? String(body.youpi_webhook_secret).trim()
        : "",
      updated_at: new Date().toISOString(),
    };
    writeAllPaymentConfigs(all);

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

    return NextResponse.json({ ok: true, config: all[orgId] });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }
}

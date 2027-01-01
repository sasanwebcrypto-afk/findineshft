import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { findPaymentConfigDb } from "@/app/api/payments/config/route";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const TX_FILE = path.join(os.tmpdir(), "findine_payments_tx.json");

export interface YoupiTransaction {
  id: string;
  idempotency_key?: string;
  org_id: string;
  tenant_code?: string;
  order_ref: string;
  amount: number;
  upi_vpa: string;
  merchant_name: string;
  upi_uri: string;
  youpi_payment_id?: string;
  youpi_checkout_url?: string;
  utr?: string;
  customer_name?: string;
  customer_phone?: string;
  status: "INITIATED" | "MANUAL_REVIEW" | "VERIFIED" | "FAILED";
  created_at: string;
  updated_at: string;
}

export function readAllYoupiTx(): YoupiTransaction[] {
  try {
    if (!fs.existsSync(TX_FILE)) return [];
    const raw = fs.readFileSync(TX_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAllYoupiTx(list: YoupiTransaction[]) {
  try {
    fs.writeFileSync(TX_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch {
    // ignore
  }
}

import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";
import { emitWorkspaceDomainMutation } from "@/lib/realtimeBus";

function isSafeHttpsUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    return !(
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "::1" ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
      h.startsWith("169.254.") ||
      h.endsWith(".local")
    );
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const orgId = req.nextUrl.searchParams.get("org_id")?.trim() || "";
  const tenantCode = req.nextUrl.searchParams.get("tenant_code")?.trim().toUpperCase() || "";
  const txId = req.nextUrl.searchParams.get("id")?.trim() || "";

  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const adminOk = (await requireAdminAuth(req, "payments:read")).ok;
  if (!adminOk && !session) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  if (!adminOk && tenantCode && session!.tenant_code.toUpperCase() !== tenantCode) {
    return NextResponse.json({ ok: false, error: "Cross-workspace access denied." }, { status: 403 });
  }

  let all = readAllYoupiTx();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      if (txId) {
        const { data } = await sb
          .from("findine_payment_tx")
          .select("*")
          .eq("id", txId)
          .limit(1)
          .maybeSingle();
        if (data) {
          return NextResponse.json({
            found: true,
            transaction: data as YoupiTransaction,
          });
        }
      } else if (orgId || tenantCode) {
        const safeOrg = orgId.replace(/[^a-zA-Z0-9_-]/g, "");
        const safeCode = tenantCode.replace(/[^a-zA-Z0-9_-]/g, "");
        let query = sb.from("findine_payment_tx").select("*");
        if (safeOrg && safeCode) {
          query = query.or(`org_id.eq."${safeOrg}",tenant_code.eq."${safeCode}"`);
        } else if (safeOrg) {
          query = query.eq("org_id", safeOrg);
        } else if (safeCode) {
          query = query.eq("tenant_code", safeCode);
        }
        const { data } = await query
          .order("created_at", { ascending: false })
          .limit(500);
        if (Array.isArray(data)) {
          all = data as YoupiTransaction[];
        }
      }
    } catch {
      // fallback to tmpdir store
    }
  }

  if (txId) {
    const found = all.find((t) => t.id === txId) || null;
    return NextResponse.json({ found: Boolean(found), transaction: found });
  }

  const filtered = all.filter(
    (t) =>
      (orgId && t.org_id === orgId) ||
      (tenantCode && t.tenant_code?.toUpperCase() === tenantCode)
  );
  const verifiedTotal = Number(
    filtered
      .filter((t) => t.status === "VERIFIED")
      .reduce((s, t) => s + Number(t.amount || 0), 0)
      .toFixed(2)
  );
  const pendingReviewTotal = Number(
    filtered
      .filter((t) => t.status === "MANUAL_REVIEW" || t.status === "INITIATED")
      .reduce((s, t) => s + Number(t.amount || 0), 0)
      .toFixed(2)
  );
  return NextResponse.json({
    transactions: filtered,
    verified_total: verifiedTotal,
    verified_count: filtered.filter((t) => t.status === "VERIFIED").length,
    pending_review_total: pendingReviewTotal,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawAmount = Number(body?.amount || 0);
    const amount = Number.isFinite(rawAmount) ? Number(rawAmount.toFixed(2)) : 0;
    const orgId = String(body?.org_id || "").trim();
    const tenantCode = String(body?.tenant_code || "").trim().toUpperCase();
    const qrToken = String(body?.qr_token || "").trim();
    const orderRef = String(body?.order_ref || `ORD-${Date.now().toString().slice(-6)}`);
    const idempotencyKey = body?.idempotency_key ? String(body.idempotency_key).trim() : "";

    if (!amount || amount <= 0) {
      return NextResponse.json({ ok: false, error: "Valid amount is required." }, { status: 400 });
    }

    // Duplicate UPI initiation prevention via idempotency_key
    if (idempotencyKey) {
      const existing = readAllYoupiTx().find((t) => t.idempotency_key === idempotencyKey);
      if (existing) {
        return NextResponse.json({ ok: true, transaction: existing, duplicate: true });
      }
    }

    const cfg = await findPaymentConfigDb({
      org_id: orgId,
      tenant_code: tenantCode,
      qr_token: qrToken,
    });

    if (!cfg || !cfg.enabled || !cfg.upi_vpa) {
      return NextResponse.json(
        {
          ok: false,
          error: "Restaurant has not connected a UPI / YouPI-PG payment integration yet.",
        },
        { status: 400 }
      );
    }
    const guardCode = (cfg.tenant_code || tenantCode || "").trim().toUpperCase();
    if (guardCode && guardCode !== "FN-000000") {
      const guard = await enforceOperationalAccessGuard(guardCode);
      if (!guard.allowed) return guard.response;
    }

    const txId = `yp_${crypto.randomBytes(6).toString("hex")}`;
    const upiUri = `upi://pay?pa=${encodeURIComponent(cfg.upi_vpa)}&pn=${encodeURIComponent(
      cfg.merchant_name
    )}&am=${amount.toFixed(2)}&cu=INR&tr=${encodeURIComponent(txId)}&tn=${encodeURIComponent(
      `Order ${orderRef} at ${cfg.merchant_name}`
    )}`;

    let youpiPaymentId: string | undefined;
    let youpiCheckoutUrl: string | undefined;

    // If self-hosted YouPI-PG V2 gateway URL is configured (and passes SSRF check), create a live session
    if (cfg.youpi_api_url && isSafeHttpsUrl(cfg.youpi_api_url)) {
      try {
        const res = await fetch(`${cfg.youpi_api_url}/api/v1/payments`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(cfg.youpi_merchant_id ? { "X-Merchant-Id": cfg.youpi_merchant_id } : {}),
            ...(cfg.youpi_api_key ? { Authorization: `Bearer ${cfg.youpi_api_key}` } : {}),
            "Idempotency-Key": txId,
          },
          body: JSON.stringify({
            amount,
            currency: "INR",
            orderId: orderRef,
            customerName: body?.customer_name || "QR Guest",
            customerPhone: body?.customer_phone || "",
            customerEmail: body?.customer_email || "",
            method: "MANUAL_UPI",
          }),
        });
        if (res.ok) {
          const data = await res.json();
          youpiPaymentId = data?.paymentId || data?.id;
          youpiCheckoutUrl = data?.checkoutUrl;
        }
      } catch {
        // Fallback to direct YouPI UPI URI if external gateway host is unreachable
      }
    }

    const now = new Date().toISOString();
    const record: YoupiTransaction = {
      id: txId,
      idempotency_key: idempotencyKey || undefined,
      org_id: cfg.org_id,
      tenant_code: cfg.tenant_code || tenantCode || undefined,
      order_ref: orderRef,
      amount,
      upi_vpa: cfg.upi_vpa,
      merchant_name: cfg.merchant_name,
      upi_uri: upiUri,
      youpi_payment_id: youpiPaymentId,
      youpi_checkout_url: youpiCheckoutUrl,
      customer_name: body?.customer_name,
      customer_phone: body?.customer_phone,
      status: "INITIATED",
      created_at: now,
      updated_at: now,
    };

    const all = readAllYoupiTx();
    writeAllYoupiTx([record, ...all].slice(0, 500));

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("findine_payment_tx").upsert(record, { onConflict: "id" });
      } catch {
        // ignore
      }
    }

    return NextResponse.json({ ok: true, transaction: record });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to initiate UPI payment." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const adminOk = (await requireAdminAuth(req, "payments:read")).ok;
    const isStaff = Boolean(session);

    const body = await req.json();
    const id = String(body?.id || "").trim();
    const utr = body?.utr ? String(body.utr).trim() : undefined;
    const requestedStatus = body?.status as YoupiTransaction["status"] | undefined;
    // Unauthenticated callers can log failure recovery ("FAILED") or submit UTR ("MANUAL_REVIEW"),
    // but can never self-mark a transaction "VERIFIED" without staff/admin auth.
    const status =
      isStaff || adminOk
        ? requestedStatus
        : requestedStatus === "FAILED"
        ? "FAILED"
        : utr
        ? "MANUAL_REVIEW"
        : undefined;
    if (!isStaff && !adminOk && requestedStatus === "VERIFIED") {
      return NextResponse.json(
        { ok: false, error: "Staff authentication required to verify payments." },
        { status: 403 }
      );
    }
    if (!id) {
      return NextResponse.json({ ok: false, error: "Transaction id is required." }, { status: 400 });
    }
    if (utr !== undefined && utr.length < 6) {
      return NextResponse.json(
        { ok: false, error: "Valid UTR reference (at least 6 characters) is required." },
        { status: 400 }
      );
    }

    const all = readAllYoupiTx();
    const idx = all.findIndex((t) => t.id === id);
    let updatedTx: YoupiTransaction | null = null;
    if (idx !== -1) {
      updatedTx = {
        ...all[idx],
        ...(utr !== undefined ? { utr } : {}),
        ...(status ? { status } : utr ? { status: "MANUAL_REVIEW" } : {}),
        updated_at: new Date().toISOString(),
      };
      all[idx] = updatedTx;
      writeAllYoupiTx(all);
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data: existing } = await sb
          .from("findine_payment_tx")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        if (existing) {
          updatedTx = {
            ...(existing as YoupiTransaction),
            ...(utr !== undefined ? { utr } : {}),
            ...(status ? { status } : utr ? { status: "MANUAL_REVIEW" } : {}),
            updated_at: new Date().toISOString(),
          };
          await sb.from("findine_payment_tx").upsert(updatedTx, { onConflict: "id" });
        }
      } catch {
        // ignore
      }
    }

    if (!updatedTx) {
      return NextResponse.json({ ok: false, error: "Transaction not found." }, { status: 404 });
    }

    if (updatedTx.tenant_code) {
      const pEvt =
        updatedTx.status === "VERIFIED"
          ? "payment_confirmed"
          : updatedTx.status === "FAILED"
          ? "payment_failed"
          : "payment_pending";
      await emitWorkspaceDomainMutation({
        tenantCode: updatedTx.tenant_code,
        entityId: updatedTx.id,
        eventType: pEvt,
        payload: {
          tx_id: updatedTx.id,
          order_ref: updatedTx.order_ref,
          amount: updatedTx.amount,
          status: updatedTx.status,
        },
        publicQrPayload: {
          tx_id: updatedTx.id,
          order_ref: updatedTx.order_ref,
          status: updatedTx.status,
        },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, transaction: updatedTx });
  } catch {
    return NextResponse.json({ ok: false, error: "Update failed." }, { status: 400 });
  }
}

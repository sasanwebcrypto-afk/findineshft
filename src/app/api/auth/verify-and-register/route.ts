import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";
import { upsertAdminTenantDb } from "@/lib/tenantAdminStore";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/sessionCookie";

export async function POST(req: NextRequest) {
  try {
    const { email, code, password, ownerName, restName, city, phone } = (await req.json()) as {
      email?: string;
      code?: string;
      password?: string;
      ownerName?: string;
      restName?: string;
      city?: string;
      phone?: string;
    };

    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !code?.trim() || !password || password.length < 6) {
      return NextResponse.json(
        { ok: false, error: "Email, 6-digit verification code, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    const rec = await getAccountDb(cleanEmail);
    if (!rec) {
      return NextResponse.json(
        { ok: false, error: "Please request a verification code first." },
        { status: 400 }
      );
    }

    let otpValid = Boolean(rec.verificationCode && rec.verificationCode === code.trim());
    if (
      otpValid &&
      rec.verificationExpiresAt &&
      new Date(rec.verificationExpiresAt).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { ok: false, error: "Verification code expired. Please resend a new code." },
        { status: 400 }
      );
    }

    // Verify against Supabase real Email OTP if code didn't match local Resend code
    if (!otpValid) {
      const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const sbAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (sbUrl && sbAnon) {
        const sb = createClient(sbUrl, sbAnon, { auth: { persistSession: false } });
        const { data: vData, error: vErr } = await sb.auth.verifyOtp({
          email: cleanEmail,
          token: code.trim(),
          type: "email",
        });
        if (!vErr && vData?.user) {
          otpValid = true;
        }
      }
    }

    if (!otpValid) {
      return NextResponse.json(
        { ok: false, error: "Invalid or expired verification code. Please check your email and try again." },
        { status: 400 }
      );
    }

    const orgId = rec.org_id || `org-${crypto.randomBytes(4).toString("hex")}`;
    const tenantCode =
      rec.tenant_code || `FN-${100000 + Math.floor(Math.random() * 899999)}`;

    const savedAcct = {
      ...rec,
      ownerName: ownerName?.trim() || rec.ownerName,
      restName: restName?.trim() || rec.restName,
      city: city?.trim() || rec.city,
      phone: phone?.trim() || rec.phone,
      org_id: orgId,
      tenant_code: tenantCode,
      role: rec.role || "owner",
      passwordHash: hashPassword(password),
      verified: true,
      verificationCode: undefined,
      verificationExpiresAt: undefined,
    };
    await upsertAccountDb(savedAcct);

    await upsertAdminTenantDb({
      id: orgId,
      tenant_code: tenantCode,
      email: cleanEmail,
      owner_name: savedAcct.ownerName,
      restaurant_name: savedAcct.restName,
      city: savedAcct.city,
      phone: savedAcct.phone,
    });

    const token = await signSessionToken({
      email: cleanEmail,
      tenant_code: tenantCode,
      role: savedAcct.role || "owner",
    });

    const res = NextResponse.json({
      ok: true,
      account: {
        email: cleanEmail,
        ownerName: savedAcct.ownerName,
        restName: savedAcct.restName,
        city: savedAcct.city,
        phone: savedAcct.phone,
        org_id: orgId,
        tenant_code: tenantCode,
        role: savedAcct.role || "owner",
      },
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}

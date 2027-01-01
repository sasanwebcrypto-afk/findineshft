import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";
import { upsertAdminTenantDb } from "@/lib/tenantAdminStore";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/sessionCookie";
import { publishRealtimeEvent } from "@/lib/realtimeBus";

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
    const otpCookie = await verifySessionToken(req.cookies.get("findine_otp")?.value);
    const cookieMatches =
      Boolean(otpCookie) &&
      otpCookie!.email === cleanEmail &&
      otpCookie!.role === "otp" &&
      otpCookie!.tenant_code === code.trim();

    if (!rec && !cookieMatches) {
      return NextResponse.json(
        { ok: false, error: "Please request a verification code first." },
        { status: 400 }
      );
    }

    const otpValid =
      cookieMatches || Boolean(rec?.verificationCode && rec.verificationCode === code.trim());
    if (
      !cookieMatches &&
      otpValid &&
      rec?.verificationExpiresAt &&
      new Date(rec.verificationExpiresAt).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { ok: false, error: "Verification code expired. Please resend a new code." },
        { status: 400 }
      );
    }

    if (!otpValid) {
      return NextResponse.json(
        { ok: false, error: "Invalid or expired verification code. Please check your email and try again." },
        { status: 400 }
      );
    }

    const orgId = rec?.org_id || `org-${crypto.randomBytes(4).toString("hex")}`;
    const tenantCode =
      rec?.tenant_code || `FN-${crypto.randomInt(100000, 1000000)}`;

    const savedAcct = {
      ...(rec || { createdAt: new Date().toISOString() }),
      email: cleanEmail,
      ownerName: ownerName?.trim() || rec?.ownerName || "Owner",
      restName: restName?.trim() || rec?.restName || "My Restaurant",
      city: city?.trim() || rec?.city,
      phone: phone?.trim() || rec?.phone,
      org_id: orgId,
      tenant_code: tenantCode,
      role: rec?.role || "owner",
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

    await publishRealtimeEvent({
      scope: "admin",
      eventType: "tenant_registered",
      tenantCode,
      entityId: tenantCode,
      payload: {
        restaurant_name: savedAcct.restName,
        owner_name: savedAcct.ownerName,
        city: savedAcct.city || "",
      },
    }).catch(() => {});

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
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    res.cookies.set("findine_otp", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}

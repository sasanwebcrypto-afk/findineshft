import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";
import { upsertAdminTenantDb } from "@/lib/tenantAdminStore";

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
    if (!rec || rec.verificationCode !== code.trim()) {
      return NextResponse.json(
        { ok: false, error: "Invalid verification code. Please check and try again." },
        { status: 400 }
      );
    }
    if (rec.verificationExpiresAt && new Date(rec.verificationExpiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { ok: false, error: "Verification code expired. Please resend a new code." },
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

    return NextResponse.json({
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
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}

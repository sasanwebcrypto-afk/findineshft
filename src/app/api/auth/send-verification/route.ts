import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  escapeHtml,
  getAccountDb,
  upsertAccountDb,
  sendResendEmail,
} from "@/lib/authStore";
import { signSessionToken } from "@/lib/sessionCookie";

export async function POST(req: NextRequest) {
  try {
    const { email, ownerName, restName } = (await req.json()) as {
      email?: string;
      ownerName?: string;
      restName?: string;
    };
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const existing = await getAccountDb(cleanEmail);
    const displayOwner =
      existing?.verified ? existing.ownerName : ownerName?.trim() || existing?.ownerName || "Owner";
    const displayRest =
      existing?.verified ? existing.restName : restName?.trim() || existing?.restName || "My Restaurant";

    if (!existing?.verified) {
      await upsertAccountDb({
        email: cleanEmail,
        passwordHash: existing?.passwordHash || "",
        ownerName: displayOwner,
        restName: displayRest,
        org_id: existing?.org_id,
        tenant_code: existing?.tenant_code,
        role: existing?.role || "owner",
        verified: false,
        verificationCode: code,
        verificationExpiresAt: expiresAt,
        createdAt: existing?.createdAt || new Date().toISOString(),
      });
    } else {
      return NextResponse.json(
        { ok: false, error: "An account already exists for this email. Please sign in instead." },
        { status: 409 }
      );
    }

    const { sentViaResend, error } = await sendResendEmail({
      to: cleanEmail,
      subject: `${code} is your Findine verification code`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px;border:1px solid #e5e7eb;border-radius:16px;">
          <h2 style="color:#002D23;margin:0 0 8px;">Verify your Findine account</h2>
          <p style="color:#4b5563;font-size:14px;line-height:1.6;">
            Hi ${escapeHtml(displayOwner)}, enter the 6-digit verification code below to complete your Findine registration for <strong>${escapeHtml(displayRest)}</strong>:
          </p>
          <div style="margin:24px 0;padding:18px;background:#EBF5EF;border-radius:12px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#002D23;">
            ${code}
          </div>
          <p style="color:#6b7280;font-size:12px;">This code expires in 15 minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    if (!sentViaResend) {
      return NextResponse.json(
        {
          ok: false,
          error:
            error ||
            "Could not send verification email. Please check email provider configuration.",
        },
        { status: 500 }
      );
    }

    const otpToken = await signSessionToken(
      {
        email: cleanEmail,
        tenant_code: code,
        role: "otp",
      },
      15 * 60 * 1000
    );

    const res = NextResponse.json({
      ok: true,
      sentViaResend: true,
    });
    res.cookies.set("findine_otp", otpToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 15,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to send verification email." },
      { status: 500 }
    );
  }
}

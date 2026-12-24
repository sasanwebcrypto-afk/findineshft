import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getAccountDb, upsertAccountDb, sendResendEmail } from "@/lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const { email } = (await req.json()) as { email?: string };
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    const existing = await getAccountDb(cleanEmail);
    await upsertAccountDb({
      email: cleanEmail,
      passwordHash: existing?.passwordHash || "",
      ownerName: existing?.ownerName || "Owner",
      restName: existing?.restName || "Findine Workspace",
      org_id: existing?.org_id,
      tenant_code: existing?.tenant_code,
      role: existing?.role || "owner",
      verified: existing?.verified ?? true,
      resetToken: token,
      resetExpiresAt: expiresAt,
      createdAt: existing?.createdAt || new Date().toISOString(),
    });

    const rawOrigin = req.nextUrl.origin;
    const origin = rawOrigin.includes("-sasan7.vercel.app")
      ? process.env.NEXT_PUBLIC_SITE_URL || "https://findine-two.vercel.app"
      : rawOrigin;
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(
      token
    )}&email=${encodeURIComponent(cleanEmail)}`;

    const { sentViaResend, error } = await sendResendEmail({
      to: cleanEmail,
      subject: "Reset your Findine password",
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px;border:1px solid #e5e7eb;border-radius:16px;">
          <h2 style="color:#002D23;margin:0 0 8px;">Reset your Findine password</h2>
          <p style="color:#4b5563;font-size:14px;line-height:1.6;">
            Click the button below to set a new password for your Findine account (${cleanEmail}). This link expires in 30 minutes.
          </p>
          <div style="margin:24px 0;text-align:center;">
            <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#002D23;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">
              Reset Password
            </a>
          </div>
          <p style="color:#6b7280;font-size:12px;">If you did not request a password reset, you can safely ignore this email.</p>
        </div>
      `,
    });

    if (!sentViaResend) {
      return NextResponse.json(
        {
          ok: false,
          error:
            error ||
            "Could not send reset email via Resend. Ensure your custom domain is verified in Resend.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      sentViaResend: true,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to send reset link" },
      { status: 500 }
    );
  }
}

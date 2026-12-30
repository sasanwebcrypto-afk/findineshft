import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  escapeHtml,
  getAccountDb,
  upsertAccountDb,
  sendResendEmail,
} from "@/lib/authStore";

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

    const existing = await getAccountDb(cleanEmail);
    // Do NOT create fake verified accounts or leak account existence
    if (!existing || !existing.verified) {
      return NextResponse.json({ ok: true, sentViaResend: true });
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    await upsertAccountDb({
      ...existing,
      resetToken: token,
      resetExpiresAt: expiresAt,
    });

    const canonicalBase =
      process.env.NEXT_PUBLIC_SITE_URL || "https://findine-two.vercel.app";
    const rawHost = req.nextUrl.host.toLowerCase();
    const isLocal = rawHost.startsWith("localhost") || rawHost.startsWith("127.0.0.1");
    const origin = isLocal ? req.nextUrl.origin : canonicalBase;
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
            Click the button below to set a new password for your Findine account (${escapeHtml(cleanEmail)}). This link expires in 30 minutes.
          </p>
          <div style="margin:24px 0;text-align:center;">
            <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#002D23;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">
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
            "Could not send reset email. Please check email provider configuration.",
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

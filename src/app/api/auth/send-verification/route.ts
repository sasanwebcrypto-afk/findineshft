import { NextRequest, NextResponse } from "next/server";
import { readAccounts, writeAccounts, sendResendEmail } from "@/lib/authStore";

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

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const accounts = readAccounts();
    const existing = accounts[cleanEmail];
    accounts[cleanEmail] = {
      email: cleanEmail,
      passwordHash: existing?.passwordHash || "",
      ownerName: ownerName?.trim() || existing?.ownerName || "Owner",
      restName: restName?.trim() || existing?.restName || "My Restaurant",
      verified: existing?.verified || false,
      verificationCode: code,
      verificationExpiresAt: expiresAt,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    writeAccounts(accounts);

    const { sentViaResend, error } = await sendResendEmail({
      to: cleanEmail,
      subject: `${code} is your Findine verification code`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:32px;border:1px solid #e5e7eb;border-radius:16px;">
          <h2 style="color:#002D23;margin:0 0 8px;">Verify your Findine account</h2>
          <p style="color:#4b5563;font-size:14px;line-height:1.6;">
            Hi ${accounts[cleanEmail].ownerName}, use the 6-digit code below to complete your Findine registration for <strong>${accounts[cleanEmail].restName}</strong>:
          </p>
          <div style="margin:24px 0;padding:18px;background:#EBF5EF;border-radius:12px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#002D23;">
            ${code}
          </div>
          <p style="color:#6b7280;font-size:12px;">This code expires in 15 minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    return NextResponse.json({
      ok: true,
      sentViaResend,
      resendError: error,
      demoCode: sentViaResend ? undefined : code,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to send verification code" },
      { status: 500 }
    );
  }
}

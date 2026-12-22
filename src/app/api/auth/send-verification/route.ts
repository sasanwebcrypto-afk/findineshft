import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAccountDb, upsertAccountDb, sendResendEmail } from "@/lib/authStore";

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

    const existing = await getAccountDb(cleanEmail);
    const updated = {
      email: cleanEmail,
      passwordHash: existing?.passwordHash || "",
      ownerName: ownerName?.trim() || existing?.ownerName || "Owner",
      restName: restName?.trim() || existing?.restName || "My Restaurant",
      org_id: existing?.org_id,
      tenant_code: existing?.tenant_code,
      role: existing?.role || "owner",
      verified: existing?.verified || false,
      verificationCode: code,
      verificationExpiresAt: expiresAt,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    await upsertAccountDb(updated);

    const { sentViaResend, error } = await sendResendEmail({
      to: cleanEmail,
      subject: `${code} is your Findine verification code`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:32px;border:1px solid #e5e7eb;border-radius:16px;">
          <h2 style="color:#002D23;margin:0 0 8px;">Verify your Findine account</h2>
          <p style="color:#4b5563;font-size:14px;line-height:1.6;">
            Hi ${updated.ownerName}, use the 6-digit code below to complete your Findine registration for <strong>${updated.restName}</strong>:
          </p>
          <div style="margin:24px 0;padding:18px;background:#EBF5EF;border-radius:12px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#002D23;">
            ${code}
          </div>
          <p style="color:#6b7280;font-size:12px;">This code expires in 15 minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    if (sentViaResend) {
      return NextResponse.json({
        ok: true,
        sentViaResend: true,
      });
    }

    // Fallback to Supabase Auth real Email OTP (delivers to any email without Resend domain DNS)
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (sbUrl && sbAnon) {
      const sb = createClient(sbUrl, sbAnon, { auth: { persistSession: false } });
      const { error: otpErr } = await sb.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: true },
      });
      if (!otpErr) {
        return NextResponse.json({
          ok: true,
          sentViaResend: false,
          sentViaSupabase: true,
        });
      }
      return NextResponse.json(
        { ok: false, error: otpErr.message || error || "Failed to send verification email." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { ok: false, error: error || "Email service not configured." },
      { status: 500 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to send verification code" },
      { status: 500 }
    );
  }
}

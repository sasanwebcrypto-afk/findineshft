import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { getAccountDb, upsertAccountDb } from "@/lib/authStore";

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

    const origin = req.nextUrl.origin;
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(
      token
    )}&email=${encodeURIComponent(cleanEmail)}`;

    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!sbUrl || !sbAnon) {
      return NextResponse.json(
        { ok: false, error: "Supabase Auth is not configured." },
        { status: 500 }
      );
    }

    const sb = createClient(sbUrl, sbAnon, { auth: { persistSession: false } });
    const { error: resetErr } = await sb.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: resetUrl,
    });

    if (resetErr) {
      return NextResponse.json(
        { ok: false, error: resetErr.message || "Could not send password reset email via Supabase Auth." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      sentViaSupabase: true,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to send reset link" },
      { status: 500 }
    );
  }
}

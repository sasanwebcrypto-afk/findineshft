import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAccountDb, upsertAccountDb } from "@/lib/authStore";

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

    const existing = await getAccountDb(cleanEmail);
    await upsertAccountDb({
      email: cleanEmail,
      passwordHash: existing?.passwordHash || "",
      ownerName: ownerName?.trim() || existing?.ownerName || "Owner",
      restName: restName?.trim() || existing?.restName || "My Restaurant",
      org_id: existing?.org_id,
      tenant_code: existing?.tenant_code,
      role: existing?.role || "owner",
      verified: existing?.verified || false,
      createdAt: existing?.createdAt || new Date().toISOString(),
    });

    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!sbUrl || !sbAnon) {
      return NextResponse.json(
        { ok: false, error: "Supabase Auth is not configured." },
        { status: 500 }
      );
    }

    const sb = createClient(sbUrl, sbAnon, { auth: { persistSession: false } });
    const { error: otpErr } = await sb.auth.signInWithOtp({
      email: cleanEmail,
      options: { shouldCreateUser: true },
    });
    if (otpErr) {
      return NextResponse.json(
        { ok: false, error: otpErr.message || "Failed to send verification email via Supabase Auth." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      sentViaSupabase: true,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to send verification email." },
      { status: 500 }
    );
  }
}

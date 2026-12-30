import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { hashPassword, getAccountDb, upsertAccountDb } from "@/lib/authStore";

function safeTokenEq(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

export async function POST(req: NextRequest) {
  try {
    const { email, token, newPassword } = (await req.json()) as {
      email?: string;
      token?: string;
      newPassword?: string;
    };
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !token?.trim() || !newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { ok: false, error: "Valid email, reset token, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    const rec = await getAccountDb(cleanEmail);
    if (!rec?.resetToken || !safeTokenEq(rec.resetToken, token.trim())) {
      return NextResponse.json(
        { ok: false, error: "Invalid or already used password reset link." },
        { status: 400 }
      );
    }
    if (rec.resetExpiresAt && new Date(rec.resetExpiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { ok: false, error: "Password reset link has expired. Please request a new one." },
        { status: 400 }
      );
    }

    await upsertAccountDb({
      ...rec,
      passwordHash: hashPassword(newPassword),
      verified: true,
      resetToken: undefined,
      resetExpiresAt: undefined,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to reset password" },
      { status: 500 }
    );
  }
}

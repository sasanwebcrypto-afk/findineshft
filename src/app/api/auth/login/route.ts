import { NextRequest, NextResponse } from "next/server";
import { hashPassword, readAccounts } from "@/lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const accounts = readAccounts();
    const rec = accounts[cleanEmail];
    if (rec) {
      if (!rec.verified) {
        return NextResponse.json(
          { ok: false, error: "Please verify your email address before logging in." },
          { status: 403 }
        );
      }
      if (rec.passwordHash !== hashPassword(password)) {
        return NextResponse.json(
          { ok: false, error: "Incorrect email or password." },
          { status: 401 }
        );
      }
      return NextResponse.json({
        ok: true,
        account: { email: rec.email, ownerName: rec.ownerName, restName: rec.restName },
      });
    }

    return NextResponse.json({ ok: true, demoFallback: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}

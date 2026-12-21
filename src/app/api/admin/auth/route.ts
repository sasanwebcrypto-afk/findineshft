import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const ADMIN_EMAIL = "sasanwebcrypto@gmail.com";
const ADMIN_PASS = "sasanwebcrypto@gmail.com";
const ADMIN_COOKIE = "findine_admin_token";
const TOKEN_VAL = crypto
  .createHash("sha256")
  .update(`${ADMIN_EMAIL}:${ADMIN_PASS}:findine-admin`)
  .digest("hex");

export async function GET(req: NextRequest) {
  const token = req.cookies.get(ADMIN_COOKIE)?.value;
  if (token && token === TOKEN_VAL) {
    return NextResponse.json({ ok: true, isAdmin: true, email: ADMIN_EMAIL });
  }
  return NextResponse.json({ ok: false, isAdmin: false }, { status: 401 });
}

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    if (
      email?.trim().toLowerCase() === ADMIN_EMAIL &&
      password === ADMIN_PASS
    ) {
      const res = NextResponse.json({
        ok: true,
        admin: { email: ADMIN_EMAIL },
      });
      res.cookies.set(ADMIN_COOKIE, TOKEN_VAL, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }
    return NextResponse.json(
      { ok: false, error: "Invalid admin email or password." },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Authentication failed." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE);
  return res;
}

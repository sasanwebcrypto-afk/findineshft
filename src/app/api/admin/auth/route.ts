import { NextRequest, NextResponse } from "next/server";

const ADMIN_EMAIL = "sasanwebcrypto@gmail.com";
const ADMIN_PASS = "sasanwebcrypto@gmail.com";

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
      return NextResponse.json({
        ok: true,
        admin: { email: ADMIN_EMAIL },
      });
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

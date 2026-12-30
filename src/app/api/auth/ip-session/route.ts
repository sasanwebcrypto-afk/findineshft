import { NextResponse } from "next/server";

// IP-based auto-login for dashboard, login, and staff mobile accounts has been disabled.
// Staff and owners must sign in explicitly with email and password.
export async function GET() {
  return NextResponse.json({
    authenticated: false,
    disabled: true,
    error: "IP login is disabled for dashboard and staff accounts.",
  });
}

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      disabled: true,
      error: "IP login is disabled for dashboard and staff accounts.",
    },
    { status: 410 }
  );
}

export async function DELETE() {
  return NextResponse.json({ ok: true, disabled: true });
}

import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { to, message, role } = (await req.json()) as {
      to?: string;
      message?: string;
      role?: string;
    };

    if (!to || !message) {
      return NextResponse.json(
        { ok: false, error: "Missing phone number or message" },
        { status: 400 }
      );
    }

    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;

    if (sid && token && from) {
      const params = new URLSearchParams({ To: to, From: from, Body: message });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json({ ok: false, error: errText }, { status: 502 });
      }
      return NextResponse.json({ ok: true, mode: "twilio", to, role });
    }

    // Local / demo mode when Twilio credentials are not configured
    return NextResponse.json({ ok: true, mode: "logged", to, role });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "SMS error" },
      { status: 500 }
    );
  }
}

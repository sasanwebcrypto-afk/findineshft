import { NextRequest, NextResponse } from "next/server";

function normalizeIndianPhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return trimmed.startsWith("+") ? trimmed : `+${digits}`;
}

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

    const formattedTo = normalizeIndianPhone(to);
    const digits10 = formattedTo.replace(/\D/g, "").slice(-10);

    // 1. Twilio SMS Gateway (if configured in .env.local)
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;

    if (sid && token && from) {
      const params = new URLSearchParams({ To: formattedTo, From: from, Body: message });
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
      return NextResponse.json({ ok: true, mode: "twilio", to: formattedTo, role });
    }

    // 2. Fast2SMS India Gateway (if FAST2SMS_API_KEY is configured in .env.local)
    const fast2Key = process.env.FAST2SMS_API_KEY;
    if (fast2Key && digits10.length === 10) {
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2Key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message,
          language: "english",
          flash: 0,
          numbers: digits10,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json({ ok: false, error: errText }, { status: 502 });
      }
      return NextResponse.json({ ok: true, mode: "fast2sms", to: formattedTo, role });
    }

    // 3. Logged fallback when neither Twilio nor Fast2SMS key is configured
    return NextResponse.json({ ok: true, mode: "logged", to: formattedTo, role });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "SMS error" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

function normalizeIndianPhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return trimmed.startsWith("+") ? trimmed : `+${digits}`;
}

export async function GET() {
  const hasTwilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );
  const hasFast2 = Boolean(process.env.FAST2SMS_API_KEY);
  return NextResponse.json({
    configured: hasTwilio || hasFast2,
    provider: hasTwilio ? "twilio" : hasFast2 ? "fast2sms" : "none",
  });
}

export async function POST(req: NextRequest) {
  try {
    const { to, message, role, email, restaurantName, gateway } = (await req.json()) as {
      to?: string;
      message?: string;
      role?: string;
      email?: string;
      restaurantName?: string;
      gateway?: {
        fast2smsKey?: string;
        twilioSid?: string;
        twilioToken?: string;
        twilioFrom?: string;
      };
    };

    if (!to || !message) {
      return NextResponse.json(
        { ok: false, error: "Missing phone number or message" },
        { status: 400 }
      );
    }

    const formattedTo = normalizeIndianPhone(to);
    const digits10 = formattedTo.replace(/\D/g, "").slice(-10);

    // 1. Twilio SMS Gateway (env or saved tenant gateway)
    const sid = process.env.TWILIO_ACCOUNT_SID || gateway?.twilioSid;
    const token = process.env.TWILIO_AUTH_TOKEN || gateway?.twilioToken;
    const from = process.env.TWILIO_FROM_NUMBER || gateway?.twilioFrom;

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

    // 2. Fast2SMS India Gateway (env or saved tenant gateway)
    const fast2Key = process.env.FAST2SMS_API_KEY || gateway?.fast2smsKey;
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

    // 3. Instant Email Push Fallback (when no SMS gateway is configured and staff email is available)
    let emailSent = false;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    if (email && smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST || "smtp.gmail.com",
          port: Number(process.env.SMTP_PORT || 465),
          secure: process.env.SMTP_SECURE !== "false",
          auth: { user: smtpUser, pass: smtpPass },
        });
        await transporter.sendMail({
          from: `${restaurantName || "Findine"} Alerts <${smtpUser}>`,
          to: email,
          subject: `${restaurantName || "Findine"} • ${role === "waiter" ? "Order Ready to Serve" : "Restaurant Alert"}`,
          text: `${message}\n\nPhone: ${formattedTo}`,
        });
        emailSent = true;
      } catch {
        // ignore email fallback error
      }
    }

    // 4. Logged fallback when neither Twilio nor Fast2SMS key is configured
    return NextResponse.json({
      ok: true,
      mode: emailSent ? "email_fallback" : "logged",
      to: formattedTo,
      emailSent,
      role,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "SMS error" },
      { status: 500 }
    );
  }
}

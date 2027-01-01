import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { maskPhone, recordSmsLog } from "@/lib/adminStore";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { requireAdminAuth } from "@/lib/adminAuth";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";

function normalizeIndianPhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return trimmed.startsWith("+") ? trimmed : `+${digits}`;
}

export async function GET() {
  const hasFast2 = Boolean(process.env.FAST2SMS_API_KEY);
  const hasTwilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );
  return NextResponse.json({
    configured: hasFast2 || hasTwilio,
    provider: hasFast2 ? "fast2sms" : hasTwilio ? "twilio" : "none",
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await verifySessionToken(
      req.cookies.get(SESSION_COOKIE_NAME)?.value
    );
    const adminOk = session ? false : (await requireAdminAuth(req, "notifications:manage")).ok;
    if (!session && !adminOk) {
      return NextResponse.json(
        { ok: false, error: "Authentication required to dispatch SMS notifications." },
        { status: 401 }
      );
    }
    if (session) {
      const guard = await enforceOperationalAccessGuard(session.tenant_code);
      if (!guard.allowed) return guard.response;
    }

    const { to, message, role, email, restaurantName } = (await req.json()) as {
      to?: string;
      message?: string;
      role?: string;
      email?: string;
      restaurantName?: string;
    };

    if (!to || !message) {
      return NextResponse.json(
        { ok: false, error: "Missing phone number or message" },
        { status: 400 }
      );
    }

    const formattedTo = normalizeIndianPhone(to);
    const digits10 = formattedTo.replace(/\D/g, "").slice(-10);

    // 1. Standard Platform Fast2SMS India Gateway (Primary — single server API key for all accounts)
    const fast2Key = process.env.FAST2SMS_API_KEY;
    if (fast2Key && digits10.length === 10) {
      const start = Date.now();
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
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const errText = await res.text();
        await recordSmsLog({
          restaurant_name: restaurantName || null,
          recipient_role: role || "waiter",
          phone_masked: maskPhone(formattedTo),
          provider: "fast2sms",
          status: "failed",
          message_preview: message.slice(0, 140),
          error_message: errText.slice(0, 240),
          latency_ms: latencyMs,
        });
        return NextResponse.json({ ok: false, error: errText }, { status: 502 });
      }
      await recordSmsLog({
        restaurant_name: restaurantName || null,
        recipient_role: role || "waiter",
        phone_masked: maskPhone(formattedTo),
        provider: "fast2sms",
        status: "sent",
        message_preview: message.slice(0, 140),
        latency_ms: latencyMs,
      });
      return NextResponse.json({ ok: true, mode: "fast2sms", to: formattedTo, role });
    }

    // 2. Twilio SMS Gateway (Optional secondary server env)
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;

    if (sid && token && from) {
      const params = new URLSearchParams({ To: formattedTo, From: from, Body: message });
      const start = Date.now();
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
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        const errText = await res.text();
        await recordSmsLog({
          restaurant_name: restaurantName || null,
          recipient_role: role || "waiter",
          phone_masked: maskPhone(formattedTo),
          provider: "twilio",
          status: "failed",
          message_preview: message.slice(0, 140),
          error_message: errText.slice(0, 240),
          latency_ms: latencyMs,
        });
        return NextResponse.json({ ok: false, error: errText }, { status: 502 });
      }
      await recordSmsLog({
        restaurant_name: restaurantName || null,
        recipient_role: role || "waiter",
        phone_masked: maskPhone(formattedTo),
        provider: "twilio",
        status: "sent",
        message_preview: message.slice(0, 140),
        latency_ms: latencyMs,
      });
      return NextResponse.json({ ok: true, mode: "twilio", to: formattedTo, role });
    }

    // 3. Instant Email Push Fallback (when no SMS gateway is configured and staff email is available)
    let emailSent = false;
    const smtpUser = process.env.SMTP_USER || "findine.cafe@gmail.com";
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
          from: `${restaurantName || "Findine"} Alerts <findine.cafe@gmail.com>`,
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
    await recordSmsLog({
      restaurant_name: restaurantName || null,
      recipient_role: role || "waiter",
      phone_masked: maskPhone(formattedTo),
      provider: emailSent ? "smtp_fallback" : "unconfigured",
      status: emailSent ? "email_fallback" : "logged",
      message_preview: message.slice(0, 140),
    });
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

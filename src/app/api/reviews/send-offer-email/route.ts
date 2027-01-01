import { NextRequest, NextResponse } from "next/server";
import { escapeHtml, safeHttpsUrl, sendResendEmail } from "@/lib/authStore";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sessionCookie";
import { enforceOperationalAccessGuard } from "@/lib/saasBillingEngine";

export async function POST(req: NextRequest) {
  try {
    const session = await verifySessionToken(
      req.cookies.get(SESSION_COOKIE_NAME)?.value
    );
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Authentication required to send review offer emails." },
        { status: 401 }
      );
    }
    const guard = await enforceOperationalAccessGuard(session.tenant_code);
    if (!guard.allowed) return guard.response;

    const {
      toEmail,
      customerName,
      restaurantName,
      headline,
      description,
      discountLabel,
      couponCode,
      minOrderAmount,
      offerUrl,
    } = (await req.json()) as {
      toEmail?: string;
      customerName?: string;
      restaurantName?: string;
      headline?: string;
      description?: string;
      discountLabel?: string;
      couponCode?: string;
      minOrderAmount?: number;
      offerUrl?: string;
    };

    const cleanTo = toEmail?.trim();
    if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
      return NextResponse.json(
        { ok: false, error: "Valid customer email is required." },
        { status: 400 }
      );
    }

    const restName = (restaurantName || "Findine Restaurant").trim().slice(0, 80);
    const dynamicFrom = `${restName.replace(/[<>"]/g, "")} <findine.cafe@gmail.com>`;
    const validOfferUrl =
      safeHttpsUrl(offerUrl) ||
      `${process.env.NEXT_PUBLIC_SITE_URL || "https://findine-two.vercel.app"}/review-offer`;
    const safeMin = Math.max(0, Number(minOrderAmount) || 0);

    const result = await sendResendEmail({
      to: cleanTo,
      fromOverride: dynamicFrom,
      subject: `${String(headline || "Unlock your next-order discount").slice(0, 120)} — ${restName}`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:540px;margin:0 auto;padding:32px;border:1px solid #EAE7DE;border-radius:20px;background:#F8F6F0;color:#27332B;">
          <div style="font-size:12px;font-weight:700;color:#214A35;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
            ${escapeHtml(restName)} • Exclusive Reward
          </div>
          <h2 style="margin:0 0 10px;color:#27332B;font-size:24px;">
            Hi ${escapeHtml(customerName || "Guest")}, ${escapeHtml(headline || "Get a special discount on your next visit!")}
          </h2>
          <p style="font-size:14px;line-height:1.6;color:#4a594e;margin:0 0 20px;">
            ${escapeHtml(description || "Leave us a quick Google review and unlock your reward code automatically for your next order.")}
          </p>
          <div style="background:#FFFFFF;border:1px dashed #214A35;border-radius:14px;padding:18px;margin-bottom:24px;text-align:center;">
            <div style="font-size:11px;font-weight:700;color:#6f7b72;text-transform:uppercase;">
              ${escapeHtml(discountLabel || "NEXT ORDER OFFER")} • MIN ORDER ₹${safeMin}
            </div>
            <div style="font-size:24px;font-weight:800;letter-spacing:3px;color:#214A35;margin-top:6px;font-family:monospace;">
              ${escapeHtml(couponCode || "REVIEW20")}
            </div>
          </div>
          <div style="text-align:center;">
            <a href="${escapeHtml(validOfferUrl)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#214A35;color:#FFFFFF;font-weight:700;font-size:14px;text-decoration:none;">
              Leave a Google Review &amp; Unlock Offer →
            </a>
          </div>
          <p style="font-size:11px;color:#6f7b72;text-align:center;margin-top:20px;">
            Sent from findine.cafe@gmail.com via Findine
          </p>
        </div>
      `,
    });

    return NextResponse.json({
      ok: true,
      requestedFrom: dynamicFrom,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to send review email" },
      { status: 500 }
    );
  }
}

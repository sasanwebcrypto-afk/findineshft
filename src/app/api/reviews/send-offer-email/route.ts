import { NextRequest, NextResponse } from "next/server";
import { sendResendEmail } from "@/lib/authStore";

function slugifyRestaurant(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 24);
  return slug || "restaurant";
}

export async function POST(req: NextRequest) {
  try {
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

    const restName = (restaurantName || "Findine Restaurant").trim();
    const restSlug = slugifyRestaurant(restName);
    const dynamicFrom = `${restName} <hello@${restSlug}.findine.indevs.in>`;

    const result = await sendResendEmail({
      to: cleanTo,
      fromOverride: dynamicFrom,
      subject: `${headline || "Unlock your next-order discount"} — ${restName}`,
      html: `
        <div style="font-family:Inter,sans-serif;max-width:540px;margin:0 auto;padding:32px;border:1px solid #EAE7DE;border-radius:20px;background:#F8F6F0;color:#27332B;">
          <div style="font-size:12px;font-weight:700;color:#214A35;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
            ${restName} • Exclusive Reward
          </div>
          <h2 style="margin:0 0 10px;color:#27332B;font-size:24px;">
            Hi ${customerName || "Guest"}, ${headline || "Get a special discount on your next visit!"}
          </h2>
          <p style="font-size:14px;line-height:1.6;color:#4a594e;margin:0 0 20px;">
            ${description || "Leave us a quick Google review and unlock your reward code automatically for your next order."}
          </p>
          <div style="background:#FFFFFF;border:1px dashed #214A35;border-radius:14px;padding:18px;margin-bottom:24px;text-align:center;">
            <div style="font-size:11px;font-weight:700;color:#6f7b72;text-transform:uppercase;">
              ${discountLabel || "NEXT ORDER OFFER"} • MIN ORDER ₹${minOrderAmount ?? 0}
            </div>
            <div style="font-size:24px;font-weight:800;letter-spacing:3px;color:#214A35;margin-top:6px;font-family:monospace;">
              ${couponCode || "REVIEW20"}
            </div>
          </div>
          <div style="text-align:center;">
            <a href="${offerUrl || "#"}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#214A35;color:#FFFFFF;font-weight:700;font-size:14px;text-decoration:none;">
              Leave a Google Review &amp; Unlock Offer →
            </a>
          </div>
          <p style="font-size:11px;color:#6f7b72;text-align:center;margin-top:20px;">
            Sent from ${restSlug}.findine.indevs.in via Findine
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

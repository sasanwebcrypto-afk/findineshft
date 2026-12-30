"use client";

import React, { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles, Star, Gift, ExternalLink, CheckCircle2 } from "lucide-react";
import { useDineos } from "@/lib/store";
import {
  DEFAULT_REVIEW_GREED,
  getGoogleReviewWriteUrl,
  loadReviewGreedConfig,
  type ReviewGreedConfig,
} from "@/lib/reviewGreed";

const emptySubscribe = () => () => {};

function safeExternalUrl(raw?: string | null): string {
  if (!raw) return "https://www.google.com/maps";
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.toString() : "https://www.google.com/maps";
  } catch {
    return "https://www.google.com/maps";
  }
}

function ReviewOfferContent() {
  const searchParams = useSearchParams();
  const { org } = useDineos();

  const orgId = searchParams.get("org") || org.id;
  const tc = searchParams.get("tc") || "";
  const phone = searchParams.get("phone") || "";
  const customerName = searchParams.get("name") || "Guest";

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [unlocking, setUnlocking] = useState(false);
  const [remoteOrg, setRemoteOrg] = useState<{
    name?: string;
    google_review_url?: string;
    google_maps_url?: string;
    google_place_id?: string;
  } | null>(null);
  const [remoteOffer, setRemoteOffer] = useState<ReviewGreedConfig | null>(null);

  useEffect(() => {
    if (!tc) return;
    let cancelled = false;
    fetch(`/api/qr/public-state?tenant_code=${encodeURIComponent(tc)}`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.found) return;
        if (d.org) setRemoteOrg(d.org);
        if (d.reviewGreed && typeof d.reviewGreed === "object") {
          setRemoteOffer({ ...DEFAULT_REVIEW_GREED, ...d.reviewGreed });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tc]);

  const effectiveName = remoteOrg?.name || org.name;
  const offer = remoteOffer || (mounted ? loadReviewGreedConfig(orgId) : DEFAULT_REVIEW_GREED);
  const googleUrl = safeExternalUrl(
    remoteOrg?.google_review_url ||
      (remoteOrg?.google_place_id
        ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(remoteOrg.google_place_id)}`
        : remoteOrg?.google_maps_url) ||
      (mounted ? getGoogleReviewWriteUrl(orgId, org) : "https://www.google.com/maps")
  );

  const handleReviewRedirect = async () => {
    setUnlocking(true);
    try {
      if (phone) {
        localStorage.setItem(`dineos_reviewed_phone_${phone.replace(/\D/g, "").slice(-10)}`, "1");
      }
      localStorage.setItem(`dineos_reviewed_org_${orgId}`, "1");
      await fetch("/api/qr/customer-session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, hasReviewed: true }),
      });
    } catch {
      // ignore
    }
    window.location.href = googleUrl;
  };

  const discountLabel =
    offer.discount_type === "percent"
      ? `${offer.discount_value}% OFF`
      : `₹${offer.discount_value} OFF`;

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#27332B] flex flex-col justify-between max-w-md mx-auto p-6">
      <div className="space-y-6 mt-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EFE5] text-[#214A35] text-[10px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-[#C49A5A]" /> Exclusive New Guest Reward
          </span>
          <span className="text-xs font-semibold text-[#214A35]">{effectiveName}</span>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#214A35]">Hi {customerName},</p>
          <h1
            className="text-3xl font-bold text-[#27332B] leading-tight"
            style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
          >
            {offer.headline}
          </h1>
          <p className="text-xs text-[#27332B]/75 leading-relaxed">
            {offer.description}
          </p>
        </div>

        {/* Greed Offer Card */}
        <div className="rounded-3xl bg-white border border-[#EAE7DE] p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-[#E8EFE5] text-[#214A35] flex items-center justify-center">
              <Gift className="w-6 h-6" />
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#27332B]/50">
                NEXT ORDER REWARD
              </div>
              <div className="text-2xl font-bold text-[#214A35]">{discountLabel}</div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F8F6F0] border border-dashed border-[#214A35]/30 p-4 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#27332B]/50">
                OFFER CODE
              </div>
              <div className="text-lg font-extrabold tracking-wider text-[#214A35] font-mono">
                {offer.coupon_code}
              </div>
            </div>
            <div className="text-right text-[11px] text-[#27332B]/70">
              Min order ₹{offer.min_order_amount}
            </div>
          </div>

          <div className="space-y-2 text-xs text-[#27332B]/75">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#214A35] shrink-0" />
              <span>Tap the button below to rate us on Google</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#214A35] shrink-0" />
              <span>This offer automatically appears in your Offers tab on your next QR scan</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Google Review Redirect CTA */}
      <div className="pt-6 pb-2 space-y-3">
        <button
          onClick={handleReviewRedirect}
          disabled={unlocking}
          className="w-full py-4 rounded-2xl bg-[#214A35] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg hover:bg-[#193A29] transition disabled:opacity-60"
        >
          <Star className="w-4 h-4 fill-[#C49A5A] text-[#C49A5A]" />
          {unlocking ? "Opening Google Reviews..." : "Leave a Google Review"}
          <ExternalLink className="w-4 h-4" />
        </button>
        <p className="text-center text-[10px] text-[#27332B]/50">
          Redirects to Google Reviews • Offer unlocks instantly for your next order
        </p>
      </div>
    </div>
  );
}

export default function ReviewOfferPage() {
  return (
    <Suspense fallback={null}>
      <ReviewOfferContent />
    </Suspense>
  );
}

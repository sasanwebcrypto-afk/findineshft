"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Star, MessageSquare, Globe, CheckCircle2, RefreshCw, X, ExternalLink, Gift, Send, Clock } from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";
import {
  DEFAULT_REVIEW_GREED,
  getGoogleReviewWriteUrl,
  loadReviewGreedConfig,
  saveReviewGreedConfig,
  type ReviewGreedConfig,
} from "@/lib/reviewGreed";

interface GoogleProfileConnection {
  businessName: string;
  placeId: string;
  mapsUrl: string;
  connectedAt: string;
  rating?: number;
  totalReviews?: number;
  liveSync?: boolean;
}

interface GoogleReviewItem {
  id: string;
  customer_name: string;
  rating: number;
  comment: string;
  created_at: string;
  reply?: string;
}

interface RegisteredQrCustomer {
  name: string;
  phone: string;
  email?: string;
  ip: string;
  registeredAt: string;
  reviewLinkSent?: boolean;
  reviewLinkSentAt?: string;
  hasReviewed?: boolean;
}

const DEFAULT_GOOGLE_REVIEWS: GoogleReviewItem[] = [
  {
    id: "gmb-1",
    customer_name: "Rohan Deshmukh",
    rating: 5,
    comment: "Found this place on Google Maps — espresso tonic and wood-fired flatbread were top notch. Super fast QR ordering!",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
  },
  {
    id: "gmb-2",
    customer_name: "Sneha Iyer",
    rating: 5,
    comment: "Great ambience and zero wait for the bill. Staff was attentive and food arrived piping hot.",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
    reply: "Thank you Sneha! Looking forward to hosting you again soon.",
  },
  {
    id: "gmb-3",
    customer_name: "Vikramaditya Rao",
    rating: 4,
    comment: "Loved the truffle mushroom pasta and cold brew. Weekend evenings get busy, recommend booking a table.",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 96).toISOString(),
  },
];

export default function ReviewsPage() {
  const {
    org,
    reviews,
    coupons,
    updateOrg,
    addCoupon,
    replyReview,
    pushNotification,
  } = useDineos();
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [sourceFilter, setSourceFilter] = useState<"all" | "google" | "in_app">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [googleProfile, setGoogleProfile] = useState<GoogleProfileConnection | null>(null);
  const [googleReviews, setGoogleReviews] = useState<GoogleReviewItem[]>([]);

  const [greedConfig, setGreedConfig] = useState<ReviewGreedConfig>(DEFAULT_REVIEW_GREED);
  const [greedSaved, setGreedSaved] = useState(false);
  const [qrCustomers, setQrCustomers] = useState<RegisteredQrCustomer[]>([]);
  const [sendingPhone, setSendingPhone] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState("");

  const [formBusinessName, setFormBusinessName] = useState("");
  const [formPlaceId, setFormPlaceId] = useState("");
  const [formMapsUrl, setFormMapsUrl] = useState("");
  const [formError, setFormError] = useState("");
  const [syncing, setSyncing] = useState(false);

  const [nowMs, setNowMs] = useState<number>(0);

  const storageKey = `dineos_google_profile_${org.id}`;

  const persistGoogleState = useCallback(
    (profile: GoogleProfileConnection | null, nextReviews: GoogleReviewItem[]) => {
      try {
        if (!profile) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(
            storageKey,
            JSON.stringify({ profile, reviews: nextReviews })
          );
        }
      } catch {
        // ignore
      }
    },
    [storageKey]
  );

  const fetchAndSyncGoogleReviews = useCallback(
    async (
      profile: GoogleProfileConnection,
      existingReviews: GoogleReviewItem[] = []
    ) => {
      setSyncing(true);
      try {
        const res = await fetch(
          `/api/reviews/google?placeId=${encodeURIComponent(profile.placeId)}`
        );
        const data = res.ok ? await res.json().catch(() => null) : null;

        let nextProfile: GoogleProfileConnection = { ...profile };
        let nextReviews: GoogleReviewItem[] =
          existingReviews.length > 0 ? existingReviews : DEFAULT_GOOGLE_REVIEWS;

        if (data?.live && Array.isArray(data.reviews) && data.reviews.length > 0) {
          const replyMap = new Map(
            existingReviews.filter((r) => r.reply).map((r) => [r.id, r.reply])
          );
          nextReviews = data.reviews.map((r: GoogleReviewItem) => ({
            ...r,
            reply: replyMap.get(r.id) || r.reply,
          }));
          nextProfile = {
            ...profile,
            businessName: data.name || profile.businessName,
            mapsUrl: data.mapsUrl || profile.mapsUrl,
            rating: data.rating,
            totalReviews: data.user_ratings_total,
            liveSync: true,
          };
        } else {
          nextProfile = {
            ...profile,
            liveSync: false,
          };
        }

        setGoogleProfile(nextProfile);
        setGoogleReviews(nextReviews);
        persistGoogleState(nextProfile, nextReviews);
      } catch {
        setGoogleProfile(profile);
        setGoogleReviews(
          existingReviews.length > 0 ? existingReviews : DEFAULT_GOOGLE_REVIEWS
        );
      } finally {
        setSyncing(false);
      }
    },
    [persistGoogleState]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setFormBusinessName(org.name);
      setGreedConfig(loadReviewGreedConfig(org.id));
      setNowMs(Date.now());
    });

    const refreshCustomers = () => {
      const qs =
        org.id && org.tenant_code !== "FN-000000"
          ? `&orgId=${encodeURIComponent(org.id)}`
          : "";
      fetch(`/api/qr/customer-session?all=1${qs}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json().catch(() => null) : null))
        .then((data) => {
          if (!cancelled && Array.isArray(data?.customers)) {
            setQrCustomers(data.customers);
          }
        })
        .catch(() => {});
    };
    refreshCustomers();
    const timer = setInterval(() => {
      refreshCustomers();
      setNowMs(Date.now());
    }, 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [org.id, org.name, org.tenant_code]);

  const buildOfferLink = useCallback(
    (c: RegisteredQrCustomer) => {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      return `${origin}/review-offer?org=${encodeURIComponent(org.id)}&phone=${encodeURIComponent(
        c.phone
      )}&name=${encodeURIComponent(c.name)}`;
    },
    [org.id]
  );

  const handleSendReviewLink = useCallback(
    async (c: RegisteredQrCustomer) => {
      setSendingPhone(c.phone);
      const link = buildOfferLink(c);
      const directGoogleReviewUrl = getGoogleReviewWriteUrl(org.id, org);
      try {
        await fetch("/api/notifications/sms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: c.phone,
            role: "customer",
            restaurantName: org.name,
            message: `Hi ${c.name}, thank you for visiting ${org.name}! ${greedConfig.headline} Leave your Google review here: ${directGoogleReviewUrl} (or unlock reward at ${link})`,
          }),
        });
        if (c.email) {
          await fetch("/api/reviews/send-offer-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              toEmail: c.email,
              customerName: c.name,
              restaurantName: org.name,
              headline: greedConfig.headline,
              description: greedConfig.description,
              discountLabel:
                greedConfig.discount_type === "percent"
                  ? `${greedConfig.discount_value}% OFF`
                  : `₹${greedConfig.discount_value} OFF`,
              couponCode: greedConfig.coupon_code,
              minOrderAmount: greedConfig.min_order_amount,
              offerUrl: link,
            }),
          });
        }
        await fetch("/api/qr/customer-session", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: c.phone, reviewLinkSent: true }),
        });
        pushNotification({
          title: `Google Review Request Sent • ${c.name}`,
          message: `Dispatched to ${c.phone}. Tap to open ${
            org.google_business_name || org.name
          }'s Google Business Profile review page.`,
          target_role: "all",
          phone: c.phone,
          type: "review_request",
          action_url: directGoogleReviewUrl,
          action_label: "Open Google Review Page & Profile →",
        });
        setReviewNotice(
          `Sent Google Review notification & SMS request to ${c.name} (${c.phone}). Clicking the notification opens your Google Business Profile review page.`
        );
        setTimeout(() => setReviewNotice(""), 4500);
        setQrCustomers((prev) =>
          prev.map((item) =>
            item.phone === c.phone
              ? { ...item, reviewLinkSent: true, reviewLinkSentAt: new Date().toISOString() }
              : item
          )
        );
      } catch {
        // ignore
      } finally {
        setSendingPhone(null);
      }
    },
    [buildOfferLink, greedConfig, org, pushNotification]
  );

  const handleSendTestReviewNotification = () => {
    const directGoogleReviewUrl = getGoogleReviewWriteUrl(org.id, org);
    pushNotification({
      title: `Review Request: ${org.google_business_name || org.name}`,
      message: `${greedConfig.headline} — Click to open ${
        org.google_business_name || org.name
      }'s live Google Business Profile review page.`,
      target_role: "all",
      type: "review_request",
      action_url: directGoogleReviewUrl,
      action_label: "Open Google Review Page →",
    });
    setReviewNotice(
      `Generated clickable Google Review notification pointing to: ${directGoogleReviewUrl}`
    );
    setTimeout(() => setReviewNotice(""), 5000);
  };

  useEffect(() => {
    if (!greedConfig.enabled || qrCustomers.length === 0 || nowMs === 0) return;
    const due = qrCustomers.filter((c) => {
      if (c.reviewLinkSent || c.hasReviewed) return false;
      const elapsed = nowMs - new Date(c.registeredAt).getTime();
      return elapsed >= 15 * 60 * 1000;
    });
    if (due.length > 0 && !sendingPhone) {
      Promise.resolve().then(() => {
        handleSendReviewLink(due[0]);
      });
    }
  }, [qrCustomers, greedConfig.enabled, nowMs, sendingPhone, handleSendReviewLink]);

  useEffect(() => {
    let cancelled = false;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.profile) {
          const savedReviews = Array.isArray(parsed.reviews)
            ? parsed.reviews
            : DEFAULT_GOOGLE_REVIEWS;
          Promise.resolve().then(() => {
            if (cancelled) return;
            setGoogleProfile(parsed.profile);
            setGoogleReviews(savedReviews);
            fetchAndSyncGoogleReviews(parsed.profile, savedReviews);
          });
        }
      }
    } catch {
      // ignore
    }
    return () => {
      cancelled = true;
    };
  }, [storageKey, fetchAndSyncGoogleReviews]);

  const handleConnectGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formBusinessName.trim() || org.name;
    const rawUrl = formMapsUrl.trim();
    if (!cleanName && !rawUrl) {
      setFormError("Please enter your restaurant name or paste your Google Maps / Review link.");
      return;
    }
    setFormError("");

    // Automatically extract Place ID if pasted inside the Google link
    let cleanPlaceId = formPlaceId.trim();
    if (!cleanPlaceId && rawUrl) {
      const m1 = rawUrl.match(/placeid=([A-Za-z0-9_-]+)/i);
      const m2 = rawUrl.match(/(ChIJ[A-Za-z0-9_-]{10,})/);
      if (m1?.[1]) cleanPlaceId = m1[1];
      else if (m2?.[1]) cleanPlaceId = m2[1];
    }

    const cleanMapsUrl =
      rawUrl ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanName)}`;
    const reviewUrl = cleanPlaceId
      ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
          cleanPlaceId
        )}`
      : rawUrl.toLowerCase().includes("g.page") ||
        rawUrl.toLowerCase().includes("writereview")
      ? rawUrl
      : cleanMapsUrl;

    const profile: GoogleProfileConnection = {
      businessName: cleanName,
      placeId: cleanPlaceId,
      mapsUrl: cleanMapsUrl,
      connectedAt: new Date().toISOString(),
    };
    updateOrg({
      google_business_name: cleanName,
      google_place_id: cleanPlaceId || null,
      google_maps_url: cleanMapsUrl,
      google_review_url: reviewUrl,
    });
    setModalOpen(false);
    await fetchAndSyncGoogleReviews(profile, []);
  };

  const handleSyncGoogle = () => {
    if (!googleProfile) return;
    fetchAndSyncGoogleReviews(googleProfile, googleReviews);
  };

  const handleDisconnectGoogle = () => {
    setGoogleProfile(null);
    setGoogleReviews([]);
    setSourceFilter("all");
    updateOrg({
      google_business_name: null,
      google_place_id: null,
      google_maps_url: null,
      google_review_url: null,
    });
    persistGoogleState(null, []);
  };

  const handleReplyGoogle = (id: string, reply: string) => {
    const next = googleReviews.map((r) => (r.id === id ? { ...r, reply } : r));
    setGoogleReviews(next);
    persistGoogleState(googleProfile, next);
  };

  const handleSaveGreed = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: ReviewGreedConfig = {
      ...greedConfig,
      coupon_code: greedConfig.coupon_code.trim().toUpperCase() || "REVIEW20",
    };
    setGreedConfig(cleaned);
    saveReviewGreedConfig(org.id, cleaned);
    if (
      !coupons.some(
        (c) => c.code.toUpperCase() === cleaned.coupon_code.toUpperCase()
      )
    ) {
      addCoupon({
        code: cleaned.coupon_code,
        discount_type: cleaned.discount_type,
        discount_value: cleaned.discount_value,
        min_order_amount: cleaned.min_order_amount,
        is_active: cleaned.enabled,
      });
    }
    setGreedSaved(true);
    setTimeout(() => setGreedSaved(false), 2500);
  };

  const combinedReviews = [
    ...(googleProfile
      ? googleReviews.map((r) => ({ ...r, source: "google" as const }))
      : []),
    ...reviews.map((r) => ({ ...r, source: "in_app" as const })),
  ].filter((r) => sourceFilter === "all" || r.source === sourceFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">Customer Reviews &amp; GMB Feedback</h1>
          <p className="text-xs text-[#6f7b72]">
            Monitor guest ratings and reply to feedback across dine-in, QR orders, and Google Business Profile.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {googleProfile ? (
            <>
              <button
                onClick={handleSyncGoogle}
                className="dineos-btn bg-white border border-[#e3e7df] text-[#24342a] hover:bg-[#f7faf7]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing..." : "Sync Google Reviews"}
              </button>
              <button
                onClick={handleDisconnectGoogle}
                className="dineos-btn bg-white border border-red-200 text-red-600 hover:bg-red-50"
              >
                Disconnect Google
              </button>
            </>
          ) : (
            <button
              onClick={() => setModalOpen(true)}
              className="dineos-btn dineos-btn-primary"
            >
              <Globe className="w-3.5 h-3.5" />
              Connect Google Profile
            </button>
          )}
        </div>
      </div>

      {googleProfile && (
        <div className="dineos-panel flex flex-wrap items-center justify-between gap-4 bg-[#f7faf7] border-[#dce9df]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#176B50] text-white flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#24342a]">
                  {googleProfile.businessName}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#edf6ef] border border-[#dce9df] text-[#176B50] text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" /> Google Connected
                </span>
              </div>
              <div className="text-[11px] text-[#6f7b72] mt-0.5">
                Place ID: <span className="font-mono">{googleProfile.placeId}</span> •{" "}
                {googleProfile.rating ? `★ ${googleProfile.rating} (${googleProfile.totalReviews ?? googleReviews.length} total) • ` : ""}
                {googleReviews.length} Google reviews shown
              </div>
            </div>
          </div>

          <a
            href={googleProfile.mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#176B50] hover:underline"
          >
            Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Review Greed Section */}
      <div className="dineos-panel space-y-4 border-[#dce9df] bg-[#fbfdfb]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eaf3ec] text-[#176B50] flex items-center justify-center">
              <Gift className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#24342a]">Review Greed</h2>
              <p className="text-[11px] text-[#6f7b72]">
                Reward new customers with a discount on their next order when they leave a Google review (link sent 15 minutes after registration).
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#24342a] cursor-pointer">
            <input
              type="checkbox"
              checked={greedConfig.enabled}
              onChange={(e) =>
                setGreedConfig((p) => ({ ...p, enabled: e.target.checked }))
              }
              className="accent-[#176B50] w-4 h-4"
            />
            Active for New Customers
          </label>
        </div>

        <form onSubmit={handleSaveGreed} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1">
              Greed Offer Headline *
            </label>
            <input
              value={greedConfig.headline}
              onChange={(e) =>
                setGreedConfig((p) => ({ ...p, headline: e.target.value }))
              }
              placeholder="e.g. Get 20% OFF on your next order!"
              className="w-full rounded-lg bg-white border border-[#e3e7df] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1">
              Coupon Code *
            </label>
            <input
              value={greedConfig.coupon_code}
              onChange={(e) =>
                setGreedConfig((p) => ({
                  ...p,
                  coupon_code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="REVIEW20"
              className="w-full rounded-lg bg-white border border-[#e3e7df] px-3 py-2 text-xs font-mono uppercase text-[#202a24]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1">
              Offer Message for Customer
            </label>
            <input
              value={greedConfig.description}
              onChange={(e) =>
                setGreedConfig((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="Leave us a quick Google review and unlock an instant discount..."
              className="w-full rounded-lg bg-white border border-[#e3e7df] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1">
              Discount Type
            </label>
            <select
              value={greedConfig.discount_type}
              onChange={(e) =>
                setGreedConfig((p) => ({
                  ...p,
                  discount_type: e.target.value as "percent" | "flat",
                }))
              }
              className="w-full rounded-lg bg-white border border-[#e3e7df] px-3 py-2 text-xs text-[#202a24]"
            >
              <option value="percent">Percentage (% OFF)</option>
              <option value="flat">Flat Amount (₹ OFF)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1">
              Discount Value
            </label>
            <input
              type="number"
              min={1}
              value={greedConfig.discount_value}
              onChange={(e) =>
                setGreedConfig((p) => ({
                  ...p,
                  discount_value: Number(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg bg-white border border-[#e3e7df] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1">
              Minimum Order (₹)
            </label>
            <input
              type="number"
              min={0}
              value={greedConfig.min_order_amount}
              onChange={(e) =>
                setGreedConfig((p) => ({
                  ...p,
                  min_order_amount: Number(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg bg-white border border-[#e3e7df] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>

          <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`/review-offer?org=${encodeURIComponent(org.id)}&name=Guest`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#176B50] hover:underline"
              >
                Preview Customer Review Offer Screen <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={handleSendTestReviewNotification}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eaf3ec] border border-[#dce9df] text-xs font-bold text-[#176B50] hover:bg-[#dce9df]"
              >
                <Send className="w-3 h-3" /> Send Test Google Review Notification
              </button>
            </div>

            <div className="flex items-center gap-2">
              {greedSaved && (
                <span className="text-xs font-semibold text-[#176B50]">
                  Saved &amp; synced to Offers!
                </span>
              )}
              <button type="submit" className="dineos-btn dineos-btn-primary">
                Save Review Greed Offer
              </button>
            </div>
          </div>
          {reviewNotice && (
            <div className="md:col-span-3 rounded-xl bg-[#eaf3ec] border border-[#dce9df] px-3 py-2 text-xs font-semibold text-[#176B50] flex flex-wrap items-center justify-between gap-2">
              <span>{reviewNotice}</span>
              <a
                href={getGoogleReviewWriteUrl(org.id, org)}
                target="_blank"
                rel="noreferrer"
                className="underline font-bold inline-flex items-center gap-1"
              >
                Open Google Review Page <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </form>

        {/* New Customers 15-Minute Review Link Queue */}
        <div className="pt-3 border-t border-[#e9ede7] space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-[#24342a] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#176B50]" />
              New Customers • 15-Min Review Link Queue ({qrCustomers.length})
            </div>
          </div>

          {qrCustomers.length > 0 && (
            <div className="space-y-2">
              {qrCustomers.map((c) => {
                const elapsedMs =
                  nowMs > 0 ? Math.max(0, nowMs - new Date(c.registeredAt).getTime()) : 0;
                const delayMs = 15 * 60 * 1000;
                const minsLeft = Math.max(0, Math.ceil((delayMs - elapsedMs) / 60000));
                const readyToSend = nowMs > 0 && elapsedMs >= delayMs;

                return (
                  <div
                    key={c.phone}
                    className="rounded-xl bg-white border border-[#e9ede7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#24342a]">{c.name}</span>
                        <span className="text-[11px] text-[#6f7b72]">{c.phone}</span>
                        {c.email && (
                          <span className="text-[11px] text-[#8a948c]">{c.email}</span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#8a948c] mt-0.5 flex flex-wrap items-center gap-2">
                        <span>IP: {c.ip}</span>
                        <span>•</span>
                        <span>
                          {readyToSend
                            ? "15m elapsed — ready to send"
                            : `15m link scheduled in ${minsLeft} min`}
                        </span>
                        {c.hasReviewed && (
                          <span className="px-1.5 py-0.5 rounded bg-[#edf6ef] text-[#176B50] font-bold">
                            Reviewed ✓ (Offer Unlocked)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={buildOfferLink(c)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-[#e3e7df] text-[11px] font-semibold text-[#24342a] hover:bg-[#f7faf7]"
                      >
                        Open Link
                      </a>
                      <button
                        onClick={() => handleSendReviewLink(c)}
                        disabled={sendingPhone === c.phone}
                        className="dineos-btn dineos-btn-primary text-[11px]"
                      >
                        <Send className="w-3 h-3" />
                        {c.reviewLinkSent
                          ? "Resend Link"
                          : sendingPhone === c.phone
                          ? "Sending..."
                          : "Send Review Link"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Source Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all" as const, label: `All Reviews (${(googleProfile ? googleReviews.length : 0) + reviews.length})` },
          ...(googleProfile
            ? [{ id: "google" as const, label: `Google Reviews (${googleReviews.length})` }]
            : []),
          { id: "in_app" as const, label: `Dine-In & QR (${reviews.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSourceFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
              sourceFilter === tab.id
                ? "bg-[#176B50] border-[#176B50] text-white"
                : "bg-white border-[#e3e7df] text-[#4a594e] hover:bg-[#f7faf7]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {combinedReviews.map((rev) => (
          <div key={rev.id} className="dineos-panel space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#24342a]">{rev.customer_name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    rev.source === "google"
                      ? "bg-blue-50 text-blue-700 border border-blue-200"
                      : "bg-[#edf6ef] text-[#176B50] border border-[#dce9df]"
                  }`}
                >
                  {rev.source === "google" ? "Google" : "Dine-In / QR"}
                </span>
                <span className="flex items-center gap-0.5 text-amber-500 text-xs">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                  ))}
                </span>
              </div>
              <span className="text-[11px] text-[#8a948c]">
                <TimeAgo iso={rev.created_at} />
              </span>
            </div>
            <p className="text-xs text-[#4a594e]">{rev.comment}</p>
            {rev.reply ? (
              <div className="p-2.5 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs text-[#2c7957]">
                <strong>Owner Reply:</strong> {rev.reply}
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  value={replyText[rev.id] || ""}
                  onChange={(e) =>
                    setReplyText((p) => ({ ...p, [rev.id]: e.target.value }))
                  }
                  placeholder="Write a reply..."
                  className="flex-1 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-1.5 text-xs text-[#202a24]"
                />
                <button
                  onClick={() => {
                    const text = replyText[rev.id]?.trim();
                    if (!text) return;
                    if (rev.source === "google") {
                      handleReplyGoogle(rev.id, text);
                    } else {
                      replyReview(rev.id, text);
                    }
                    setReplyText((p) => ({ ...p, [rev.id]: "" }));
                  }}
                  className="dineos-btn dineos-btn-primary"
                >
                  <MessageSquare className="w-3 h-3" /> Reply
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#e3e7df] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e9ede7] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#176B50]" />
                <span className="font-bold text-sm text-[#24342a]">
                  Connect Google Business Profile
                </span>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-[#8a948c] hover:text-[#24342a]"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConnectGoogle} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                  {formError}
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#eaf3ec] border border-[#dce9df] text-xs text-[#176B50] space-y-1.5">
                <div className="font-bold">Easy 1-Step Setup</div>
                <p className="text-[11px] leading-relaxed text-[#24342a]/80">
                  Just paste your Google Maps / Review link below — or simply enter your restaurant name and we&apos;ll create the review link automatically.
                </p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    formBusinessName.trim() || org.name
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#176B50] underline"
                >
                  Find my restaurant on Google Maps <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1.5">
                  Restaurant Name *
                </label>
                <input
                  value={formBusinessName}
                  onChange={(e) => setFormBusinessName(e.target.value)}
                  placeholder="e.g. Roast & Ember Bistro"
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6f7b72] mb-1.5">
                  Paste Google Maps or Review Link (Recommended)
                </label>
                <input
                  value={formMapsUrl}
                  onChange={(e) => setFormMapsUrl(e.target.value)}
                  placeholder="https://g.page/r/... or https://maps.app.goo.gl/..."
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                />
              </div>

              <details className="text-xs">
                <summary className="cursor-pointer text-[11px] font-semibold text-[#6f7b72] hover:text-[#24342a]">
                  Advanced: Add Google Place ID (Optional)
                </summary>
                <div className="pt-2">
                  <input
                    value={formPlaceId}
                    onChange={(e) => setFormPlaceId(e.target.value)}
                    placeholder="Auto-detected from link, or paste ChIJ..."
                    className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
                  />
                </div>
              </details>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#e3e7df] text-xs font-semibold text-[#4a594e]"
                >
                  Cancel
                </button>
                <button type="submit" className="dineos-btn dineos-btn-primary">
                  Save &amp; Connect Google
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

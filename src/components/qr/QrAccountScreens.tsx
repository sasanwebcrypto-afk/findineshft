"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  Award,
  Bell,
  MapPin,
  Phone,
  Star,
  HelpCircle,
  ChevronDown,
  Mail,
  ExternalLink,
} from "lucide-react";
import { getGoogleReviewWriteUrl } from "@/lib/reviewGreed";
import { formatINR } from "@/lib/utils";
import { TimeAgo } from "@/components/TimeAgo";
import type {
  AppNotification,
  MenuItem,
  Order,
  Organization,
  Outlet,
  Review,
} from "@/types/dineos";
import type { QrCustomerProfile, QrScreen } from "./QrTypes";

const TIMELINE_STEPS = [
  { key: "new", label: "Order Placed" },
  { key: "accepted", label: "Order Accepted" },
  { key: "preparing", label: "Preparing in Kitchen" },
  { key: "ready", label: "Ready to Serve" },
  { key: "completed", label: "Completed" },
];

export function TrackingScreen({
  order,
  restaurantName,
  onHelp,
}: {
  order: Order | undefined;
  restaurantName: string;
  onHelp: () => void;
}) {
  if (!order) {
    return (
      <div className="p-6 text-center text-xs text-[#27332B]/60">
        No active order selected.
      </div>
    );
  }

  const isCancelledOrRefunded =
    order.status === "cancelled" || order.status === "refunded";
  const stepIndex =
    order.status === "served" || order.status === "completed"
      ? TIMELINE_STEPS.length - 1
      : isCancelledOrRefunded
      ? -1
      : Math.max(
          0,
          TIMELINE_STEPS.findIndex((s) => s.key === order.status)
        );

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2
            className="text-xl font-bold"
            style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
          >
            Live Order Tracking
          </h2>
          <p className="text-xs text-[#27332B]/65">
            {order.order_number} • {restaurantName}
          </p>
        </div>
        <button
          onClick={onHelp}
          className="px-3 py-1.5 rounded-full bg-white border border-[#EAE7DE] text-xs font-semibold flex items-center gap-1"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#214A35]" /> Help
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-5 space-y-4">
        {isCancelledOrRefunded ? (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
            This order was {order.status}. Please tap Help or speak with staff if you have questions.
          </div>
        ) : null}
        {TIMELINE_STEPS.map((step, i) => {
          const done = !isCancelledOrRefunded && i <= stepIndex;
          return (
            <div key={step.key} className="flex items-center gap-3">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  done
                    ? "bg-[#214A35] text-white"
                    : "bg-[#F8F6F0] border border-[#EAE7DE] text-[#27332B]/40"
                }`}
              >
                {done ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-3.5 h-3.5" />}
              </div>
              <div className="flex-1">
                <div
                  className={`text-xs font-bold ${
                    done ? "text-[#214A35]" : "text-[#27332B]/50"
                  }`}
                >
                  {step.label}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-2 text-xs">
        <div className="font-bold text-[#214A35]">Order Summary</div>
        {order.items.map((it) => (
          <div key={it.id} className="flex justify-between">
            <span>
              {it.quantity}× {it.name}
            </span>
            <span className="font-semibold">{formatINR(it.total_price)}</span>
          </div>
        ))}
        <div className="flex justify-between pt-2 border-t border-[#EAE7DE] font-bold">
          <span>Total ({order.payment_status.toUpperCase()})</span>
          <span className="text-[#214A35]">{formatINR(order.total_amount)}</span>
        </div>
      </div>
    </div>
  );
}

export function OrderHistoryScreen({
  orders,
  menuItems,
  onTrack,
  onReorder,
}: {
  orders: Order[];
  menuItems: MenuItem[];
  onTrack: (orderId: string) => void;
  onReorder: (order: Order) => void;
}) {
  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        My Orders
      </h2>
      {orders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#EAE7DE] p-8 text-center text-xs text-[#27332B]/60">
          No orders yet.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => {
            const anyAvailable = o.items.some((it) =>
              menuItems.some((m) => m.id === it.menu_item_id && m.is_available)
            );
            return (
              <div
                key={o.id}
                className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#27332B]">{o.order_number}</div>
                    <div className="text-[11px] text-[#27332B]/60">
                      <TimeAgo iso={o.created_at} /> • {o.items.length} items
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E8EFE5] text-[#214A35] text-[10px] font-bold uppercase">
                    {o.status}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#EAE7DE]">
                  <span className="text-sm font-bold text-[#214A35]">
                    {formatINR(o.total_amount)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onTrack(o.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] text-xs font-semibold"
                    >
                      Track
                    </button>
                    {anyAvailable && (
                      <button
                        onClick={() => onReorder(o)}
                        className="px-3 py-1.5 rounded-xl bg-[#214A35] text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Reorder
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProfileScreen({
  customer,
  favoritesCount,
  onSave,
  onNavigate,
}: {
  customer: QrCustomerProfile;
  favoritesCount: number;
  onSave: (c: QrCustomerProfile) => void;
  onNavigate: (s: QrScreen) => void;
}) {
  const [form, setForm] = useState(customer);
  const [saved, setSaved] = useState(false);

  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Your Profile
      </h2>

      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-3">
        <input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Full Name"
          className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-2 text-xs"
        />
        <input
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="Mobile Number"
          className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-2 text-xs"
        />
        <input
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="Email"
          className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] px-3 py-2 text-xs"
        />
        <button
          onClick={() => {
            onSave(form);
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
          className="w-full py-2.5 rounded-xl bg-[#214A35] text-white text-xs font-bold"
        >
          {saved ? "Saved ✓" : "Save Profile"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onNavigate("reviews")}
          className="p-3.5 rounded-2xl bg-white border border-[#EAE7DE] text-left text-xs font-bold"
        >
          Write a Review
        </button>
        <button
          onClick={() => onNavigate("help")}
          className="p-3.5 rounded-2xl bg-white border border-[#EAE7DE] text-left text-xs font-bold"
        >
          Help &amp; Support
        </button>
        <button
          onClick={() => onNavigate("info")}
          className="p-3.5 rounded-2xl bg-white border border-[#EAE7DE] text-left text-xs font-bold"
        >
          Restaurant Info
        </button>
        <div className="p-3.5 rounded-2xl bg-[#E8EFE5] text-xs font-bold text-[#214A35]">
          {favoritesCount} Saved Dishes
        </div>
      </div>
    </div>
  );
}

export function RewardsScreen({
  points,
  restaurantName,
  onNavigate,
}: {
  points: number;
  restaurantName: string;
  onNavigate: (s: QrScreen) => void;
}) {
  const pct = Math.min(100, Math.round((points / 500) * 100));
  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Loyalty &amp; Rewards
      </h2>

      <div className="rounded-2xl bg-[#214A35] text-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-[#E8EFE5]">
            {restaurantName} Club
          </span>
          <Award className="w-5 h-5 text-[#C49A5A]" />
        </div>
        <div className="text-3xl font-bold">{points} points</div>
        <div className="h-2 rounded-full bg-white/20 overflow-hidden">
          <div className="h-full bg-[#C49A5A]" style={{ width: `${pct}%` }} />
        </div>
        <div className="text-[11px] text-white/80">
          {Math.max(0, 500 - points)} points away from a complimentary artisan dessert
        </div>
      </div>

      <button
        onClick={() => onNavigate("coupons")}
        className="w-full py-3 rounded-2xl bg-white border border-[#EAE7DE] text-xs font-bold text-[#214A35]"
      >
        Browse Active Promo Coupons
      </button>
    </div>
  );
}

export function NotificationsScreen({
  notifications,
  org,
}: {
  notifications: AppNotification[];
  org?: Organization;
}) {
  const fallbackReviewUrl = org
    ? getGoogleReviewWriteUrl(org.id, org)
    : undefined;
  return (
    <div className="p-4 space-y-3">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Notifications
      </h2>
      {notifications.slice(0, 12).map((n) => {
        const targetUrl =
          n.action_url ||
          (n.type === "review_request" ? fallbackReviewUrl : undefined);
        return (
          <div
            key={n.id}
            onClick={() => {
              if (targetUrl && /^https:\/\//i.test(targetUrl)) {
                window.open(targetUrl, "_blank", "noopener,noreferrer");
              }
            }}
            className={`p-3.5 rounded-2xl bg-white border border-[#EAE7DE] flex items-start gap-3 ${
              targetUrl ? "cursor-pointer hover:border-[#214A35]" : ""
            }`}
          >
            <Bell className="w-4 h-4 text-[#214A35] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold">{n.title}</div>
              <div className="text-[11px] text-[#27332B]/70 mt-0.5">{n.message}</div>
              {targetUrl && (
                <a
                  href={targetUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-[#214A35] underline"
                >
                  {n.action_label || "Open Google Review Page →"}{" "}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function RestaurantInfoScreen({
  org,
  outlet,
}: {
  org: Organization;
  outlet: Outlet;
}) {
  const googleReviewUrl = getGoogleReviewWriteUrl(org.id, org);
  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        About {org.name}
      </h2>
      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-3 text-xs">
        <div className="flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-[#214A35] shrink-0" />
          <span>
            {outlet.name}, {outlet.address}, {outlet.city}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-[#214A35] shrink-0" />
          <span>Open Daily: 8:00 AM – 11:00 PM</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Phone className="w-4 h-4 text-[#214A35] shrink-0" />
          <span>{outlet.phone || org.phone || "Contact restaurant"}</span>
        </div>
        {org.fssai_license && (
          <div className="pt-2 border-t border-[#EAE7DE] text-[11px] text-[#27332B]/65">
            FSSAI License: {org.fssai_license} • GSTIN: {outlet.gstin || org.gstin}
          </div>
        )}
        <div className="pt-2 border-t border-[#EAE7DE] flex flex-wrap gap-2">
          <a
            href={googleReviewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#214A35] text-white text-xs font-bold"
          >
            <Star className="w-3.5 h-3.5 fill-[#C49A5A] text-[#C49A5A]" />
            Review {org.google_business_name || org.name} on Google{" "}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

export function ReviewsFeedbackScreen({
  reviews,
  onSubmitReview,
}: {
  reviews: Review[];
  onSubmitReview: (rating: number, comment: string) => void;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Reviews &amp; Feedback
      </h2>

      <div className="rounded-2xl bg-white border border-[#EAE7DE] p-4 space-y-3">
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((r) => (
            <button key={r} onClick={() => setRating(r)}>
              <Star
                className={`w-6 h-6 ${
                  r <= rating ? "fill-[#C49A5A] text-[#C49A5A]" : "text-[#EAE7DE]"
                }`}
              />
            </button>
          ))}
        </div>
        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Feedback"
          className="w-full rounded-xl bg-[#F8F6F0] border border-[#EAE7DE] p-3 text-xs"
        />
        <button
          onClick={() => {
            if (!comment.trim()) return;
            onSubmitReview(rating, comment.trim());
            setComment("");
            setSubmitted(true);
            setTimeout(() => setSubmitted(false), 2500);
          }}
          className="w-full py-2.5 rounded-xl bg-[#214A35] text-white text-xs font-bold"
        >
          {submitted ? "Thank you for your review ✓" : "Submit Review"}
        </button>
      </div>

      <div className="space-y-2.5">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="rounded-2xl bg-white border border-[#EAE7DE] p-3.5 space-y-1 text-xs"
          >
            <div className="flex justify-between font-bold">
              <span>{rev.customer_name}</span>
              <span className="text-[#C49A5A]">★ {rev.rating}</span>
            </div>
            <p className="text-[#27332B]/75">{rev.comment}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HelpSupportScreen() {
  const [open, setOpen] = useState<number | null>(0);
  const faqs = [
    { q: "How long does preparation take?", a: "Most dishes are prepared in 10–15 minutes." },
    { q: "Can I modify my order after placing it?", a: "Please speak to your table server immediately." },
  ];

  return (
    <div className="p-4 space-y-4">
      <h2
        className="text-xl font-bold"
        style={{ fontFamily: "var(--font-inter), Inter, system-ui, sans-serif" }}
      >
        Help &amp; Support
      </h2>

      <div className="space-y-2">
        <a
          href="tel:7359399121"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-[#EAE7DE] text-xs font-bold"
        >
          <Phone className="w-4 h-4 text-[#214A35]" /> Call Support: 7359399121
        </a>
        <a
          href="mailto:findine.cafe@gmail.com"
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-[#EAE7DE] text-xs font-bold"
        >
          <Mail className="w-4 h-4 text-[#214A35]" /> Email: findine.cafe@gmail.com
        </a>
      </div>

      <div className="space-y-2">
        {faqs.map((f, i) => (
          <div key={f.q} className="rounded-2xl bg-white border border-[#EAE7DE] overflow-hidden">
            <button
              onClick={() => setOpen(open === i ? null : i)}
              className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-left"
            >
              <span>{f.q}</span>
              <ChevronDown className="w-4 h-4" />
            </button>
            {open === i && (
              <div className="px-3.5 pb-3.5 text-xs text-[#27332B]/70">{f.a}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

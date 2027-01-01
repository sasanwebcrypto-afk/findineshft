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
  Mail,
  ExternalLink,
  Download,
  Plus,
  ReceiptText,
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
  TableBill,
  TableSession,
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
      <div className="h-full min-h-0 flex items-center justify-center p-6 text-center text-xs text-[#6B7280]">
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
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-3.5 gap-2.5">
      <div className="shrink-0 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#111827]">Live Order Tracking</h2>
          <p className="text-[11px] font-mono text-[#6B7280]">
            {order.order_number} ({restaurantName})
          </p>
        </div>
        <button
          type="button"
          onClick={onHelp}
          className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold flex items-center gap-1 text-[#111827]"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#6B7280]" /> Help
        </button>
      </div>

      <div className="rounded-xl bg-white border border-[#E5E7EB] p-3.5 space-y-2.5">
        {isCancelledOrRefunded && (
          <div className="p-2.5 rounded-lg bg-[#F3F4F6] border border-[#D1D5DB] text-xs text-[#111827] font-medium">
            This order was {order.status}. Please tap Help if you have questions.
          </div>
        )}
        {TIMELINE_STEPS.map((step, i) => {
          const done = !isCancelledOrRefunded && i <= stepIndex;
          return (
            <div key={step.key} className="flex items-center gap-2.5">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                  done
                    ? "bg-[#111827] text-white"
                    : "bg-[#F3F4F6] border border-[#E5E7EB] text-[#6B7280]"
                }`}
              >
                {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3 h-3" />}
              </div>
              <div
                className={`text-xs font-semibold ${
                  done ? "text-[#111827]" : "text-[#6B7280]"
                }`}
              >
                {step.label}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 rounded-xl bg-white border border-[#E5E7EB] p-3 flex flex-col justify-between gap-2 text-xs">
        <div className="font-semibold text-[#111827] shrink-0">Items ({order.items.length})</div>
        <div className="flex-1 min-h-0 flex gap-2 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden items-center">
          {order.items.map((it) => (
            <div
              key={it.id}
              className="w-44 shrink-0 snap-start rounded-lg bg-[#FAFAFA] border border-[#E5E7EB] p-2.5"
            >
              <div className="font-semibold text-[#111827] truncate">
                {it.quantity}× {it.name}
              </div>
              <div className="text-[11px] font-bold font-mono text-[#6B7280] mt-0.5">
                {formatINR(it.total_price)}
              </div>
            </div>
          ))}
        </div>
        <div className="shrink-0 flex justify-between pt-2 border-t border-[#E5E7EB] font-bold">
          <span>Total ({order.payment_status.toUpperCase()})</span>
          <span className="font-mono text-[#111827]">{formatINR(order.total_amount)}</span>
        </div>
      </div>
    </div>
  );
}

export function OrderHistoryScreen({
  orders,
  activeBill,
  menuItems,
  onTrack,
  onReorder,
  onViewTableBill,
}: {
  orders: Order[];
  activeBill?: TableBill | null;
  menuItems: MenuItem[];
  onTrack: (orderId: string) => void;
  onReorder: (order: Order) => void;
  onViewTableBill?: () => void;
}) {
  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col p-3.5 gap-2.5">
      <div className="shrink-0 flex items-center justify-between">
        <h2 className="text-base font-bold text-[#111827]">My Orders ({orders.length})</h2>
        {activeBill && onViewTableBill && (
          <button
            type="button"
            onClick={onViewTableBill}
            className="px-3 py-1.5 rounded-lg bg-[#111827] text-white text-xs font-semibold font-mono"
          >
            Bill {formatINR(activeBill.total_amount)}
          </button>
        )}
      </div>

      {activeBill && activeBill.total_amount > 0 && onViewTableBill && (
        <button
          type="button"
          onClick={onViewTableBill}
          className="shrink-0 w-full text-left rounded-xl bg-white border border-[#E5E7EB] p-3 flex items-center justify-between"
        >
          <div>
            <div className="text-xs font-semibold text-[#111827] font-mono">
              Table Bill {activeBill.bill_number}
            </div>
            <div className="text-[11px] text-[#6B7280] mt-0.5">
              {activeBill.submission_count} round{activeBill.submission_count === 1 ? "" : "s"}
            </div>
          </div>
          <span className="text-sm font-bold font-mono text-[#111827]">
            {formatINR(activeBill.total_amount)}
          </span>
        </button>
      )}

      {orders.length === 0 ? (
        <div className="flex-1 min-h-0 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center p-6 text-center text-xs text-[#6B7280]">
          No orders yet.
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
          {orders.map((o) => {
            const anyAvailable = o.items.some((it) =>
              menuItems.some((m) => m.id === it.menu_item_id && m.is_available)
            );
            return (
              <div
                key={o.id}
                className={`${
                  orders.length > 1 ? "w-[84%]" : "w-full"
                } shrink-0 snap-start rounded-xl bg-white border border-[#E5E7EB] p-3.5 flex flex-col justify-between gap-2`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold font-mono text-[#111827]">
                      {o.order_number}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">
                      <TimeAgo iso={o.created_at} /> ({o.items.length} items)
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#F3F4F6] border border-[#E5E7EB] text-[#111827] text-[10px] font-semibold uppercase">
                    {o.status}
                  </span>
                </div>

                <div className="text-xs text-[#6B7280] line-clamp-3">
                  {o.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
                  <span className="text-sm font-bold font-mono text-[#111827]">
                    {formatINR(o.total_amount)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onTrack(o.id)}
                      className="px-3 py-2 rounded-lg bg-white border border-[#D1D5DB] text-xs font-semibold text-[#111827]"
                    >
                      Track
                    </button>
                    {anyAvailable && (
                      <button
                        type="button"
                        onClick={() => onReorder(o)}
                        className="px-3 py-2 rounded-lg bg-[#111827] text-white text-xs font-semibold inline-flex items-center gap-1"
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

export function TableBillScreen({
  tableNumber,
  session,
  bill,
  sessionOrders,
  onOrderMore,
  onTrackOrder,
  onDownloadBill,
}: {
  tableNumber: string;
  session?: TableSession | null;
  bill?: TableBill | null;
  sessionOrders: Order[];
  onOrderMore: () => void;
  onTrackOrder: (orderId: string) => void;
  onDownloadBill: () => void;
  onRequestHelp?: () => void;
}) {
  const validRounds = sessionOrders
    .filter((o) => !o.is_held && o.status !== "cancelled" && o.status !== "refunded")
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  if (!bill || validRounds.length === 0) {
    return (
      <div className="h-full min-h-0 overflow-hidden flex flex-col justify-center items-center p-6 text-center gap-3">
        <ReceiptText className="w-8 h-8 text-[#6B7280]" />
        <div className="text-sm font-semibold text-[#111827]">
          No active orders on Table {tableNumber} yet
        </div>
        <p className="text-xs text-[#6B7280] max-w-xs">
          Every order submitted at Table {tableNumber} combines into one consolidated bill here.
        </p>
        <button
          type="button"
          onClick={onOrderMore}
          className="min-h-[42px] px-5 rounded-lg bg-[#111827] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Browse Menu
        </button>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-3.5 gap-2.5">
      <div className="shrink-0 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#111827]">Table {tableNumber} Bill</h2>
          <p className="text-[11px] font-mono text-[#6B7280]">
            {bill.bill_number}
            {session ? ` (${validRounds.length} rounds)` : ""}
          </p>
        </div>
        <span className="px-2.5 py-0.5 rounded bg-[#F3F4F6] border border-[#E5E7EB] text-[#111827] text-[10px] font-semibold uppercase">
          {bill.status.replace(/_/g, " ")}
        </span>
      </div>

      {/* Horizontal Swipeable Rounds */}
      <div className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
        {validRounds.map((ord, idx) => (
          <div
            key={ord.id}
            className={`${
              validRounds.length > 1 ? "w-[85%]" : "w-full"
            } shrink-0 snap-start rounded-xl bg-white border border-[#E5E7EB] p-3 flex flex-col justify-between gap-2`}
          >
            <div className="flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-[#F3F4F6] border border-[#E5E7EB] text-[10px] font-semibold text-[#111827]">
                  Round {ord.submission_number || idx + 1}
                </span>
                <span className="text-xs font-bold font-mono text-[#111827]">
                  {ord.order_number}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onTrackOrder(ord.id)}
                className="text-[11px] font-semibold text-[#111827] underline"
              >
                Track ({ord.status})
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden space-y-1 text-xs">
              {ord.items.slice(0, 4).map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-[#111827]">
                    {it.quantity}× {it.name}
                  </span>
                  <span className="font-semibold font-mono text-[#111827] shrink-0">
                    {formatINR(it.total_price)}
                  </span>
                </div>
              ))}
              {ord.items.length > 4 && (
                <div className="text-[10px] text-[#6B7280]">
                  +{ord.items.length - 4} more items
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Consolidated Financial Breakdown */}
      <div className="shrink-0 rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1 text-xs">
        <div className="flex justify-between text-[#6B7280]">
          <span>Subtotal</span>
          <span className="font-mono">{formatINR(bill.subtotal)}</span>
        </div>
        {bill.discount_amount > 0 && (
          <div className="flex justify-between text-[#111827] font-semibold">
            <span>Discounts</span>
            <span className="font-mono">-{formatINR(bill.discount_amount)}</span>
          </div>
        )}
        <div className="flex justify-between text-[#6B7280]">
          <span>Taxes (CGST + SGST)</span>
          <span className="font-mono">
            {formatINR(bill.cgst_amount + bill.sgst_amount + bill.igst_amount)}
          </span>
        </div>
        <div className="flex justify-between pt-1.5 border-t border-[#E5E7EB] text-sm font-bold text-[#111827]">
          <span>Consolidated Total</span>
          <span className="font-mono">{formatINR(bill.total_amount)}</span>
        </div>
      </div>

      <div className="shrink-0 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOrderMore}
          className="min-h-[44px] rounded-lg bg-[#111827] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Order More
        </button>
        <button
          type="button"
          onClick={onDownloadBill}
          className="min-h-[44px] rounded-lg bg-white border border-[#D1D5DB] text-[#111827] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Download Bill
        </button>
      </div>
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
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-3.5 gap-2.5">
      <h2 className="text-base font-bold text-[#111827] shrink-0">Your Profile</h2>

      <div className="rounded-xl bg-white border border-[#E5E7EB] p-3.5 space-y-2.5">
        <input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Enter full name"
          className="w-full rounded-lg bg-[#FAFAFA] border border-[#D1D5DB] px-3 py-2 text-xs"
        />
        <input
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="Enter mobile number"
          className="w-full rounded-lg bg-[#FAFAFA] border border-[#D1D5DB] px-3 py-2 text-xs"
        />
        <input
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="Enter email address"
          className="w-full rounded-lg bg-[#FAFAFA] border border-[#D1D5DB] px-3 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            onSave(form);
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
          className="w-full min-h-[40px] rounded-lg bg-[#111827] text-white text-xs font-semibold"
        >
          {saved ? "Saved" : "Save Profile"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate("reviews")}
          className="p-3 rounded-xl bg-white border border-[#E5E7EB] text-left text-xs font-semibold text-[#111827]"
        >
          Write a Review
        </button>
        <button
          type="button"
          onClick={() => onNavigate("help")}
          className="p-3 rounded-xl bg-white border border-[#E5E7EB] text-left text-xs font-semibold text-[#111827]"
        >
          Help &amp; Support
        </button>
        <button
          type="button"
          onClick={() => onNavigate("info")}
          className="p-3 rounded-xl bg-white border border-[#E5E7EB] text-left text-xs font-semibold text-[#111827]"
        >
          Restaurant Info
        </button>
        <div className="p-3 rounded-xl bg-[#F3F4F6] border border-[#E5E7EB] text-xs font-semibold text-[#111827]">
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
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-4 gap-3">
      <h2 className="text-base font-bold text-[#111827]">Loyalty &amp; Rewards</h2>
      <div className="rounded-xl bg-[#111827] text-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#D1D5DB]">{restaurantName} Club</span>
          <Award className="w-5 h-5 text-white" />
        </div>
        <div className="text-3xl font-bold font-mono">{points} points</div>
        <div className="h-2 rounded bg-white/20 overflow-hidden">
          <div className="h-full bg-white" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <button
        type="button"
        onClick={() => onNavigate("coupons")}
        className="w-full min-h-[44px] rounded-lg bg-white border border-[#D1D5DB] text-xs font-semibold text-[#111827]"
      >
        Browse Active Coupons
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
  const fallbackReviewUrl = org ? getGoogleReviewWriteUrl(org.id, org) : undefined;
  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col p-3.5 gap-2.5">
      <h2 className="text-base font-bold text-[#111827] shrink-0">Notifications</h2>
      <div className="flex-1 min-h-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
        {notifications.slice(0, 12).map((n) => {
          const targetUrl =
            n.action_url || (n.type === "review_request" ? fallbackReviewUrl : undefined);
          return (
            <div
              key={n.id}
              onClick={() => {
                if (targetUrl && /^https:\/\//i.test(targetUrl)) {
                  window.open(targetUrl, "_blank", "noopener,noreferrer");
                }
              }}
              className={`w-[82%] shrink-0 snap-start p-4 rounded-xl bg-white border border-[#E5E7EB] flex flex-col justify-between gap-2 ${
                targetUrl ? "cursor-pointer hover:border-[#9CA3AF]" : ""
              }`}
            >
              <div className="space-y-1.5">
                <Bell className="w-4 h-4 text-[#111827]" />
                <div className="text-xs font-semibold text-[#111827]">{n.title}</div>
                <div className="text-[11px] text-[#6B7280]">{n.message}</div>
              </div>
              {targetUrl && (
                <a
                  href={targetUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111827] underline"
                >
                  {n.action_label || "Open Google Review Page"}{" "}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          );
        })}
      </div>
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
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-4 gap-3">
      <h2 className="text-base font-bold text-[#111827]">About {org.name}</h2>
      <div className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-3 text-xs text-[#111827]">
        <div className="flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-[#6B7280] shrink-0" />
          <span>
            {outlet.name}, {outlet.address}, {outlet.city}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-[#6B7280] shrink-0" />
          <span>Open Daily: 8:00 AM - 11:00 PM</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Phone className="w-4 h-4 text-[#6B7280] shrink-0" />
          <span>{outlet.phone || org.phone || "Contact restaurant"}</span>
        </div>
        {org.fssai_license && (
          <div className="pt-2 border-t border-[#E5E7EB] text-[11px] text-[#6B7280]">
            FSSAI: {org.fssai_license} | GSTIN: {outlet.gstin || org.gstin}
          </div>
        )}
      </div>
      <a
        href={googleReviewUrl}
        target="_blank"
        rel="noreferrer"
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#111827] text-white text-xs font-semibold"
      >
        <Star className="w-3.5 h-3.5" />
        Review {org.google_business_name || org.name} on Google{" "}
        <ExternalLink className="w-3 h-3" />
      </a>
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
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-3.5 gap-2.5">
      <h2 className="text-base font-bold text-[#111827] shrink-0">Reviews &amp; Feedback</h2>

      <div className="shrink-0 rounded-xl bg-white border border-[#E5E7EB] p-3.5 space-y-2.5">
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((r) => (
            <button key={r} type="button" onClick={() => setRating(r)}>
              <Star
                className={`w-5 h-5 ${
                  r <= rating ? "fill-[#111827] text-[#111827]" : "text-[#D1D5DB]"
                }`}
              />
            </button>
          ))}
        </div>
        <textarea
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your feedback"
          className="w-full rounded-lg bg-[#FAFAFA] border border-[#D1D5DB] p-2.5 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (!comment.trim()) return;
            onSubmitReview(rating, comment.trim());
            setComment("");
            setSubmitted(true);
            setTimeout(() => setSubmitted(false), 2500);
          }}
          className="w-full min-h-[40px] rounded-lg bg-[#111827] text-white text-xs font-semibold"
        >
          {submitted ? "Thank you for your review" : "Submit Review"}
        </button>
      </div>

      <div className="flex-1 min-h-0 flex gap-2 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="w-[78%] shrink-0 snap-start rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1 text-xs"
          >
            <div className="flex justify-between font-semibold text-[#111827]">
              <span>{rev.customer_name}</span>
              <span className="font-mono">{rev.rating}/5</span>
            </div>
            <p className="text-[#6B7280] line-clamp-3">{rev.comment}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HelpSupportScreen() {
  return (
    <div className="h-full min-h-0 overflow-hidden flex flex-col justify-between p-4 gap-3">
      <h2 className="text-base font-bold text-[#111827]">Help &amp; Support</h2>

      <div className="space-y-2">
        <a
          href="tel:7359399121"
          className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#E5E7EB] text-xs font-semibold text-[#111827]"
        >
          <Phone className="w-4 h-4 text-[#6B7280]" /> Call Support: 7359399121
        </a>
        <a
          href="mailto:findine.cafe@gmail.com"
          className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#E5E7EB] text-xs font-semibold text-[#111827]"
        >
          <Mail className="w-4 h-4 text-[#6B7280]" /> Email: findine.cafe@gmail.com
        </a>
      </div>

      <div className="rounded-xl bg-white border border-[#E5E7EB] p-4 space-y-2 text-xs">
        <div className="font-semibold text-[#111827]">Quick Answers</div>
        <p className="text-[#6B7280]">
          Most dishes are prepared in 10 to 15 minutes. Live status updates appear automatically on your Order Tracking screen.
        </p>
      </div>
    </div>
  );
}

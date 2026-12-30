"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Phone,
  Plus,
  Trash2,
  Send,
  CheckCheck,
  AlertTriangle,
  ChefHat,
  FileBarChart2,
  ExternalLink,
  Star,
  RefreshCw,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";

export default function NotificationsPage() {
  const router = useRouter();
  const {
    notificationRecipients,
    notifications,
    addNotificationRecipient,
    removeNotificationRecipient,
    sendDailyOwnerReport,
    markNotificationsRead,
  } = useDineos();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"owner" | "waiter">("owner");
  const [filter, setFilter] = useState<"all" | "owner" | "waiter">("all");
  const [secondsLeft, setSecondsLeft] = useState(60);

  // Silently refresh Notifications every 1 minute (60s) without jarring full-page reloads
  useEffect(() => {
    const tick = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          router.refresh();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [router]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    addNotificationRecipient({
      name: name.trim() || (role === "owner" ? "Owner" : "Waiter"),
      phone: phone.trim(),
      role,
      is_active: true,
    });
    setName("");
    setPhone("");
  };

  const filteredNotifs = notifications.filter((n) => {
    if (filter === "all") return true;
    return n.target_role === filter;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">
            Notifications & SMS Alerts
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#eaf3ec] border border-[#dce9df] text-[11px] font-bold text-[#246c4f] hover:bg-[#dcecdf] transition"
            title="Auto-refreshes every 1 minute"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh ({secondsLeft}s)
          </button>
          <button
            onClick={sendDailyOwnerReport}
            className="dineos-btn dineos-btn-primary"
          >
            <Send className="w-3.5 h-3.5" /> Send Daily Owner Report SMS
          </button>
          <button
            onClick={markNotificationsRead}
            className="dineos-btn dineos-btn-secondary"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
          </button>
        </div>
      </div>

      {/* Add Recipient Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form onSubmit={handleAdd} className="lg:col-span-2 dineos-panel space-y-3">
          <div className="panel-kicker">ADD PHONE NUMBER & ASSIGN ROLE</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (e.g. Kabir)"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (+91 98...)"
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "owner" | "waiter")}
              className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] font-semibold"
            >
              <option value="owner">Owner</option>
              <option value="waiter">Waiter</option>
            </select>
            <button type="submit" className="dineos-btn dineos-btn-primary justify-center">
              <Plus className="w-3.5 h-3.5" /> Add Number
            </button>
          </div>
        </form>

        {/* Registered Numbers */}
        <div className="dineos-panel space-y-2.5">
          <div className="panel-kicker">
            REGISTERED NUMBERS ({notificationRecipients.length})
          </div>
          <div className="space-y-2 max-h-44 overflow-y-auto">
            {notificationRecipients.map((r) => (
              <div
                key={r.id}
                className="p-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#24342a] truncate">{r.name}</div>
                  <div className="text-[11px] text-[#6f7b72] flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {r.phone}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      r.role === "owner"
                        ? "bg-[#edf6ef] text-[#2c7957]"
                        : "bg-[#edf3fb] text-[#436892]"
                    }`}
                  >
                    {r.role}
                  </span>
                  <button
                    onClick={() => removeNotificationRecipient(r.id)}
                    className="text-[#8a948c] hover:text-red-600"
                    title="Remove number"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Notification Feed */}
      <div className="dineos-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#246c4f]" />
            <h2 className="text-sm font-bold text-[#24342a]">
              Notification &amp; SMS Dispatch Log ({filteredNotifs.length})
            </h2>
          </div>
          <div className="flex gap-1.5">
            {(["all", "owner", "waiter"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${
                  filter === f
                    ? "bg-[#246c4f] text-white"
                    : "bg-[#f8f9f5] border border-[#e9ede7] text-[#59665c]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filteredNotifs.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                if (n.action_url && /^https:\/\//i.test(n.action_url)) {
                  window.open(n.action_url, "_blank", "noopener,noreferrer");
                }
              }}
              className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                n.action_url ? "cursor-pointer hover:border-[#246c4f] transition" : ""
              } ${
                n.is_read
                  ? "bg-[#fbfcf9] border-[#e9ede7]"
                  : "bg-[#f4f8f2] border-[#cde0cf]"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    n.type === "inventory"
                      ? "bg-[#fff4e9] text-[#b77a42]"
                      : n.type === "order_ready"
                      ? "bg-[#edf3fb] text-[#436892]"
                      : n.type === "daily_report"
                      ? "bg-[#edf6ef] text-[#2c7957]"
                      : n.type === "review_request"
                      ? "bg-amber-50 text-amber-600"
                      : "bg-[#f5f6f2] text-[#6f7b72]"
                  }`}
                >
                  {n.type === "inventory" ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : n.type === "order_ready" ? (
                    <ChefHat className="w-4 h-4" />
                  ) : n.type === "daily_report" ? (
                    <FileBarChart2 className="w-4 h-4" />
                  ) : n.type === "review_request" ? (
                    <Star className="w-4 h-4" />
                  ) : (
                    <Bell className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#24342a]">{n.title}</span>
                    {!n.is_read && (
                      <span className="px-1.5 py-0.5 rounded bg-[#246c4f] text-white text-[9px] font-bold uppercase">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#59665c] mt-0.5 leading-relaxed">
                    {n.message}
                  </p>
                  {n.action_url && (
                    <a
                      href={n.action_url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-[#176B50] hover:underline"
                    >
                      {n.action_label || "Open Link →"} <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
              <span className="text-[10px] text-[#8a948c] shrink-0">
                <TimeAgo iso={n.created_at} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

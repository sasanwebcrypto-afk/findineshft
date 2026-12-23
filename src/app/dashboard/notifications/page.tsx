"use client";

import React, { useEffect, useState } from "react";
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
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";

export default function NotificationsPage() {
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
  const [serverSmsProvider, setServerSmsProvider] = useState<"twilio" | "fast2sms" | "none">("none");
  const [fast2smsKey, setFast2smsKey] = useState("");
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioToken, setTwilioToken] = useState("");
  const [twilioFrom, setTwilioFrom] = useState("");
  const [gatewayNotice, setGatewayNotice] = useState("");
  const [testingSms, setTestingSms] = useState(false);

  useEffect(() => {
    fetch("/api/notifications/sms")
      .then((r) => r.json())
      .then((d) => {
        if (d?.provider) setServerSmsProvider(d.provider);
      })
      .catch(() => {});
    try {
      const raw = localStorage.getItem("findine_sms_gateway");
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed.fast2smsKey) setFast2smsKey(parsed.fast2smsKey);
        if (parsed.twilioSid) setTwilioSid(parsed.twilioSid);
        if (parsed.twilioToken) setTwilioToken(parsed.twilioToken);
        if (parsed.twilioFrom) setTwilioFrom(parsed.twilioFrom);
      }
    } catch {
      // ignore
    }
  }, []);

  const saveSmsGateway = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      fast2smsKey: fast2smsKey.trim(),
      twilioSid: twilioSid.trim(),
      twilioToken: twilioToken.trim(),
      twilioFrom: twilioFrom.trim(),
    };
    try {
      localStorage.setItem("findine_sms_gateway", JSON.stringify(payload));
      setGatewayNotice("SMS Gateway saved! KDS Order Ready alerts will now send real SMS.");
      setTimeout(() => setGatewayNotice(""), 4000);
    } catch {
      // ignore
    }
  };

  const sendTestWaiterSms = async () => {
    const waiter = notificationRecipients.find((r) => r.role === "waiter" && r.phone?.trim());
    const targetPhone = waiter?.phone || phone.trim();
    if (!targetPhone) {
      setGatewayNotice("Add a Waiter phone number first to send a test SMS.");
      return;
    }
    setTestingSms(true);
    setGatewayNotice("");
    try {
      const res = await fetch("/api/notifications/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: targetPhone,
          message: "FINDINE TEST: Order #101 (Table 1) is ready to serve!",
          role: "waiter",
          gateway: {
            fast2smsKey: fast2smsKey.trim(),
            twilioSid: twilioSid.trim(),
            twilioToken: twilioToken.trim(),
            twilioFrom: twilioFrom.trim(),
          },
        }),
      });
      const data = await res.json();
      if (data?.mode === "fast2sms" || data?.mode === "twilio") {
        setGatewayNotice(`Real SMS sent via ${data.mode.toUpperCase()} to ${data.to}!`);
      } else if (data?.error) {
        setGatewayNotice(`SMS Gateway error: ${data.error}`);
      } else {
        setGatewayNotice(
          `Logged only (no SMS gateway key active). Enter a Fast2SMS API Key or Twilio credentials above to send real carrier SMS to ${data.to}.`
        );
      }
    } catch {
      setGatewayNotice("Failed to test SMS endpoint.");
    } finally {
      setTestingSms(false);
    }
  };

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
          <p className="text-xs text-[#6f7b72]">
            Add phone numbers by role: Owners receive Daily Reports & &lt;3-serving Inventory alerts; Waiters receive Order Ready alerts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
          <div className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] text-xs text-[#59665c]">
            {role === "owner" ? (
              <span>
                <strong>Owner Role:</strong> Automatically receives{" "}
                <strong>Daily Sales &amp; Stock Report SMS</strong> and{" "}
                <strong>Inventory Error SMS</strong> (with brief of what ingredient hit &lt;3 servings or is unavailable).
              </span>
            ) : (
              <span>
                <strong>Waiter Role:</strong> Automatically receives{" "}
                <strong>Order Ready SMS</strong> whenever the kitchen marks an order or KOT as Ready to Serve.
              </span>
            )}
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

      {/* SMS Gateway Setup */}
      <form onSubmit={saveSmsGateway} className="dineos-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="panel-kicker">LIVE CARRIER SMS GATEWAY</div>
            <p className="text-xs text-[#6f7b72] mt-0.5">
              Connect <strong>Fast2SMS</strong> (India) or <strong>Twilio</strong> so waiters receive real SMS on their phone number when KDS marks an order Ready.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              serverSmsProvider !== "none" || fast2smsKey.trim() || (twilioSid.trim() && twilioToken.trim() && twilioFrom.trim())
                ? "bg-[#edf6ef] text-[#2c7957]"
                : "bg-[#fff4e9] text-[#b77a42]"
            }`}
          >
            {serverSmsProvider !== "none"
              ? `Server Active (${serverSmsProvider.toUpperCase()})`
              : fast2smsKey.trim()
              ? "Fast2SMS Configured"
              : twilioSid.trim() && twilioToken.trim() && twilioFrom.trim()
              ? "Twilio Configured"
              : "Gateway Not Configured"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            type="password"
            value={fast2smsKey}
            onChange={(e) => setFast2smsKey(e.target.value)}
            placeholder="Fast2SMS API Key (India)"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            value={twilioSid}
            onChange={(e) => setTwilioSid(e.target.value)}
            placeholder="Twilio Account SID (optional)"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            type="password"
            value={twilioToken}
            onChange={(e) => setTwilioToken(e.target.value)}
            placeholder="Twilio Auth Token"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            value={twilioFrom}
            onChange={(e) => setTwilioFrom(e.target.value)}
            placeholder="Twilio From (+1...)"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="dineos-btn dineos-btn-primary">
            Save SMS Gateway
          </button>
          <button
            type="button"
            onClick={sendTestWaiterSms}
            disabled={testingSms}
            className="dineos-btn dineos-btn-secondary"
          >
            <Send className="w-3.5 h-3.5" /> {testingSms ? "Sending..." : "Send Test Waiter SMS"}
          </button>
          {gatewayNotice && (
            <span className="text-xs font-semibold text-[#1f694c]">{gatewayNotice}</span>
          )}
        </div>
      </form>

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
              className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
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
                      : "bg-[#f5f6f2] text-[#6f7b72]"
                  }`}
                >
                  {n.type === "inventory" ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : n.type === "order_ready" ? (
                    <ChefHat className="w-4 h-4" />
                  ) : n.type === "daily_report" ? (
                    <FileBarChart2 className="w-4 h-4" />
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

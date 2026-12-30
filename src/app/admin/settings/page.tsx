"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  PermissionDenied,
} from "@/components/admin/AdminPrimitives";
import type { PlatformSettings } from "@/lib/adminTypes";

export default function PlatformSettingsPage() {
  const { can, toast } = useAdmin();
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load settings.");
        return;
      }
      setSettings(data.settings);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (can("settings:read")) void load();
      else setLoading(false);
    }, 0);
    return () => clearTimeout(t);
  }, [can, load]);

  if (!can("settings:read")) {
    return <PermissionDenied permission="settings:read" />;
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.error || "Save failed", "error");
        return;
      }
      setSettings(data.settings);
      toast("Platform settings saved & audit logged", "success");
    } catch {
      toast("Network error", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform Settings"
        description="Centralized branding, ₹1/order billing rules, notifications, security policy, and maintenance mode."
      />

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error || !settings ? (
        <ErrorState message={error || "No data"} onRetry={load} />
      ) : (
        <form onSubmit={save} className="space-y-5 text-xs">
          <div className="rounded-xl bg-white border border-[#E7ECE8] p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 text-sm font-semibold text-[#17211D]">Brand &amp; Support</div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Platform Name</label><input value={settings.platform_name} onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Tagline</label><input value={settings.brand_tagline} onChange={(e) => setSettings({ ...settings, brand_tagline: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Sender Email</label><input value={settings.email_sender} onChange={(e) => setSettings({ ...settings, email_sender: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Support Phone</label><input value={settings.support_phone} onChange={(e) => setSettings({ ...settings, support_phone: e.target.value })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
          </div>

          <div className="rounded-xl bg-white border border-[#E7ECE8] p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3 text-sm font-semibold text-[#17211D]">Billing Configuration (Audit-Logged)</div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Fee per Eligible Order (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={!can("settings:billing_rate")}
                value={settings.fee_per_order_inr}
                onChange={(e) => setSettings({ ...settings, fee_per_order_inr: Number(e.target.value) })}
                className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Billing Cycle (Days)</label>
              <input type="number" min="1" value={settings.billing_cycle_days} onChange={(e) => setSettings({ ...settings, billing_cycle_days: Number(e.target.value) })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Churn Threshold (Days)</label>
              <input type="number" min="1" value={settings.churn_days_threshold} onChange={(e) => setSettings({ ...settings, churn_days_threshold: Number(e.target.value) })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
            </div>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={settings.exclude_cancelled} onChange={(e) => setSettings({ ...settings, exclude_cancelled: e.target.checked })} className="accent-[#176B50]" /> Exclude cancelled orders</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={settings.exclude_refunded} onChange={(e) => setSettings({ ...settings, exclude_refunded: e.target.checked })} className="accent-[#176B50]" /> Exclude refunded orders</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={settings.exclude_test_orders} onChange={(e) => setSettings({ ...settings, exclude_test_orders: e.target.checked })} className="accent-[#176B50]" /> Exclude test orders</label>
          </div>

          <div className="rounded-xl bg-white border border-[#E7ECE8] p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3 text-sm font-semibold text-[#17211D]">Security &amp; Maintenance</div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Session Timeout (Hours)</label>
              <input type="number" min="1" max="168" value={settings.session_timeout_hours} onChange={(e) => setSettings({ ...settings, session_timeout_hours: Number(e.target.value) })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Max Failed Logins</label>
              <input type="number" min="3" max="20" value={settings.max_failed_logins} onChange={(e) => setSettings({ ...settings, max_failed_logins: Number(e.target.value) })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Lockout (Minutes)</label>
              <input type="number" min="1" max="120" value={settings.lockout_minutes} onChange={(e) => setSettings({ ...settings, lockout_minutes: Number(e.target.value) })} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
            </div>
            <label className="inline-flex items-center gap-2 md:col-span-3 font-medium text-[#DC4C4C]">
              <input type="checkbox" checked={settings.maintenance_mode} onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked })} className="accent-[#DC4C4C]" />
              Enable Maintenance Mode
            </label>
          </div>

          {can("settings:manage") && (
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[#176B50] text-white font-semibold hover:bg-[#124B3B] disabled:opacity-50">
                <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Platform Settings"}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}

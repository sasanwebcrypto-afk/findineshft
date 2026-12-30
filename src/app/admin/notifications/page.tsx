"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCheck, Plus } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  formatDateTime,
} from "@/components/admin/AdminPrimitives";
import type { AdminNotificationRecord } from "@/lib/adminTypes";

export default function AdminNotificationsPage() {
  const { can, toast } = useAdmin();
  const [items, setItems] = useState<AdminNotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", message: "", severity: "info" as AdminNotificationRecord["severity"], target_tenant_code: "" });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load notifications.");
        return;
      }
      setItems(data.notifications || []);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const markAllRead = async () => {
    const res = await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      toast(json?.error || "Permission required to mark alerts read", "error");
      return;
    }
    toast("All alerts marked read", "success");
    load();
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast(data?.error || "Failed to send alert", "error");
      return;
    }
    toast("Admin alert created", "success");
    setOpen(false);
    setForm({ title: "", message: "", severity: "info", target_tenant_code: "" });
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Platform alert centre and internal admin broadcasts."
        actions={
          <>
            <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
              <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
            </button>
            {can("notifications:manage") && (
              <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#176B50] text-white text-xs font-semibold">
                <Plus className="w-3.5 h-3.5" /> New Alert
              </button>
            )}
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState title="No admin notifications" description="System alerts and broadcasts will appear here." />
      ) : (
        <div className="rounded-xl bg-white border border-[#E7ECE8] divide-y divide-[#EEF2EF]">
          {items.map((n) => (
            <div key={n.id} className={`px-4 py-3.5 flex items-start justify-between gap-3 ${n.is_read ? "opacity-75" : "bg-[#176B50]/[0.02]"}`}>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <StatusBadge status={n.severity} />
                  <span className="text-xs font-semibold text-[#17211D]">{n.title}</span>
                  {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-[#176B50]" />}
                </div>
                <p className="text-xs text-[#424E47]">{n.message}</p>
              </div>
              <span className="text-[11px] text-[#748078] whitespace-nowrap">{formatDateTime(n.created_at)}</span>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} title="Create Admin Notification" onClose={() => setOpen(false)}>
        <form onSubmit={send} className="space-y-3 text-xs">
          <input required placeholder="Title *" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <textarea required rows={3} placeholder="Message *" value={form.message} onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <select value={form.severity} onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value as AdminNotificationRecord["severity"] }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]">
            <option value="info">Info</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#176B50] text-white font-semibold">Publish</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  formatDateTime,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";
import type { SupportTicket, TicketPriority, TicketStatus } from "@/lib/adminTypes";

export default function SupportTicketsPage() {
  const { can, toast } = useAdmin();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [summary, setSummary] = useState({ total: 0, open: 0, in_progress: 0, waiting_customer: 0, resolved: 0, unresolved_high_priority: 0, avg_resolution_hours: 0, avg_csat: 0 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ subject: "", contact_name: "", contact_email: "", restaurant_name: "", priority: "medium" as TicketPriority, description: "" });

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/tickets?status=${encodeURIComponent(statusFilter)}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load tickets.");
        return;
      }
      setTickets(data.tickets || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const updateTicket = async (patch: Record<string, unknown>, msg: string) => {
    if (!active) return;
    const res = await fetch("/api/admin/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: active.id, ...patch }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast(data?.error || "Update failed", "error");
      return;
    }
    setActive(data.ticket);
    setReplyText("");
    setNoteText("");
    toast(msg, "success");
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createForm),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast(data?.error || "Failed to create ticket", "error");
      return;
    }
    toast("Support ticket created", "success");
    setCreateOpen(false);
    setCreateForm({ subject: "", contact_name: "", contact_email: "", restaurant_name: "", priority: "medium", description: "" });
    load();
  };

  const columns: TableColumn<SupportTicket>[] = [
    { key: "ticket_number", label: "Ticket", render: (t) => <button type="button" onClick={() => setActive(t)} className="font-mono font-semibold text-[#176B50] hover:underline">{t.ticket_number}</button> },
    { key: "subject", label: "Subject / Contact", render: (t) => <div><button type="button" onClick={() => setActive(t)} className="font-semibold text-[#17211D] text-left hover:text-[#176B50]">{t.subject}</button><div className="text-[11px] text-[#748078]">{t.contact_name} · {t.restaurant_name || t.contact_email}</div></div> },
    { key: "priority", label: "Priority", render: (t) => <StatusBadge status={t.priority} /> },
    { key: "status", label: "Status", render: (t) => <StatusBadge status={t.status} /> },
    { key: "assigned_to", label: "Assignee", render: (t) => <span className="text-[11px]">{t.assigned_to || "Unassigned"}</span> },
    { key: "created_at", label: "Created", align: "right", render: (t) => <span className="text-[11px] text-[#748078]">{formatDateTime(t.created_at)}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Support Tickets"
        description="Unified support centre combining live contact inquiries and admin-managed tickets."
        actions={
          <>
            {can("support:manage") && (
              <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#176B50] text-white text-xs font-semibold">
                <Plus className="w-3.5 h-3.5" /> New Ticket
              </button>
            )}
            <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Tickets" value={summary.total} />
        <KpiCard label="Open / In Progress" value={`${summary.open} / ${summary.in_progress}`} tone="warning" />
        <KpiCard label="Unresolved High Priority" value={summary.unresolved_high_priority} tone={summary.unresolved_high_priority > 0 ? "error" : "success"} />
        <KpiCard label="Avg Resolution Time" value={`${summary.avg_resolution_hours}h`} hint={`CSAT: ${summary.avg_csat || "—"}`} />
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={tickets}
          columns={columns}
          searchPlaceholder="Search ticket #, subject, email..."
          searchFilter={(t, q) => t.ticket_number.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q) || t.contact_name.toLowerCase().includes(q)}
          toolbarExtra={
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs">
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_customer">Waiting for Customer</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          }
        />
      )}

      <Modal open={Boolean(active)} title={`${active?.ticket_number || ""} · ${active?.subject || ""}`} onClose={() => setActive(null)} maxWidth="max-w-2xl">
        {active && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F7F9F8] border border-[#E7ECE8]">
              <div className="font-semibold text-[#17211D] mb-1">{active.contact_name} ({active.contact_email})</div>
              <p className="text-[#424E47] leading-relaxed">{active.description}</p>
            </div>

            {can("support:manage") && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-[#748078] mb-1">Status</label>
                  <select value={active.status} onChange={(e) => updateTicket({ status: e.target.value as TicketStatus }, "Status updated")} className="w-full h-8 px-2 rounded-lg bg-white border border-[#E7ECE8]">
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="waiting_customer">Waiting for Customer</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-[#748078] mb-1">Priority</label>
                  <select value={active.priority} onChange={(e) => updateTicket({ priority: e.target.value as TicketPriority }, "Priority updated")} className="w-full h-8 px-2 rounded-lg bg-white border border-[#E7ECE8]">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="font-semibold text-[#17211D]">Conversation ({active.messages.length})</div>
              {active.messages.map((m) => (
                <div key={m.id} className="p-2.5 rounded-lg bg-[#176B50]/5 border border-[#176B50]/15">
                  <div className="text-[10.5px] font-semibold text-[#124B3B]">{m.sender_name} · {formatDateTime(m.created_at)}</div>
                  <div className="mt-0.5">{m.body}</div>
                </div>
              ))}
              {can("support:manage") && (
                <div className="flex gap-2">
                  <input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write customer reply..." className="flex-1 h-8 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
                  <button type="button" onClick={() => replyText.trim() && updateTicket({ reply: replyText }, "Reply sent")} className="px-3 h-8 rounded-lg bg-[#176B50] text-white font-semibold">Reply</button>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E7ECE8]">
              <div className="font-semibold text-[#17211D]">Internal Notes ({active.internal_notes.length})</div>
              {active.internal_notes.map((n) => (
                <div key={n.id} className="p-2.5 rounded-lg bg-[#E9A23B]/10 border border-[#E9A23B]/25">
                  <div className="text-[10.5px] font-semibold text-[#9C6514]">{n.sender_name} · {formatDateTime(n.created_at)}</div>
                  <div className="mt-0.5">{n.body}</div>
                </div>
              ))}
              {can("support:manage") && (
                <div className="flex gap-2">
                  <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal note..." className="flex-1 h-8 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
                  <button type="button" onClick={() => noteText.trim() && updateTicket({ internal_note: noteText }, "Note saved")} className="px-3 h-8 rounded-lg border border-[#E7ECE8] bg-white font-semibold">Add Note</button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={createOpen} title="Create Support Ticket" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <input required placeholder="Subject *" value={createForm.subject} onChange={(e) => setCreateForm((p) => ({ ...p, subject: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Contact Name *" value={createForm.contact_name} onChange={(e) => setCreateForm((p) => ({ ...p, contact_name: e.target.value }))} className="h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
            <input required type="email" placeholder="Contact Email *" value={createForm.contact_email} onChange={(e) => setCreateForm((p) => ({ ...p, contact_email: e.target.value }))} className="h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          </div>
          <input placeholder="Restaurant Name" value={createForm.restaurant_name} onChange={(e) => setCreateForm((p) => ({ ...p, restaurant_name: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <select value={createForm.priority} onChange={(e) => setCreateForm((p) => ({ ...p, priority: e.target.value as TicketPriority }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]">
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
            <option value="critical">Critical Priority</option>
          </select>
          <textarea rows={3} placeholder="Description..." value={createForm.description} onChange={(e) => setCreateForm((p) => ({ ...p, description: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#176B50] text-white font-semibold">Create</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

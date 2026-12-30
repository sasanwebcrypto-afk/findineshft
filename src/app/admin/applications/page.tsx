"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Plus, X } from "lucide-react";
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
import type { RestaurantApplication } from "@/lib/adminTypes";

export default function ApplicationsPage() {
  const { can, toast } = useAdmin();
  const [apps, setApps] = useState<RestaurantApplication[]>([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, under_review: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    restaurant_name: "",
    owner_name: "",
    email: "",
    phone: "",
    city: "",
    state_name: "",
    business_category: "Cafe & Bistro",
    outlets_requested: 1,
  });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/applications", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load applications.");
        return;
      }
      setApps(data.applications || []);
      if (data.summary) setSummary(data.summary);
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

  const updateStatus = async (id: string, status: RestaurantApplication["status"]) => {
    const res = await fetch("/api/admin/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast(data?.error || "Action failed", "error");
      return;
    }
    toast(`Application marked ${status}`, "success");
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast(data?.error || "Failed to create application", "error");
      return;
    }
    toast("Application added", "success");
    setAddOpen(false);
    setForm({ restaurant_name: "", owner_name: "", email: "", phone: "", city: "", state_name: "", business_category: "Cafe & Bistro", outlets_requested: 1 });
    load();
  };

  const columns: TableColumn<RestaurantApplication>[] = [
    {
      key: "restaurant_name",
      label: "Restaurant",
      sortable: true,
      sortValue: (a) => a.restaurant_name,
      render: (a) => (
        <div>
          <div className="font-semibold text-[#17211D]">{a.restaurant_name}</div>
          <div className="text-[11px] text-[#748078]">{a.business_category} · {a.outlets_requested} outlet(s)</div>
        </div>
      ),
    },
    {
      key: "owner_name",
      label: "Applicant",
      render: (a) => (
        <div>
          <div className="font-medium">{a.owner_name}</div>
          <div className="text-[11px] text-[#748078]">{a.email}</div>
        </div>
      ),
    },
    {
      key: "city",
      label: "Location",
      render: (a) => `${a.city || "—"} ${a.state_name ? `/ ${a.state_name}` : ""}`,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      sortValue: (a) => a.status,
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: "created_at",
      label: "Submitted",
      sortable: true,
      sortValue: (a) => Date.parse(a.created_at) || 0,
      render: (a) => <span className="text-[11px] text-[#748078]">{formatDateTime(a.created_at)}</span>,
    },
    {
      key: "actions",
      label: "Review",
      align: "right",
      render: (a) =>
        can("applications:manage") && (a.status === "pending" || a.status === "under_review") ? (
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => updateStatus(a.id, "approved")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16A36A] text-white text-[11px] font-semibold"
            >
              <Check className="w-3 h-3" /> Approve
            </button>
            <button
              type="button"
              onClick={() => updateStatus(a.id, "rejected")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DC4C4C]/10 text-[#B42F2F] text-[11px] font-semibold"
            >
              <X className="w-3 h-3" /> Reject
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-[#748078]">{a.reviewed_by || "—"}</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Restaurant Applications"
        description="Review onboarding requests and approve verified businesses onto Findine."
        actions={
          can("applications:manage") && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#176B50] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Application
            </button>
          )
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Applications" value={summary.total} />
        <KpiCard label="Pending" value={summary.pending} tone="warning" />
        <KpiCard label="Approved" value={summary.approved} tone="success" />
        <KpiCard label="Rejected" value={summary.rejected} tone="error" />
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={apps}
          columns={columns}
          emptyTitle="No restaurant applications"
          emptyDescription="Onboarding applications submitted for manual verification will appear here."
          searchFilter={(a, q) =>
            a.restaurant_name.toLowerCase().includes(q) ||
            a.owner_name.toLowerCase().includes(q) ||
            a.email.toLowerCase().includes(q)
          }
        />
      )}

      <Modal open={addOpen} title="Add Restaurant Application" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          {(["restaurant_name", "owner_name", "email", "phone", "city", "state_name"] as const).map((k) => (
            <div key={k}>
              <label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">
                {k.replace("_", " ")}
              </label>
              <input
                required={k === "restaurant_name" || k === "owner_name" || k === "email"}
                type={k === "email" ? "email" : "text"}
                value={form[k]}
                onChange={(e) => setForm((p) => ({ ...p, [k]: e.target.value }))}
                className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8]">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#176B50] text-white font-semibold">
              Submit Application
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

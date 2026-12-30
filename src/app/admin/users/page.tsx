"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  DataTable,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PageHeader,
  PermissionDenied,
  StatusBadge,
  formatDateTime,
} from "@/components/admin/AdminPrimitives";
import { PasswordInput } from "@/components/PasswordInput";
import { ROLE_LABELS, type AdminRole, type PublicAdminUser } from "@/lib/adminTypes";

export default function AdminUsersPage() {
  const { can, toast } = useAdmin();
  const [users, setUsers] = useState<PublicAdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "read_only_analyst" as AdminRole });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load admin users.");
        return;
      }
      setUsers(data.users || []);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (can("users:manage")) void load();
      else setLoading(false);
    }, 0);
    return () => clearTimeout(t);
  }, [can, load]);

  if (!can("users:manage")) {
    return <PermissionDenied permission="users:manage" />;
  }

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast(data?.error || "Failed to create admin", "error");
      return;
    }
    toast("Admin user created", "success");
    setOpen(false);
    setForm({ name: "", email: "", password: "", role: "read_only_analyst" });
    load();
  };

  const patch = async (id: string, body: Record<string, unknown>, msg: string) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...body }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      toast(data?.error || "Update failed", "error");
      return;
    }
    toast(msg, "success");
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admin Users & Permissions"
        description="Role-based access control (RBAC), session revocation, and privileged account governance."
        actions={
          <>
            <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#176B50] text-white text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" /> Add Admin User
            </button>
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={users}
          columns={[
            { key: "name", label: "Admin User", render: (u) => <div><div className="font-semibold">{u.name}</div><div className="text-[11px] text-[#748078]">{u.email}</div></div> },
            {
              key: "role",
              label: "Role",
              render: (u) => (
                <select
                  value={u.role}
                  onChange={(e) => patch(u.id, { role: e.target.value }, "Role updated & sessions revoked")}
                  className="h-7 px-2 rounded border border-[#E7ECE8] bg-[#F7F9F8] text-xs"
                >
                  {(Object.keys(ROLE_LABELS) as AdminRole[]).map((rk) => (
                    <option key={rk} value={rk}>{ROLE_LABELS[rk]}</option>
                  ))}
                </select>
              ),
            },
            { key: "is_active", label: "Status", render: (u) => <StatusBadge status={u.is_active ? "active" : "suspended"} label={u.is_active ? "Active" : "Disabled"} /> },
            { key: "last_login_at", label: "Last Login", render: (u) => <span className="text-[11px] text-[#748078]">{formatDateTime(u.last_login_at)}</span> },
            {
              key: "actions",
              label: "Controls",
              align: "right",
              render: (u) => (
                <div className="inline-flex gap-1.5">
                  <button type="button" onClick={() => patch(u.id, { revoke_sessions: true }, "Sessions revoked")} className="px-2 py-1 rounded border border-[#E7ECE8] bg-white text-[11px] font-medium">
                    Revoke Sessions
                  </button>
                  <button
                    type="button"
                    onClick={() => patch(u.id, { is_active: !u.is_active }, u.is_active ? "Account disabled" : "Account enabled")}
                    className={`px-2 py-1 rounded text-[11px] font-semibold ${u.is_active ? "bg-[#DC4C4C]/10 text-[#B42F2F]" : "bg-[#16A36A]/10 text-[#127A50]"}`}
                  >
                    {u.is_active ? "Disable" : "Enable"}
                  </button>
                </div>
              ),
            },
          ]}
          searchFilter={(u, q) => u.email.toLowerCase().includes(q) || u.name.toLowerCase().includes(q)}
        />
      )}

      <Modal open={open} title="Create Admin User" onClose={() => setOpen(false)}>
        <form onSubmit={create} className="space-y-3 text-xs">
          <input required placeholder="Full Name *" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <input required type="email" placeholder="Admin Email *" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <PasswordInput required minLength={8} placeholder="Password (min 8 chars) *" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" />
          <select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as AdminRole }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]">
            {(Object.keys(ROLE_LABELS) as AdminRole[]).map((rk) => (
              <option key={rk} value={rk}>{ROLE_LABELS[rk]}</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#176B50] text-white font-semibold">Create Admin</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import {
  UserPlus,
  KeyRound,
  CheckCircle2,
  ShieldCheck,
  Trash2,
  Ban,
  AlertTriangle,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { PasswordInput } from "@/components/PasswordInput";
import type { StaffRole } from "@/types/dineos";

const ROLE_SCOPE_LABEL: Record<string, string> = {
  owner: "Full Access (All Modules + Billing & Settings)",
  manager: "Operations, Menu, Inventory, CRM & Staff (No Billing/Settings)",
  cashier: "POS, Orders, Take Payments, Table QR & Notifications",
  waiter: "Order Counter (POS) Only • Strict RBAC Locked",
  kitchen: "Kitchen Display (KDS) Only • Strict RBAC Locked",
};

function buildPermissionsForRole(role: StaffRole): Record<string, boolean> {
  return {
    pos: role !== "kitchen",
    orders: role !== "waiter" && role !== "kitchen",
    kds: role === "kitchen" || role === "manager" || role === "owner",
    menu: role === "manager" || role === "owner",
    inventory: role === "manager" || role === "owner",
    analytics: role === "manager" || role === "owner",
    billing: role === "owner",
    settings: role === "owner",
  };
}

export default function StaffPage() {
  const {
    org,
    staff,
    addStaff,
    updateStaff,
    removeStaff,
    notificationRecipients,
    addNotificationRecipient,
  } = useDineos();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("waiter");
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [newMemberPass, setNewMemberPass] = useState("");

  const saveCredentials = async (
    memberName: string,
    memberEmail: string,
    memberPassword: string,
    memberRole: StaffRole
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/auth/staff-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: memberName,
          email: memberEmail,
          password: memberPassword,
          role: memberRole,
          restName: org.name,
          org_id: org.id,
          tenant_code: org.tenant_code,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        return { ok: false, error: data?.error || "Failed to update credentials" };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error saving credentials" };
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!name.trim() || !email.trim() || password.length < 4) return;
    const cleanPhone = phone.trim();
    const digits = cleanPhone.replace(/\D/g, "");

    const credRes = await saveCredentials(
      name.trim(),
      email.trim(),
      password,
      role
    );
    if (!credRes.ok) {
      setErrorMsg(credRes.error || "Could not create staff login credentials.");
      return;
    }

    addStaff({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: cleanPhone || undefined,
      role,
      permissions: buildPermissionsForRole(role),
      is_active: true,
    });
    if (digits.length >= 10 && (role === "waiter" || role === "owner")) {
      const targetRole = role === "owner" ? "owner" : "waiter";
      const exists = notificationRecipients.some(
        (r) =>
          r.role === targetRole &&
          r.phone.replace(/\D/g, "").slice(-10) === digits.slice(-10)
      );
      if (!exists) {
        addNotificationRecipient({
          name: name.trim(),
          phone: cleanPhone,
          role: targetRole,
          is_active: true,
        });
      }
    }

    setNotice(
      `Added ${name.trim()} (${email.trim()}) as ${role.toUpperCase()}${
        digits.length >= 10 && (role === "waiter" || role === "owner")
          ? ` — SMS alerts enabled on ${cleanPhone}`
          : ""
      }.`
    );
    setTimeout(() => setNotice(""), 3500);
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
  };

  const handleUpdateExistingPassword = async (
    memberName: string,
    memberEmail: string,
    memberRole: StaffRole
  ) => {
    if (newMemberPass.length < 4) return;
    setErrorMsg("");
    const res = await saveCredentials(
      memberName,
      memberEmail,
      newMemberPass,
      memberRole
    );
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to update password.");
      return;
    }
    setEditingId(null);
    setNewMemberPass("");
    setNotice(`Updated login password for ${memberEmail}.`);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleRoleChange = (
    memberId: string,
    memberName: string,
    memberEmail: string,
    nextRole: StaffRole
  ) => {
    updateStaff(memberId, {
      role: nextRole,
      permissions: buildPermissionsForRole(nextRole),
    });
    setNotice(`Updated ${memberName}'s access scope to ${nextRole.toUpperCase()}.`);
    setTimeout(() => setNotice(""), 3000);
    fetch("/api/auth/staff-credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: memberName,
        email: memberEmail,
        password: newMemberPass.length >= 4 ? newMemberPass : "keep1234",
        role: nextRole,
        restName: org.name,
        org_id: org.id,
        tenant_code: org.tenant_code,
      }),
    }).catch(() => {});
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">ACTIVE STAFF</div>
          <div className="metric-value text-[#1f694c]">
            {staff.filter((s) => s.is_active).length} / {staff.length}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">ROLES CONFIGURED</div>
          <div className="metric-value">{new Set(staff.map((s) => s.role)).size}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">ACCESS CONTROL</div>
          <div className="text-sm font-bold text-[#24342a] mt-3 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#1f694c]" />
            Signed RBAC + Strict Page Isolation
          </div>
        </div>
      </div>

      {/* Clear Role Access Matrix */}
      <div className="dineos-panel bg-[#f8f9f5] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
        {(["owner", "manager", "cashier", "waiter", "kitchen"] as const).map((r) => (
          <div key={r} className="rounded-xl bg-white border border-[#e9ede7] p-2.5">
            <div className="font-bold uppercase text-[#176B50]">{r}</div>
            <div className="text-[#6f7b72] mt-0.5 leading-snug">
              {ROLE_SCOPE_LABEL[r]}
            </div>
          </div>
        ))}
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs font-semibold text-[#176B50] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleInvite}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-6 gap-2.5"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Staff Name *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="staff@email.com *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Mobile No. (SMS alerts)"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <PasswordInput
          required
          minLength={4}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Assign Password *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as StaffRole)}
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        >
          <option value="waiter">Waiter (POS Only)</option>
          <option value="cashier">Cashier (POS + Orders)</option>
          <option value="kitchen">Kitchen Chef (KDS Only)</option>
          <option value="manager">Manager (Operations)</option>
          <option value="owner">Owner (Full Admin)</option>
        </select>
        <button
          type="submit"
          className="dineos-btn dineos-btn-primary justify-center"
        >
          <UserPlus className="w-3.5 h-3.5" /> Add Member
        </button>
      </form>

      <div className="dineos-panel space-y-2.5">
        <div className="panel-kicker">STAFF MEMBERS &amp; PERMISSIONS ({staff.length})</div>
        {staff.length === 0 ? (
          <div className="text-xs text-[#8a948c] py-4 text-center">
            No staff members added yet. Add waiters, chefs, cashiers, or managers above.
          </div>
        ) : (
          staff.map((m) => (
            <div
              key={m.id}
              className={`p-3 rounded-xl border space-y-2 ${
                m.is_active
                  ? "bg-[#f8f9f5] border-[#e9ede7]"
                  : "bg-red-50/40 border-red-200 opacity-85"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#24342a] flex items-center gap-2">
                    <span>{m.name}</span>
                    <span className="text-[10px] font-semibold text-[#6f7b72]">
                      ({ROLE_SCOPE_LABEL[m.role] || m.role})
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6f7b72]">
                    {m.email}
                    {m.phone ? ` • ${m.phone}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={m.role}
                    onChange={(e) =>
                      handleRoleChange(
                        m.id,
                        m.name,
                        m.email,
                        e.target.value as StaffRole
                      )
                    }
                    className="rounded-lg bg-white border border-[#e3e7df] px-2 py-1 text-[11px] font-bold uppercase text-[#24342a]"
                  >
                    <option value="waiter">Waiter</option>
                    <option value="cashier">Cashier</option>
                    <option value="kitchen">Kitchen</option>
                    <option value="manager">Manager</option>
                    <option value="owner">Owner</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(editingId === m.id ? null : m.id);
                      setNewMemberPass("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#e3e7df] text-[11px] font-semibold text-[#176B50] hover:bg-[#edf6ef]"
                  >
                    <KeyRound className="w-3 h-3" /> Set Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateStaff(m.id, { is_active: !m.is_active });
                      setNotice(
                        `${m.name} is now ${!m.is_active ? "ACTIVE" : "SUSPENDED"}.`
                      );
                      setTimeout(() => setNotice(""), 2500);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      m.is_active
                        ? "bg-[#edf6ef] text-[#2c7957]"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    <Ban className="w-2.5 h-2.5" />
                    {m.is_active ? "ACTIVE" : "SUSPENDED"}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeStaff(m.id)}
                    className="p-1 text-[#8a948c] hover:text-red-600"
                    title="Remove staff member"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {editingId === m.id && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e9ede7]">
                  <PasswordInput
                    minLength={4}
                    value={newMemberPass}
                    onChange={(e) => setNewMemberPass(e.target.value)}
                    placeholder="Enter new login password (min 4 chars)"
                    className="flex-1 min-w-[200px] rounded-lg bg-white border border-[#e3e7df] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateExistingPassword(m.name, m.email, m.role)
                    }
                    className="dineos-btn dineos-btn-primary text-[11px]"
                  >
                    Save Password
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

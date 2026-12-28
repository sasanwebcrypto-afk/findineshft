"use client";

import React, { useState } from "react";
import { UserPlus, KeyRound, CheckCircle2 } from "lucide-react";
import { useDineos } from "@/lib/store";
import type { StaffRole } from "@/types/dineos";

export default function StaffPage() {
  const { org, staff, addStaff, notificationRecipients, addNotificationRecipient } = useDineos();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("waiter");
  const [notice, setNotice] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [newMemberPass, setNewMemberPass] = useState("");

  const saveCredentials = async (
    memberName: string,
    memberEmail: string,
    memberPassword: string,
    memberRole: StaffRole
  ) => {
    try {
      await fetch("/api/auth/staff-credentials", {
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
    } catch {
      // ignore
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 4) return;
    const cleanPhone = phone.trim();
    const digits = cleanPhone.replace(/\D/g, "");
    addStaff({
      name: name.trim(),
      email: email.trim(),
      phone: cleanPhone || undefined,
      role,
      permissions: {
        pos: role !== "kitchen",
        orders: true,
        kds: role === "kitchen" || role === "manager" || role === "owner",
        menu: role === "manager" || role === "owner",
        inventory: role === "manager" || role === "owner" || role === "kitchen",
        analytics: role === "manager" || role === "owner",
        billing: role === "owner",
        settings: role === "owner",
      },
      is_active: true,
    });
    if (digits.length >= 10 && (role === "waiter" || role === "owner")) {
      const targetRole = role === "owner" ? "owner" : "waiter";
      const exists = notificationRecipients.some(
        (r) => r.role === targetRole && r.phone.replace(/\D/g, "").slice(-10) === digits.slice(-10)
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
    await saveCredentials(name.trim(), email.trim(), password, role);
    setNotice(
      `Added ${name.trim()} (${email.trim()})${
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
    memberId: string,
    memberName: string,
    memberEmail: string,
    memberRole: StaffRole
  ) => {
    if (newMemberPass.length < 4) return;
    await saveCredentials(memberName, memberEmail, newMemberPass, memberRole);
    setEditingId(null);
    setNewMemberPass("");
    setNotice(`Updated login password for ${memberEmail}.`);
    setTimeout(() => setNotice(""), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">ACTIVE STAFF</div>
          <div className="metric-value text-[#1f694c]">{staff.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">ROLES CONFIGURED</div>
          <div className="metric-value">{new Set(staff.map((s) => s.role)).size}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">ACCESS CONTROL</div>
          <div className="text-base font-bold text-[#24342a] mt-3">Email + Password + IP Auto-Login</div>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs font-semibold text-[#176B50] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {notice}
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
        <input
          type="text"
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
          <option value="waiter">Waiter</option>
          <option value="cashier">Cashier</option>
          <option value="kitchen">Kitchen Chef</option>
          <option value="manager">Manager</option>
          <option value="owner">Owner</option>
        </select>
        <button
          type="submit"
          className="dineos-btn dineos-btn-primary justify-center"
        >
          <UserPlus className="w-3.5 h-3.5" /> Add Member
        </button>
      </form>

      <div className="dineos-panel space-y-2.5">
        <div className="panel-kicker">ACTIVE MEMBERS ({staff.length})</div>
        {staff.map((m) => (
          <div
            key={m.id}
            className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#24342a]">{m.name}</div>
                <div className="text-[11px] text-[#6f7b72]">
                  {m.email}
                  {m.phone ? ` • ${m.phone}` : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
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
                <span className="px-2.5 py-0.5 rounded-full bg-[#fff4e9] text-[#b77a42] text-[10px] font-bold uppercase">
                  {m.role}
                </span>
                <span className="status-pill status-completed">
                  <i /> ACTIVE
                </span>
              </div>
            </div>

            {editingId === m.id && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e9ede7]">
                <input
                  type="text"
                  minLength={4}
                  value={newMemberPass}
                  onChange={(e) => setNewMemberPass(e.target.value)}
                  placeholder="Enter new login password (min 4 chars)"
                  className="flex-1 min-w-[200px] rounded-lg bg-white border border-[#e3e7df] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateExistingPassword(m.id, m.name, m.email, m.role)
                  }
                  className="dineos-btn dineos-btn-primary text-[11px]"
                >
                  Save Password
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

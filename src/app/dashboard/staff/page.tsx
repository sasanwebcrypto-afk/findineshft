"use client";

import React, { useState } from "react";
import { UserPlus } from "lucide-react";
import { useDineos } from "@/lib/store";
import type { StaffRole } from "@/types/dineos";

export default function StaffPage() {
  const { staff, addStaff } = useDineos();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("waiter");

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    addStaff({
      name: name.trim(),
      email: email.trim(),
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
    setName("");
    setEmail("");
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
          <div className="text-base font-bold text-[#24342a] mt-3">RBAC Enforced</div>
        </div>
      </div>

      <form
        onSubmit={handleInvite}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-4 gap-2.5"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Staff Name *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="staff@email.com *"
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
          <UserPlus className="w-3.5 h-3.5" /> Send Invite
        </button>
      </form>

      <div className="dineos-panel space-y-2.5">
        <div className="panel-kicker">ACTIVE MEMBERS ({staff.length})</div>
        {staff.map((m) => (
          <div
            key={m.id}
            className="p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <div className="text-xs font-bold text-[#24342a]">{m.name}</div>
              <div className="text-[11px] text-[#6f7b72]">{m.email}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#fff4e9] text-[#b77a42] text-[10px] font-bold uppercase">
                {m.role}
              </span>
              <span className="status-pill status-completed">
                <i /> ACTIVE
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

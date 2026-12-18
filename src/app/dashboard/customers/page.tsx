"use client";

import React, { useState } from "react";
import { Users, Plus, Award } from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";

export default function CustomersPage() {
  const { customers, addCustomer } = useDineos();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    addCustomer({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      tags: ["New"],
    });
    setName("");
    setPhone("");
    setEmail("");
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#24342a]">Customers & Loyalty Rewards</h1>
        <p className="text-xs text-[#6f7b72]">
          CRM directory with automatic loyalty points (1 pt per ₹20 spent) on completed orders.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-4 gap-2.5"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Customer Name *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone (+91...) *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email (optional)"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <button type="submit" className="dineos-btn dineos-btn-primary justify-center">
          <Plus className="w-3.5 h-3.5" /> Add Customer
        </button>
      </form>

      <div className="dineos-panel dineos-table-wrap">
        <table className="dineos-table">
          <thead>
            <tr>
              <th>GUEST</th>
              <th>CONTACT</th>
              <th>VISITS</th>
              <th>TOTAL SPENT</th>
              <th>LOYALTY POINTS</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="font-bold text-[#24342a] flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-[#8a948c]" />
                  {c.name}
                </td>
                <td className="text-[#6f7b72]">
                  {c.phone} {c.email ? `• ${c.email}` : ""}
                </td>
                <td>{c.visit_count}</td>
                <td className="font-bold text-[#1f694c]">{formatINR(c.total_spent)}</td>
                <td>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fff4e9] text-[#b77a42] font-bold text-[10px]">
                    <Award className="w-3 h-3" /> {c.loyalty_points} pts
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

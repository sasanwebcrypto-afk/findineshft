"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Plus,
  Award,
  RefreshCw,
  Search,
  CheckCircle2,
  Star,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { realtimeManager } from "@/lib/realtimeClient";

interface RemoteQrCustomer {
  name: string;
  phone: string;
  email?: string;
  orgId?: string;
  registeredAt: string;
  hasReviewed?: boolean;
  reviewLinkSent?: boolean;
}

function normPhone(phone?: string): string {
  return String(phone || "")
    .replace(/\D/g, "")
    .slice(-10);
}

export default function CustomersPage() {
  const { org, customers, addCustomer } = useDineos();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [qrCustomers, setQrCustomers] = useState<RemoteQrCustomer[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchQrCustomers = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setRefreshing(true);
      try {
        const qs =
          org.id && org.tenant_code !== "FN-000000"
            ? `&orgId=${encodeURIComponent(org.id)}`
            : "";
        const res = await fetch(`/api/qr/customer-session?all=1${qs}`, {
          cache: "no-store",
        });
        const data = res.ok ? await res.json().catch(() => null) : null;
        if (Array.isArray(data?.customers)) {
          setQrCustomers(data.customers);
        }
      } catch {
        // ignore
      } finally {
        if (showSpinner) setRefreshing(false);
      }
    },
    [org.id, org.tenant_code]
  );

  useEffect(() => {
    const t0 = setTimeout(() => {
      void fetchQrCustomers(false);
    }, 0);
    const code = org.tenant_code && org.tenant_code !== "FN-000000" ? org.tenant_code : "";
    const unsub = code
      ? realtimeManager.subscribe({
          authScope: "restaurant",
          tenantCode: code,
          onEvent: (ev) => {
            if (ev.event_type === "customer_registered" || ev.event_type === "order_completed") {
              void fetchQrCustomers(false);
            }
          },
          onReconcile: () => {
            void fetchQrCustomers(false);
          },
        })
      : () => {};
    return () => {
      clearTimeout(t0);
      unsub();
    };
  }, [fetchQrCustomers, org.tenant_code]);

  const mergedCustomers = useMemo(() => {
    const byKey = new Map<
      string,
      {
        id: string;
        name: string;
        phone: string;
        email?: string;
        visit_count: number;
        total_spent: number;
        loyalty_points: number;
        tags: string[];
        created_at: string;
        hasReviewed?: boolean;
      }
    >();

    for (const c of customers) {
      const key = normPhone(c.phone) || c.id;
      byKey.set(key, {
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email,
        visit_count: c.visit_count,
        total_spent: c.total_spent,
        loyalty_points: c.loyalty_points,
        tags: c.tags || [],
        created_at: c.created_at,
      });
    }

    for (const q of qrCustomers) {
      const key = normPhone(q.phone);
      if (!key) continue;
      const existing = byKey.get(key);
      if (existing) {
        byKey.set(key, {
          ...existing,
          name: existing.name || q.name,
          email: existing.email || q.email,
          hasReviewed: Boolean(existing.hasReviewed || q.hasReviewed),
        });
      } else {
        byKey.set(key, {
          id: `qr-${key}`,
          name: q.name,
          phone: q.phone,
          email: q.email,
          visit_count: 1,
          total_spent: 0,
          loyalty_points: 50,
          tags: ["QR Guest"],
          created_at: q.registeredAt,
          hasReviewed: Boolean(q.hasReviewed),
        });
      }
    }

    return Array.from(byKey.values()).sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
  }, [customers, qrCustomers]);

  const filteredCustomers = mergedCustomers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q)
    );
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim() || undefined;

    addCustomer({
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      tags: ["New"],
    });

    try {
      await fetch("/api/qr/customer-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail,
          orgId: org.id,
          tenantCode: org.tenant_code,
        }),
      });
    } catch {
      // ignore
    }

    setSearch("");
    setName("");
    setPhone("");
    setEmail("");
    setNotice(`Added "${cleanName}" and refreshed Customer CRM!`);
    setTimeout(() => setNotice(""), 3000);
    await fetchQrCustomers();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">
            Customers &amp; Loyalty Rewards ({mergedCustomers.length})
          </h1>
          <p className="text-xs text-[#6f7b72]">
            Real-time synchronized CRM combining POS guests, manually added customers, and all QR registered guests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchQrCustomers(true)}
          className="dineos-btn dineos-btn-secondary"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh List
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs font-semibold text-[#176B50] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="dineos-panel grid grid-cols-1 sm:grid-cols-4 gap-2.5"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Customer Name *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone *"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
        />
        <button type="submit" className="dineos-btn dineos-btn-primary justify-center">
          <Plus className="w-3.5 h-3.5" /> Add Customer
        </button>
      </form>

      <div className="dineos-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#8a948c] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customers"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] text-xs text-[#202a24]"
            />
          </div>
          <span className="text-xs font-semibold text-[#6f7b72]">
            Showing {filteredCustomers.length} customers
          </span>
        </div>

        <div className="dineos-table-wrap">
          <table className="dineos-table">
            <thead>
              <tr>
                <th>GUEST</th>
                <th>CONTACT</th>
                <th>CHANNEL / TAGS</th>
                <th>VISITS</th>
                <th>TOTAL SPENT</th>
                <th>LOYALTY POINTS</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-6 text-xs text-[#8a948c]">
                    No registered customers found yet.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => (
                  <tr key={c.id}>
                    <td className="font-bold text-[#24342a]">
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-[#8a948c]" />
                        <span>{c.name}</span>
                      </div>
                    </td>
                    <td className="text-[#6f7b72]">
                      {c.phone} {c.email ? `• ${c.email}` : ""}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {(c.tags || []).map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded-full bg-[#edf6ef] text-[#1f694c] text-[10px] font-bold"
                          >
                            {t}
                          </span>
                        ))}
                        {c.hasReviewed && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                            <Star className="w-2.5 h-2.5 fill-amber-500" /> Reviewed
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{c.visit_count}</td>
                    <td className="font-bold text-[#1f694c]">
                      {formatINR(c.total_spent)}
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fff4e9] text-[#b77a42] font-bold text-[10px]">
                        <Award className="w-3 h-3" /> {c.loyalty_points} pts
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

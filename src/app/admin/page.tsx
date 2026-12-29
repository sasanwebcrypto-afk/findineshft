"use client";

import React, { useEffect, useState } from "react";
import { PasswordInput } from "@/components/PasswordInput";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  MessageSquare,
  Trash2,
  Users,
  Inbox,
  ArrowLeft,
  IndianRupee,
  Ban,
  Unlock,
  LogOut,
  Lock,
  ExternalLink,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";
import type { QueryStatus, SupportQuery } from "@/app/api/queries/route";
import type { AdminTenantRecord } from "@/lib/tenantAdminStore";

const ADMIN_SESSION_KEY = "findine_admin_authenticated";

interface EnrichedAdminTenant extends AdminTenantRecord {
  branches_count?: number;
  menu_items_count?: number;
  tables_count?: number;
  customers_count?: number;
  live_orders_count?: number;
  upi_vpa?: string;
  upi_enabled?: boolean;
}

export default function AdminPanelPage() {
  const router = useRouter();
  const { org, outlets, orders, outstandingPlatformFee, switchWorkspace } = useDineos();

  const [authed, setAuthed] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [queries, setQueries] = useState<SupportQuery[]>([]);
  const [tenants, setTenants] = useState<EnrichedAdminTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"queries" | "users" | "income">("queries");
  const [statusFilter, setStatusFilter] = useState<"all" | QueryStatus>("all");
  const [search, setSearch] = useState("");
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      localStorage.removeItem(ADMIN_SESSION_KEY);
      localStorage.removeItem("findine_admin_impersonate");
    } catch {
      // ignore
    }
    fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [qRes, tRes] = await Promise.all([
        fetch("/api/queries", { cache: "no-store" }),
        fetch("/api/admin/tenants", { cache: "no-store" }),
      ]);
      const qData = qRes.ok ? await qRes.json().catch(() => null) : null;
      const tData = tRes.ok ? await tRes.json().catch(() => null) : null;
      if (Array.isArray(qData?.queries)) setQueries(qData.queries);
      if (Array.isArray(tData?.tenants)) setTenants(tData.tenants);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authed) return;
    let cancelled = false;
    Promise.all([
      fetch("/api/queries", { cache: "no-store" }).then((r) => (r.ok ? r.json().catch(() => null) : null)),
      fetch("/api/admin/tenants", { cache: "no-store" }).then((r) => (r.ok ? r.json().catch(() => null) : null)),
    ])
      .then(([qData, tData]) => {
        if (cancelled) return;
        if (Array.isArray(qData?.queries)) setQueries(qData.queries);
        if (Array.isArray(tData?.tenants)) setTenants(tData.tenants);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authed]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail.trim(), password: authPass }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAuthError(data?.error || "Invalid admin credentials.");
      } else {
        setLoading(true);
        setAuthed(true);
        setAuthPass("");
        try {
          localStorage.setItem(ADMIN_SESSION_KEY, "1");
        } catch {
          // ignore
        }
      }
    } catch {
      setAuthError("Network error during admin sign-in.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogout = () => {
    setAuthed(false);
    try {
      localStorage.removeItem(ADMIN_SESSION_KEY);
      localStorage.removeItem("findine_admin_impersonate");
    } catch {
      // ignore
    }
    fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
  };

  const updateQuery = async (id: string, patch: { status?: QueryStatus; admin_reply?: string }) => {
    try {
      const res = await fetch("/api/queries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (data?.ok && data?.query) {
        setQueries((prev) => prev.map((q) => (q.id === id ? data.query : q)));
      }
    } catch {
      // ignore
    }
  };

  const deleteQuery = async (id: string) => {
    try {
      await fetch(`/api/queries?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setQueries((prev) => prev.filter((q) => q.id !== id));
    } catch {
      // ignore
    }
  };

  const toggleBlockTenant = async (tenant: AdminTenantRecord) => {
    try {
      const res = await fetch("/api/admin/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: tenant.id, blocked: !tenant.blocked }),
      });
      const data = await res.json();
      if (data?.ok && data?.tenant) {
        setTenants((prev) => prev.map((t) => (t.id === tenant.id ? data.tenant : t)));
      }
    } catch {
      // ignore
    }
  };

  const markTenantSettled = async (tenant: AdminTenantRecord) => {
    try {
      const res = await fetch("/api/admin/tenants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: tenant.id, markSettled: true }),
      });
      const data = await res.json();
      if (data?.ok && data?.tenant) {
        setTenants((prev) => prev.map((t) => (t.id === tenant.id ? data.tenant : t)));
      }
    } catch {
      // ignore
    }
  };

  // ADMIN LOGIN GATE
  if (!authed) {
    return (
      <div className="min-h-screen bg-[#f5f6f2] text-[#202a24] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white border border-[#e3e7df] p-8 space-y-5 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#176B50] text-white flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#24342a]">Findine Admin Login</h1>
              <p className="text-xs text-[#6f7b72]">
                Sign in with administrator credentials
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-3">
            <div>
              <label htmlFor="admin-email" className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Admin Email
              </label>
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Email"
                className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Password
              </label>
              <PasswordInput
                id="admin-password"
                name="password"
                autoComplete="current-password"
                required
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl bg-[#f8f9f5] border border-[#e3e7df] px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-[#176B50] text-white text-sm font-bold hover:bg-[#115E43] transition disabled:opacity-50"
            >
              {authLoading ? "Verifying..." : "Sign In to Admin Panel"}
            </button>
          </form>

          <div className="text-center pt-2 border-t border-[#e9ede7]">
            <Link href="/" className="text-xs font-semibold text-[#176B50] hover:underline">
              ← Back to Findine Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredQueries = queries.filter((q) => {
    if (statusFilter !== "all" && q.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      q.name.toLowerCase().includes(s) ||
      q.email.toLowerCase().includes(s) ||
      (q.restaurant || "").toLowerCase().includes(s) ||
      q.subject.toLowerCase().includes(s) ||
      q.message.toLowerCase().includes(s)
    );
  });

  const filteredTenants = tenants.filter((t) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      t.restaurant_name.toLowerCase().includes(s) ||
      t.owner_name.toLowerCase().includes(s) ||
      t.email.toLowerCase().includes(s) ||
      t.tenant_code.toLowerCase().includes(s)
    );
  });

  const totalCollectedIncome = tenants.reduce((s, t) => s + t.settled_income, 0);
  const totalPendingPayments = tenants.reduce((s, t) => s + t.pending_payment, 0);
  const blockedCount = tenants.filter((t) => t.blocked).length;
  const openQueriesCount = queries.filter((q) => q.status === "open").length;

  return (
    <div className="min-h-screen bg-[#f5f6f2] text-[#202a24]">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#e9ede6] px-6 py-4 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#176B50] text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-[#24342a]">
                Findine Admin Panel
              </h1>
              <p className="text-[11px] text-[#6f7b72]">
                Signed in as sasanwebcrypto@gmail.com • Queries, Users, Income &amp; Pending Payments
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadAllData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#e3e7df] text-xs font-semibold text-[#24342a] hover:bg-[#f7faf7]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#176B50] text-white text-xs font-semibold hover:bg-[#115E43]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Restaurant Dashboard
            </Link>
            <button
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#e3e7df] text-xs font-semibold text-[#6f7b72] hover:text-red-600"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
              Collected Income
            </div>
            <div className="text-2xl font-bold text-[#176B50] mt-1">
              ₹{totalCollectedIncome.toFixed(2)}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-red-600">
              Pending Payments
            </div>
            <div className="text-2xl font-bold text-red-600 mt-1">
              ₹{totalPendingPayments.toFixed(2)}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#6f7b72]">
              Total Restaurants
            </div>
            <div className="text-2xl font-bold text-[#24342a] mt-1">{tenants.length}</div>
          </div>
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
              Blocked Users
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{blockedCount}</div>
          </div>
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#6f7b72]">
              Open Queries
            </div>
            <div className="text-2xl font-bold text-[#24342a] mt-1">{openQueriesCount}</div>
          </div>
        </div>

        {/* Section Tabs & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setTab("queries")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition ${
                tab === "queries"
                  ? "bg-[#176B50] border-[#176B50] text-white"
                  : "bg-white border-[#e3e7df] text-[#4a594e]"
              }`}
            >
              <Inbox className="w-3.5 h-3.5" /> All Queries ({queries.length})
            </button>
            <button
              onClick={() => setTab("users")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition ${
                tab === "users"
                  ? "bg-[#176B50] border-[#176B50] text-white"
                  : "bg-white border-[#e3e7df] text-[#4a594e]"
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Users &amp; Block Control ({tenants.length})
            </button>
            <button
              onClick={() => setTab("income")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition ${
                tab === "income"
                  ? "bg-[#176B50] border-[#176B50] text-white"
                  : "bg-white border-[#e3e7df] text-[#4a594e]"
              }`}
            >
              <IndianRupee className="w-3.5 h-3.5" /> Income &amp; Pending Payments
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8a948c] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search queries, restaurants, emails..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-[#e3e7df] text-xs w-64"
              />
            </div>

            {tab === "queries" &&
              (["all", "open", "in_progress", "resolved"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border capitalize ${
                    statusFilter === st
                      ? "bg-[#24342a] border-[#24342a] text-white"
                      : "bg-white border-[#e3e7df] text-[#4a594e]"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
          </div>
        </div>

        {/* TAB 1: ALL QUERIES */}
        {tab === "queries" && (
          <div className="space-y-3">
            {filteredQueries.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#e9ede6] p-10 text-center text-xs text-[#6f7b72]">
                No queries match your filter.
              </div>
            ) : (
              filteredQueries.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl bg-white border border-[#e9ede6] p-5 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#24342a]">{q.subject}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            q.status === "resolved"
                              ? "bg-[#edf6ef] text-[#176B50]"
                              : q.status === "in_progress"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {q.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-xs text-[#6f7b72] mt-1 flex flex-wrap items-center gap-2">
                        <strong className="text-[#24342a]">{q.name}</strong>
                        {q.restaurant && <span>• {q.restaurant}</span>}
                        <span>• {q.email}</span>
                        {q.phone && <span>• {q.phone}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#8a948c] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> <TimeAgo iso={q.created_at} />
                      </span>
                      <button
                        onClick={() => deleteQuery(q.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                        title="Delete query"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#4a594e] bg-[#f8f9f5] border border-[#e9ede7] rounded-xl p-3.5 leading-relaxed">
                    {q.message}
                  </p>

                  {q.admin_reply && (
                    <div className="p-3 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs text-[#176B50]">
                      <strong>Admin Note / Reply:</strong> {q.admin_reply}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex-1 min-w-[220px] flex gap-2">
                      <input
                        value={replyDraft[q.id] ?? ""}
                        onChange={(e) =>
                          setReplyDraft((p) => ({ ...p, [q.id]: e.target.value }))
                        }
                        placeholder="Add admin reply or resolution note..."
                        className="flex-1 rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-1.5 text-xs"
                      />
                      <button
                        onClick={() => {
                          const txt = replyDraft[q.id]?.trim();
                          if (!txt) return;
                          updateQuery(q.id, { admin_reply: txt, status: "resolved" });
                          setReplyDraft((p) => ({ ...p, [q.id]: "" }));
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#176B50] text-white text-xs font-semibold"
                      >
                        <MessageSquare className="w-3 h-3" /> Save &amp; Resolve
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {q.status !== "in_progress" && (
                        <button
                          onClick={() => updateQuery(q.id, { status: "in_progress" })}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-semibold"
                        >
                          Mark In Progress
                        </button>
                      )}
                      {q.status !== "resolved" && (
                        <button
                          onClick={() => updateQuery(q.id, { status: "resolved" })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#edf6ef] text-[#176B50] text-[11px] font-semibold"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Resolve
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: USERS & BLOCK CONTROL */}
        {tab === "users" && (
          <div className="space-y-3">
            {filteredTenants.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl bg-white border border-[#e9ede6] p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#24342a]">{t.restaurant_name}</span>
                    <span className="px-2 py-0.5 rounded bg-[#f5f6f2] font-mono text-[10px] font-bold text-[#4a594e]">
                      {t.tenant_code}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        t.blocked
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-[#edf6ef] text-[#176B50]"
                      }`}
                    >
                      {t.blocked ? "Blocked" : "Active"}
                    </span>
                  </div>
                  <div className="text-xs text-[#6f7b72] flex flex-wrap items-center gap-2">
                    <span>Owner: <strong className="text-[#24342a]">{t.owner_name}</strong></span>
                    <span>• {t.email}</span>
                    {t.phone && <span>• {t.phone}</span>}
                    {t.city && <span>• {t.city}</span>}
                  </div>
                  <div className="text-[11px] text-[#4a594e] flex flex-wrap items-center gap-2 pt-1">
                    <span className="px-2 py-0.5 rounded bg-[#f5f6f2]">
                      Branches: <strong>{t.branches_count ?? 1}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#f5f6f2]">
                      Menu: <strong>{t.menu_items_count ?? 0}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#f5f6f2]">
                      Tables: <strong>{t.tables_count ?? 0}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#f5f6f2]">
                      Orders: <strong>{t.live_orders_count ?? t.total_orders}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#f5f6f2]">
                      Customers: <strong>{t.customers_count ?? 0}</strong>
                    </span>
                    {t.upi_enabled && (
                      <span className="px-2 py-0.5 rounded bg-[#eaf3ec] text-[#176B50] font-semibold">
                        YouPI-PG: {t.upi_vpa}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      await switchWorkspace({
                        org_id: t.id,
                        tenant_code: t.tenant_code,
                        name: t.restaurant_name,
                        email: t.email,
                        phone: t.phone,
                        city: t.city,
                      });
                      router.push(
                        `/dashboard?code=${encodeURIComponent(
                          t.tenant_code
                        )}&impersonate=${encodeURIComponent(t.tenant_code)}`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#002D23] text-white text-xs font-bold hover:bg-[#001F19] transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Dashboard
                  </button>
                  <button
                    onClick={() => toggleBlockTenant(t)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                      t.blocked
                        ? "bg-[#176B50] text-white hover:bg-[#115E43]"
                        : "bg-red-50 border border-red-200 text-red-600 hover:bg-red-100"
                    }`}
                  >
                    {t.blocked ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" /> Unblock User
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5" /> Block User
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: INCOME & PENDING PAYMENTS */}
        {tab === "income" && (
          <div className="rounded-2xl bg-white border border-[#e9ede6] overflow-x-auto shadow-xs">
            <table className="w-full text-left text-xs min-w-[720px]">
              <thead className="bg-[#002D23] text-white">
                <tr>
                  <th className="px-4 py-3.5">Restaurant</th>
                  <th className="px-4 py-3.5">Owner Email</th>
                  <th className="px-4 py-3.5">Total Orders</th>
                  <th className="px-4 py-3.5">Income Paid (₹1/order)</th>
                  <th className="px-4 py-3.5">Pending Payment</th>
                  <th className="px-4 py-3.5">Status / Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredTenants.map((t) => (
                  <tr key={t.id} className="border-t border-[#EDF1F4]">
                    <td className="px-4 py-3.5 font-bold text-[#24342a]">
                      {t.restaurant_name}
                      <div className="text-[10px] font-normal text-[#6f7b72]">
                        {t.city || "India"} • {t.tenant_code}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#4a594e]">{t.email}</td>
                    <td className="px-4 py-3.5 font-semibold">{t.total_orders}</td>
                    <td className="px-4 py-3.5 font-bold text-[#176B50]">
                      ₹{t.settled_income.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-red-600">
                      ₹{t.pending_payment.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5">
                      {t.pending_payment > 0 ? (
                        <button
                          onClick={() => markTenantSettled(t)}
                          className="px-3 py-1.5 rounded-lg bg-[#176B50] text-white text-[11px] font-semibold hover:bg-[#115E43]"
                        >
                          Mark Settled
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-[#edf6ef] text-[#176B50] text-[10px] font-bold">
                          All Paid ✓
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="px-4 py-3 bg-[#f8f9f5] border-t border-[#e9ede6] flex flex-wrap items-center justify-between text-xs text-[#6f7b72]">
              <span>
                Active Local Workspace: <strong>{org.name}</strong> ({outlets.length} outlet, {orders.length} orders, Wallet due ₹{outstandingPlatformFee.toFixed(2)})
              </span>
              <span>
                Total Platform Income: <strong className="text-[#176B50]">₹{totalCollectedIncome.toFixed(2)}</strong> • Total Pending: <strong className="text-red-600">₹{totalPendingPayments.toFixed(2)}</strong>
              </span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

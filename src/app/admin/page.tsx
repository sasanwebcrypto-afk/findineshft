"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  MessageSquare,
  Trash2,
  Store,
  Inbox,
  ArrowLeft,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";
import type { QueryStatus, SupportQuery } from "@/app/api/queries/route";

export default function AdminPanelPage() {
  const { org, outlets, orders, outstandingPlatformFee } = useDineos();
  const [queries, setQueries] = useState<SupportQuery[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"queries" | "workspaces">("queries");
  const [statusFilter, setStatusFilter] = useState<"all" | QueryStatus>("all");
  const [search, setSearch] = useState("");
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});

  const loadQueries = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/queries", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data?.queries)) {
        setQueries(data.queries);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueries();
  }, []);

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

  const filtered = queries.filter((q) => {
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

  const openCount = queries.filter((q) => q.status === "open").length;
  const inProgressCount = queries.filter((q) => q.status === "in_progress").length;
  const resolvedCount = queries.filter((q) => q.status === "resolved").length;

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
                Customer queries, support inbox &amp; connected restaurant workspaces
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadQueries}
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
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#6f7b72]">
              Total Queries
            </div>
            <div className="text-2xl font-bold text-[#24342a] mt-1">{queries.length}</div>
          </div>
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
              Open Queries
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{openCount}</div>
          </div>
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
              In Progress
            </div>
            <div className="text-2xl font-bold text-blue-600 mt-1">{inProgressCount}</div>
          </div>
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#176B50]">
              Resolved
            </div>
            <div className="text-2xl font-bold text-[#176B50] mt-1">{resolvedCount}</div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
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
              onClick={() => setTab("workspaces")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition ${
                tab === "workspaces"
                  ? "bg-[#176B50] border-[#176B50] text-white"
                  : "bg-white border-[#e3e7df] text-[#4a594e]"
              }`}
            >
              <Store className="w-3.5 h-3.5" /> Workspaces
            </button>
          </div>

          {tab === "queries" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8a948c] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search queries, restaurant, email..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-[#e3e7df] text-xs w-64"
                />
              </div>

              {(["all", "open", "in_progress", "resolved"] as const).map((st) => (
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
          )}
        </div>

        {tab === "queries" ? (
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#e9ede6] p-10 text-center text-xs text-[#6f7b72]">
                No queries match your filter. New messages sent from{" "}
                <Link href="/contact" className="text-[#176B50] font-semibold underline">
                  /contact
                </Link>{" "}
                appear here automatically.
              </div>
            ) : (
              filtered.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl bg-white border border-[#e9ede6] p-5 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#24342a]">
                          {q.subject}
                        </span>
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
                        <span className="px-2 py-0.5 rounded bg-[#f5f6f2] text-[10px] font-semibold text-[#6f7b72]">
                          {q.source}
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
        ) : (
          <div className="rounded-2xl bg-white border border-[#e9ede6] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#24342a]">{org.name}</h2>
                <p className="text-xs text-[#6f7b72]">
                  Workspace Code: <span className="font-mono font-bold text-[#176B50]">{org.tenant_code}</span> • {outlets.length} Outlet(s)
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="px-3 py-1.5 rounded-lg bg-[#f5f6f2] font-semibold">
                  Orders: {orders.length}
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-[#edf6ef] text-[#176B50] font-bold">
                  Wallet Due: ₹{outstandingPlatformFee.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

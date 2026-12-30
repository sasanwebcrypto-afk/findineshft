"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  ChartCard,
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  formatMoney,
} from "@/components/admin/AdminPrimitives";
import { SimpleBarChart, SimpleLineChart } from "@/components/admin/AdminCharts";
import type { MarketingCampaign } from "@/lib/adminTypes";

interface MarketingResponse {
  ok: boolean;
  campaigns: MarketingCampaign[];
  summary: {
    total_restaurants: number;
    activated_restaurants: number;
    activation_rate: number;
    total_spend_inr: number;
    total_visitors: number;
    total_demos: number;
    avg_cac_inr: number;
  };
  by_channel: { channel: string; count: number }[];
  by_city: { city: string; count: number }[];
  growth_trend: { month: string; registrations: number }[];
}

export default function MarketingGrowthPage() {
  const { can, toast } = useAdmin();
  const [data, setData] = useState<MarketingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    channel: "instagram",
    city: "Surat",
    referral_code: "",
    spend_inr: "0",
    visitors: "0",
    demos: "0",
    signups: "0",
    activated: "0",
  });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/marketing", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to load marketing data.");
        return;
      }
      setData(json);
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/marketing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        spend_inr: Number(form.spend_inr),
        visitors: Number(form.visitors),
        demos: Number(form.demos),
        signups: Number(form.signups),
        activated: Number(form.activated),
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      toast(json?.error || "Failed to save campaign", "error");
      return;
    }
    toast("Campaign saved", "success");
    setAddOpen(false);
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Marketing & Growth"
        description="Acquisition channels, city growth, referral codes, CAC, and activation funnel."
        actions={
          can("marketing:manage") && (
            <button type="button" onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#176B50] text-white text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" /> New Campaign
            </button>
          )
        }
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error || !data ? (
        <ErrorState message={error || "No data"} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard label="Registered Restaurants" value={data.summary.total_restaurants} hint={`Activated: ${data.summary.activated_restaurants} (${data.summary.activation_rate}%)`} />
            <KpiCard label="Tracked Visitors / Demos" value={`${data.summary.total_visitors} / ${data.summary.total_demos}`} />
            <KpiCard label="Total Campaign Spend" value={formatMoney(data.summary.total_spend_inr)} />
            <KpiCard label="Average CAC" value={formatMoney(data.summary.avg_cac_inr)} tone="brand" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title="Monthly Registration Trend" subtitle="New restaurant signups by month">
              <SimpleLineChart data={data.growth_trend as unknown as Record<string, unknown>[]} xKey="month" yKey="registrations" label="Signups" />
            </ChartCard>
            <ChartCard title="Acquisition by City" subtitle="Top cities by restaurant count">
              <SimpleBarChart data={data.by_city as unknown as Record<string, unknown>[]} xKey="city" yKey="count" label="Restaurants" horizontal />
            </ChartCard>
          </div>

          <DataTable
            rows={data.campaigns}
            emptyTitle="No marketing campaigns logged yet"
            emptyDescription="Create a campaign to track spend, demos, referrals, and CAC."
            columns={[
              { key: "name", label: "Campaign", render: (c) => <div><div className="font-semibold">{c.name}</div><div className="text-[10.5px] text-[#748078]">{c.city} · {c.channel}</div></div> },
              { key: "referral_code", label: "Referral", render: (c) => <span className="font-mono text-[11px]">{c.referral_code || "—"}</span> },
              { key: "spend_inr", label: "Spend", align: "right", render: (c) => formatMoney(c.spend_inr) },
              { key: "funnel", label: "Visitors → Demos → Signups", align: "right", render: (c) => `${c.visitors} → ${c.demos} → ${c.signups}` },
              { key: "activated", label: "Activated", align: "right", render: (c) => c.activated },
              { key: "status", label: "Status", render: (c) => <StatusBadge status={c.status} /> },
            ]}
            searchFilter={(c, q) => c.name.toLowerCase().includes(q) || c.channel.toLowerCase().includes(q)}
          />
        </>
      )}

      <Modal open={addOpen} title="Create Marketing Campaign" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Campaign Name *</label><input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Channel</label><input required value={form.channel} onChange={(e) => setForm((p) => ({ ...p, channel: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">City</label><input value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Referral Code</label><input value={form.referral_code} onChange={(e) => setForm((p) => ({ ...p, referral_code: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Spend (₹)</label><input type="number" min="0" value={form.spend_inr} onChange={(e) => setForm((p) => ({ ...p, spend_inr: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Visitors</label><input type="number" min="0" value={form.visitors} onChange={(e) => setForm((p) => ({ ...p, visitors: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
            <div><label className="block text-[10.5px] font-semibold uppercase text-[#748078] mb-1">Signups</label><input type="number" min="0" value={form.signups} onChange={(e) => setForm((p) => ({ ...p, signups: e.target.value }))} className="w-full h-9 px-3 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8]" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-[#E7ECE8]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#176B50] text-white font-semibold">Save Campaign</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

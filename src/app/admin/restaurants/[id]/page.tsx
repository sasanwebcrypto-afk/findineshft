"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Ban, CheckCircle2, ShieldCheck, Unlock } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
} from "@/components/admin/AdminPrimitives";

interface DetailResponse {
  ok: boolean;
  restaurant: {
    id: string;
    tenant_code: string;
    restaurant_name: string;
    owner_name: string;
    email: string;
    phone?: string;
    city?: string;
    state_name?: string;
    account_status: string;
    is_verified: boolean;
    blocked: boolean;
    business_category: string;
    acquisition_channel: string;
    gstin: string;
    created_at: string;
    last_active_at: string;
    outlets_count: number;
    tables_count: number;
    menu_items_count: number;
    live_orders_count: number;
    billable_orders_count: number;
    restaurant_sales: number;
    platform_revenue: number;
    outstanding_fees: number;
    collected_fees: number;
    upi_enabled: boolean;
    upi_vpa: string;
    features_used: string[];
  };
  profile: {
    outlets: { id: string; name: string; city: string; orders_count: number; tables_count: number; restaurant_sales: number; is_active: boolean }[];
    staff: { id: string; name: string; email: string; role: string; is_active: boolean }[];
    customers_count: number;
    reviews_count: number;
    orders: { id: string; order_number: string; source: string; status: string; total_amount: number; is_billable: boolean; created_at: string }[];
    orders_summary: { total: number; pos: number; qr: number; completed: number; cancelled: number; billable: number };
    ledger: { id: string; order_number: string; billable_amount: number; payment_status: string; reconciliation_status: string; billing_date: string }[];
    payments: { id: string; order_ref: string; amount: number; status: string; utr?: string; created_at: string }[];
    kds: { total_tickets: number; active_tickets: number; ready_tickets: number };
    inventory: { ingredients_count: number; low_stock_count: number; recipes_count: number };
    sms_logs: { id: string; recipient_role: string; phone_masked: string; provider: string; status: string; created_at: string }[];
    tickets: { id: string; ticket_number: string; subject: string; status: string; priority: string; created_at: string }[];
    audit_logs: { id: string; action: string; admin_email: string; result: string; created_at: string }[];
    login_history: { id: string; admin_email: string; result: string; ip_address?: string; created_at: string }[];
  };
}

const TABS = [
  "overview",
  "outlets",
  "orders",
  "billing",
  "payments",
  "operations",
  "support",
  "audit",
] as const;

export default function RestaurantDetailPage() {
  const params = useParams<{ id: string }>();
  const { can, toast } = useAdmin();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/tenants/${encodeURIComponent(params.id)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to load restaurant profile.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error loading profile.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const act = async (payload: Record<string, unknown>, msg: string) => {
    if (!data) return;
    const res = await fetch("/api/admin/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: data.restaurant.id, ...payload }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      toast(json?.error || "Action failed", "error");
      return;
    }
    toast(msg, "success");
    load();
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !data) return <ErrorState message={error || "Not found"} onRetry={load} />;

  const { restaurant: r, profile: p } = data;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-[#748078]">
        <Link href="/admin/restaurants" className="inline-flex items-center gap-1 hover:text-[#176B50]">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Restaurants
        </Link>
      </div>

      <PageHeader
        title={`${r.restaurant_name}`}
        description={`${r.tenant_code} · Owner: ${r.owner_name} (${r.email}) · ${r.city || "India"}`}
        actions={
          <>
            <StatusBadge status={r.account_status} />
            {r.is_verified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#16A36A]/10 text-[#127A50] text-[10px] font-semibold">
                <ShieldCheck className="w-3 h-3" /> Verified
              </span>
            )}
            {can("tenants:manage") && !r.is_verified && (
              <button
                type="button"
                onClick={() => act({ is_verified: true }, "Restaurant verified")}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#16A36A]/30 text-xs font-semibold text-[#16A36A]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Verify
              </button>
            )}
            {can("tenants:suspend") && (
              <button
                type="button"
                onClick={() =>
                  act(
                    { blocked: !r.blocked, account_status: r.blocked ? "active" : "suspended" },
                    r.blocked ? "Restaurant reactivated" : "Restaurant suspended"
                  )
                }
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold text-white ${
                  r.blocked ? "bg-[#16A36A]" : "bg-[#DC4C4C]"
                }`}
              >
                {r.blocked ? <Unlock className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                {r.blocked ? "Reactivate" : "Suspend"}
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Total Orders" value={p.orders_summary.total} hint={`${p.orders_summary.billable} billable`} />
        <KpiCard label="Platform Revenue (₹1/ord)" value={formatMoney(r.platform_revenue)} tone="brand" hint={`Collected ${formatMoney(r.collected_fees)}`} />
        <KpiCard label="Outstanding Platform Fee" value={formatMoney(r.outstanding_fees)} tone={r.outstanding_fees > 0 ? "error" : "default"} />
        <KpiCard label="Restaurant Gross Sales" value={formatMoney(r.restaurant_sales)} hint="Separate from Findine revenue" />
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-[#E7ECE8] pb-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
              tab === t
                ? "bg-[#176B50] text-white"
                : "bg-white border border-[#E7ECE8] text-[#424E47]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl bg-white border border-[#E7ECE8] p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#17211D]">Business &amp; Owner Profile</h3>
            {[
              ["Tenant ID", r.tenant_code],
              ["Category", r.business_category],
              ["Owner", r.owner_name],
              ["Email", r.email],
              ["Phone", r.phone || "—"],
              ["City / State", `${r.city || "—"} ${r.state_name ? `/ ${r.state_name}` : ""}`],
              ["GSTIN", r.gstin || "—"],
              ["Channel", r.acquisition_channel],
              ["Registered", formatDateTime(r.created_at)],
              ["Last Active", formatDateTime(r.last_active_at)],
              ["UPI Status", r.upi_enabled ? `Connected (${r.upi_vpa})` : "Not connected"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1 border-b border-[#F2F5F3] last:border-0">
                <span className="text-[#748078]">{k}</span>
                <span className="font-medium text-[#17211D]">{v}</span>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-white border border-[#E7ECE8] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#17211D]">Active Feature Usage</h3>
            <div className="flex flex-wrap gap-1.5">
              {r.features_used.length === 0 ? (
                <span className="text-[#748078]">No active qualifying features detected yet.</span>
              ) : (
                r.features_used.map((f) => (
                  <span
                    key={f}
                    className="px-2.5 py-1 rounded-full bg-[#176B50]/10 text-[#124B3B] text-[11px] font-medium capitalize"
                  >
                    {f.replace(/_/g, " ")}
                  </span>
                ))
              )}
            </div>
            <div className="pt-3 border-t border-[#E7ECE8] grid grid-cols-2 gap-3">
              <div>
                <div className="text-[#748078]">POS Orders</div>
                <div className="text-base font-semibold">{p.orders_summary.pos}</div>
              </div>
              <div>
                <div className="text-[#748078]">QR Orders</div>
                <div className="text-base font-semibold">{p.orders_summary.qr}</div>
              </div>
              <div>
                <div className="text-[#748078]">Customers</div>
                <div className="text-base font-semibold">{p.customers_count}</div>
              </div>
              <div>
                <div className="text-[#748078]">Reviews</div>
                <div className="text-base font-semibold">{p.reviews_count}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "outlets" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] divide-y divide-[#EEF2EF] text-xs">
          {p.outlets.map((o) => (
            <div key={o.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="font-semibold text-[#17211D]">{o.name}</div>
                <div className="text-[11px] text-[#748078]">{o.city} · {o.tables_count} tables</div>
              </div>
              <div className="text-right">
                <div className="font-semibold">{o.orders_count} orders</div>
                <div className="text-[11px] text-[#748078]">Sales {formatMoney(o.restaurant_sales)}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "orders" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-[#F7F9F8] border-b border-[#E7ECE8] text-[10.5px] uppercase text-[#748078]">
              <tr>
                <th className="px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">Channel</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Billable</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF]">
              {p.orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-2.5 font-mono font-medium">{o.order_number}</td>
                  <td className="px-4 py-2.5 uppercase">{o.source}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={o.status} /></td>
                  <td className="px-4 py-2.5">{o.is_billable ? "₹1" : "—"}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(o.total_amount)}</td>
                  <td className="px-4 py-2.5 text-right text-[#748078]">{formatDateTime(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "billing" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-x-auto text-xs">
          <table className="w-full text-left">
            <thead className="bg-[#F7F9F8] border-b border-[#E7ECE8] text-[10.5px] uppercase text-[#748078]">
              <tr>
                <th className="px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">Fee</th>
                <th className="px-4 py-2.5">Payment</th>
                <th className="px-4 py-2.5">Reconciliation</th>
                <th className="px-4 py-2.5 text-right">Billed At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF]">
              {p.ledger.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono">{l.order_number}</td>
                  <td className="px-4 py-2.5 font-semibold text-[#176B50]">{formatMoney(l.billable_amount)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={l.payment_status} /></td>
                  <td className="px-4 py-2.5"><StatusBadge status={l.reconciliation_status} /></td>
                  <td className="px-4 py-2.5 text-right text-[#748078]">{formatDateTime(l.billing_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "payments" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] p-4 text-xs">
          {p.payments.length === 0 ? (
            <div className="py-6 text-center text-[#748078]">No YouPI-PG transactions recorded for this restaurant.</div>
          ) : (
            <div className="divide-y divide-[#EEF2EF]">
              {p.payments.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-semibold">{tx.order_ref}</div>
                    <div className="text-[11px] text-[#748078]">UTR: {tx.utr || "—"}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{formatMoney(tx.amount)}</div>
                    <StatusBadge status={tx.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "operations" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <KpiCard label="KDS Total Tickets" value={p.kds.total_tickets} hint={`${p.kds.active_tickets} active · ${p.kds.ready_tickets} ready`} />
          <KpiCard label="Ingredients Tracked" value={p.inventory.ingredients_count} hint={`${p.inventory.low_stock_count} low stock · ${p.inventory.recipes_count} recipes`} />
          <KpiCard label="SMS Logs Recorded" value={p.sms_logs.length} />
        </div>
      )}

      {tab === "support" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] p-4 text-xs">
          {p.tickets.length === 0 ? (
            <div className="py-6 text-center text-[#748078]">No support tickets for this restaurant.</div>
          ) : (
            <div className="divide-y divide-[#EEF2EF]">
              {p.tickets.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{t.subject}</div>
                    <div className="text-[11px] text-[#748078]">{t.ticket_number} · {formatDateTime(t.created_at)}</div>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "audit" && (
        <div className="rounded-xl bg-white border border-[#E7ECE8] p-4 text-xs">
          {p.audit_logs.length === 0 ? (
            <div className="py-6 text-center text-[#748078]">No administrative audit events recorded yet.</div>
          ) : (
            <div className="divide-y divide-[#EEF2EF]">
              {p.audit_logs.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{a.action}</div>
                    <div className="text-[11px] text-[#748078]">{a.admin_email} · {formatDateTime(a.created_at)}</div>
                  </div>
                  <StatusBadge status={a.result} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

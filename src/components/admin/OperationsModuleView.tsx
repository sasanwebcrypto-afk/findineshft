"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Star } from "lucide-react";
import {
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
} from "@/components/admin/AdminPrimitives";

export type OpsModuleKey = "pos" | "qr" | "kds" | "inventory" | "sms" | "gst" | "loyalty" | "reviews";

interface OpsResponse {
  ok: boolean;
  pos: {
    orders_processed: number;
    sales_inr: number;
    billing_errors: number;
    printer_failures: number;
    recent_orders: { id: string; order_number: string; restaurant_name: string; status: string; total_amount: number; created_at: string }[];
  };
  qr: {
    qr_tables_total: number;
    qr_sessions: number;
    qr_orders: number;
    conversion_rate: number;
    invalid_qr_requests: number;
    recent_orders: { id: string; order_number: string; restaurant_name: string; table_number: string | null; status: string; total_amount: number; created_at: string }[];
  };
  kds: {
    total_tickets: number;
    new_tickets: number;
    preparing_tickets: number;
    ready_tickets: number;
    delayed_tickets: number;
    avg_prep_minutes: number;
    sync_failures: number;
    recent_tickets: { id: string; kot_number?: string; order_number?: string; restaurant_name: string; table_number?: string | null; status?: string; created_at?: string }[];
  };
  inventory: {
    total_ingredients: number;
    low_stock_count: number;
    stockout_count: number;
    recipes_count: number;
    failed_deductions: number;
    items: { id: string; name?: string; restaurant_name: string; unit?: string; current_stock?: number; min_stock_alert?: number; is_low: boolean; is_out: boolean }[];
  };
  sms: {
    total_logged: number;
    sent: number;
    failed: number;
    email_fallbacks: number;
    delivery_rate: number;
    waiter_alerts: number;
    owner_alerts: number;
    gateway_configured: boolean;
    provider: string;
    logs: { id: string; restaurant_name?: string | null; recipient_role: string; phone_masked: string; provider: string; status: string; error_message?: string | null; created_at: string }[];
  };
  gst: {
    invoices_generated: number;
    total_gst_collected: number;
    failed_invoices: number;
    print_jobs_80mm: number;
    print_jobs_58mm: number;
    failed_print_jobs: number;
    recent_invoices: { id: string; order_number: string; restaurant_name: string; cgst_amount: number; sgst_amount: number; total_amount: number; created_at: string }[];
  };
  loyalty: {
    total_coupons: number;
    active_coupons: number;
    total_coupon_redemptions: number;
    loyalty_members: number;
    total_loyalty_points: number;
    coupons: { id: string; code?: string; restaurant_name: string; discount_type?: string; discount_value?: number; used_count?: number; is_active?: boolean }[];
  };
  reviews: {
    total_reviews: number;
    avg_rating: number;
    google_connected_restaurants: number;
    review_requests_sent: number;
    google_reviews_completed: number;
    recent_reviews: { id: string; customer_name?: string; restaurant_name: string; rating?: number; comment?: string; created_at?: string }[];
  };
}

const META: Record<OpsModuleKey, { title: string; desc: string }> = {
  pos: { title: "POS Monitoring", desc: "Counter billing throughput, billing errors, printer issues, and sync health." },
  qr: { title: "QR Ordering", desc: "Live QR tables, guest device sessions, scan-to-order conversion, and invalid requests." },
  kds: { title: "Kitchen Display System", desc: "Kitchen tickets, prep latency, delayed KOTs, and KDS synchronization health." },
  inventory: { title: "Inventory & Recipes", desc: "Raw material tracking, recipe links, low-stock alerts, and stockout incidents." },
  sms: { title: "SMS Monitoring", desc: "Live Fast2SMS / Twilio delivery logs, failure rates, owner & waiter alerts." },
  gst: { title: "GST & Printing", desc: "GST invoices generated, tax totals, thermal printer widths, and failures." },
  loyalty: { title: "Loyalty & Coupons", desc: "Active promo codes, redemptions, loyalty members, and issued points." },
  reviews: { title: "Google Reviews", desc: "Connected Google Business Profiles, 15-min review requests, and guest ratings." },
};

export function OperationsModuleView({ module }: { module: OpsModuleKey }) {
  const [data, setData] = useState<OpsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/operations?module=${module}`, { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to load operations telemetry.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [module]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const meta = META[module];

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta.title}
        description={meta.desc}
        actions={
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error || !data ? (
        <ErrorState message={error || "No data"} onRetry={load} />
      ) : (
        <>
          {module === "pos" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="POS Orders Processed" value={data.pos.orders_processed} tone="brand" />
                <KpiCard label="POS Gross Volume" value={formatMoney(data.pos.sales_inr)} />
                <KpiCard label="Billing Errors" value={data.pos.billing_errors} tone={data.pos.billing_errors > 0 ? "error" : "success"} />
                <KpiCard label="Printer Failures" value={data.pos.printer_failures} tone={data.pos.printer_failures > 0 ? "warning" : "success"} />
              </div>
              <DataTable
                rows={data.pos.recent_orders}
                columns={[
                  { key: "order_number", label: "Order", render: (o) => <span className="font-mono font-semibold">{o.order_number}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (o) => o.restaurant_name },
                  { key: "status", label: "Status", render: (o) => <StatusBadge status={o.status} /> },
                  { key: "total_amount", label: "Amount", align: "right", render: (o) => formatMoney(o.total_amount) },
                  { key: "created_at", label: "Time", align: "right", render: (o) => <span className="text-[11px] text-[#748078]">{formatDateTime(o.created_at)}</span> },
                ]}
                searchFilter={(o, q) => o.order_number.toLowerCase().includes(q) || o.restaurant_name.toLowerCase().includes(q)}
              />
            </>
          )}

          {module === "qr" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="Active QR Tables" value={data.qr.qr_tables_total} />
                <KpiCard label="Registered QR Sessions" value={data.qr.qr_sessions} />
                <KpiCard label="QR Orders" value={data.qr.qr_orders} tone="brand" hint={`Conversion: ${data.qr.conversion_rate}%`} />
                <KpiCard label="Invalid QR Requests" value={data.qr.invalid_qr_requests} tone={data.qr.invalid_qr_requests > 0 ? "warning" : "success"} />
              </div>
              <DataTable
                rows={data.qr.recent_orders}
                columns={[
                  { key: "order_number", label: "Order", render: (o) => <span className="font-mono font-semibold">{o.order_number}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (o) => o.restaurant_name },
                  { key: "table_number", label: "Table", render: (o) => o.table_number ? `Table ${o.table_number}` : "Takeaway" },
                  { key: "status", label: "Status", render: (o) => <StatusBadge status={o.status} /> },
                  { key: "total_amount", label: "Amount", align: "right", render: (o) => formatMoney(o.total_amount) },
                  { key: "created_at", label: "Time", align: "right", render: (o) => <span className="text-[11px] text-[#748078]">{formatDateTime(o.created_at)}</span> },
                ]}
                searchFilter={(o, q) => o.order_number.toLowerCase().includes(q) || o.restaurant_name.toLowerCase().includes(q)}
              />
            </>
          )}

          {module === "kds" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <KpiCard label="Total Tickets" value={data.kds.total_tickets} />
                <KpiCard label="New / Preparing" value={`${data.kds.new_tickets} / ${data.kds.preparing_tickets}`} tone="warning" />
                <KpiCard label="Ready Tickets" value={data.kds.ready_tickets} tone="success" />
                <KpiCard label="Delayed (>20m)" value={data.kds.delayed_tickets} tone={data.kds.delayed_tickets > 0 ? "error" : "success"} />
                <KpiCard label="Avg Prep Time" value={`${data.kds.avg_prep_minutes} min`} hint={`Sync failures: ${data.kds.sync_failures}`} />
              </div>
              <DataTable
                rows={data.kds.recent_tickets}
                columns={[
                  { key: "kot_number", label: "KOT #", render: (k) => <span className="font-mono font-semibold">{k.kot_number || k.id}</span> },
                  { key: "order_number", label: "Order", render: (k) => <span className="font-mono">{k.order_number || "—"}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (k) => k.restaurant_name },
                  { key: "table_number", label: "Table", render: (k) => k.table_number ? `Table ${k.table_number}` : "Takeaway" },
                  { key: "status", label: "Status", render: (k) => <StatusBadge status={k.status} /> },
                  { key: "created_at", label: "Created", align: "right", render: (k) => <span className="text-[11px] text-[#748078]">{formatDateTime(k.created_at)}</span> },
                ]}
                searchFilter={(k, q) => (k.order_number || "").toLowerCase().includes(q) || k.restaurant_name.toLowerCase().includes(q)}
              />
            </>
          )}

          {module === "inventory" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="Ingredients Tracked" value={data.inventory.total_ingredients} />
                <KpiCard label="Low-Stock Alerts" value={data.inventory.low_stock_count} tone={data.inventory.low_stock_count > 0 ? "warning" : "success"} />
                <KpiCard label="Stockouts" value={data.inventory.stockout_count} tone={data.inventory.stockout_count > 0 ? "error" : "success"} />
                <KpiCard label="Recipe Links" value={data.inventory.recipes_count} hint={`Failed deductions: ${data.inventory.failed_deductions}`} />
              </div>
              <DataTable
                rows={data.inventory.items}
                columns={[
                  { key: "name", label: "Ingredient", render: (i) => <span className="font-semibold">{i.name}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (i) => i.restaurant_name },
                  { key: "current_stock", label: "Stock", align: "right", render: (i) => `${i.current_stock ?? 0} ${i.unit || ""}` },
                  { key: "min_stock_alert", label: "Alert Threshold", align: "right", render: (i) => `${i.min_stock_alert ?? 0} ${i.unit || ""}` },
                  { key: "status", label: "Status", render: (i) => <StatusBadge status={i.is_out ? "critical" : i.is_low ? "warning" : "active"} label={i.is_out ? "Stockout" : i.is_low ? "Low Stock" : "Healthy"} /> },
                ]}
                searchFilter={(i, q) => (i.name || "").toLowerCase().includes(q) || i.restaurant_name.toLowerCase().includes(q)}
              />
            </>
          )}

          {module === "sms" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <KpiCard label="Gateway" value={data.sms.provider} tone={data.sms.gateway_configured ? "success" : "warning"} />
                <KpiCard label="Total Logged" value={data.sms.total_logged} />
                <KpiCard label="Sent / Failed" value={`${data.sms.sent} / ${data.sms.failed}`} hint={`Rate: ${data.sms.delivery_rate}%`} />
                <KpiCard label="Waiter Alerts" value={data.sms.waiter_alerts} />
                <KpiCard label="Owner Alerts" value={data.sms.owner_alerts} />
              </div>
              <DataTable
                rows={data.sms.logs}
                emptyTitle="No SMS logs yet"
                emptyDescription="All waiter ready alerts, owner stock reports, and review SMS dispatches are logged here."
                columns={[
                  { key: "provider", label: "Provider", render: (s) => <span className="uppercase text-[11px] font-semibold">{s.provider}</span> },
                  { key: "recipient_role", label: "Role", render: (s) => <span className="capitalize">{s.recipient_role}</span> },
                  { key: "phone_masked", label: "Phone (Masked)", render: (s) => <span className="font-mono text-[11px]">{s.phone_masked}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (s) => s.restaurant_name || "—" },
                  { key: "status", label: "Status", render: (s) => <StatusBadge status={s.status} /> },
                  { key: "created_at", label: "Time", align: "right", render: (s) => <span className="text-[11px] text-[#748078]">{formatDateTime(s.created_at)}</span> },
                ]}
                searchFilter={(s, q) => (s.restaurant_name || "").toLowerCase().includes(q) || s.provider.toLowerCase().includes(q) || s.status.toLowerCase().includes(q)}
              />
            </>
          )}

          {module === "gst" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="GST Invoices Generated" value={data.gst.invoices_generated} tone="brand" />
                <KpiCard label="Total GST Collected" value={formatMoney(data.gst.total_gst_collected)} />
                <KpiCard label="Outlets (80mm / 58mm)" value={`${data.gst.print_jobs_80mm} / ${data.gst.print_jobs_58mm}`} />
                <KpiCard label="Invoice / Print Failures" value={`${data.gst.failed_invoices} / ${data.gst.failed_print_jobs}`} tone="success" />
              </div>
              <DataTable
                rows={data.gst.recent_invoices}
                columns={[
                  { key: "order_number", label: "Order", render: (i) => <span className="font-mono font-semibold">{i.order_number}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (i) => i.restaurant_name },
                  { key: "tax", label: "CGST + SGST", align: "right", render: (i) => formatMoney(i.cgst_amount + i.sgst_amount) },
                  { key: "total_amount", label: "Total", align: "right", render: (i) => formatMoney(i.total_amount) },
                  { key: "created_at", label: "Time", align: "right", render: (i) => <span className="text-[11px] text-[#748078]">{formatDateTime(i.created_at)}</span> },
                ]}
                searchFilter={(i, q) => i.order_number.toLowerCase().includes(q) || i.restaurant_name.toLowerCase().includes(q)}
              />
            </>
          )}

          {module === "loyalty" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="Total Coupons" value={data.loyalty.total_coupons} hint={`${data.loyalty.active_coupons} active`} />
                <KpiCard label="Coupon Redemptions" value={data.loyalty.total_coupon_redemptions} tone="brand" />
                <KpiCard label="Loyalty Members" value={data.loyalty.loyalty_members} />
                <KpiCard label="Points Issued" value={data.loyalty.total_loyalty_points} />
              </div>
              <DataTable
                rows={data.loyalty.coupons}
                columns={[
                  { key: "code", label: "Coupon Code", render: (c) => <span className="font-mono font-semibold text-[#176B50]">{c.code}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (c) => c.restaurant_name },
                  { key: "discount", label: "Discount", render: (c) => c.discount_type === "percent" ? `${c.discount_value}%` : formatMoney(c.discount_value) },
                  { key: "used_count", label: "Redemptions", align: "right", render: (c) => c.used_count ?? 0 },
                  { key: "is_active", label: "Status", render: (c) => <StatusBadge status={c.is_active ? "active" : "inactive"} /> },
                ]}
                searchFilter={(c, q) => (c.code || "").toLowerCase().includes(q) || c.restaurant_name.toLowerCase().includes(q)}
              />
            </>
          )}

          {module === "reviews" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="Total Reviews" value={data.reviews.total_reviews} />
                <KpiCard label="Average Rating" value={data.reviews.avg_rating > 0 ? `${data.reviews.avg_rating} ★` : "—"} tone="success" />
                <KpiCard label="Google Connected" value={data.reviews.google_connected_restaurants} tone="brand" />
                <KpiCard label="Requests / Completed" value={`${data.reviews.review_requests_sent} / ${data.reviews.google_reviews_completed}`} />
              </div>
              <DataTable
                rows={data.reviews.recent_reviews}
                columns={[
                  { key: "customer_name", label: "Guest", render: (r) => <span className="font-semibold">{r.customer_name || "Guest"}</span> },
                  { key: "restaurant_name", label: "Restaurant", render: (r) => r.restaurant_name },
                  { key: "rating", label: "Rating", render: (r) => <span className="inline-flex items-center gap-0.5 text-[#E9A23B] font-semibold"><Star className="w-3.5 h-3.5 fill-[#E9A23B]" /> {r.rating}</span> },
                  { key: "comment", label: "Comment", render: (r) => <span className="text-[#424E47] line-clamp-2 max-w-sm">{r.comment || "—"}</span> },
                  { key: "created_at", label: "Date", align: "right", render: (r) => <span className="text-[11px] text-[#748078]">{formatDateTime(r.created_at)}</span> },
                ]}
                searchFilter={(r, q) => (r.customer_name || "").toLowerCase().includes(q) || r.restaurant_name.toLowerCase().includes(q)}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

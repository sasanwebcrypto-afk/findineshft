"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, RefreshCw } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  DataTable,
  DateRangeSelector,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  Modal,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";

interface OrderRow {
  id: string;
  order_number: string;
  restaurant_name: string;
  tenant_code: string;
  outlet_name: string;
  customer_name: string;
  source: string;
  order_type: string;
  total_amount: number;
  subtotal: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount?: number;
  discount_amount: number;
  status: string;
  payment_status: string;
  payment_method: string;
  is_billable: boolean;
  platform_fee: number;
  items: { name?: string; quantity?: number; unit_price?: number; total_price?: number }[];
  created_at: string;
  completed_at: string | null;
}

export default function AdminOrdersPage() {
  const { rangeQuery } = useAdmin();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [summary, setSummary] = useState({
    orders_today: 0,
    orders_this_week: 0,
    orders_this_month: 0,
    lifetime_orders: 0,
    pos_orders: 0,
    qr_orders: 0,
    takeaway_orders: 0,
    completed_orders: 0,
    cancelled_orders: 0,
    pending_orders: 0,
    billable_orders: 0,
    avg_order_value: 0,
    avg_prep_minutes: 0,
  });
  const [channel, setChannel] = useState("all");
  const [status, setStatus] = useState("all");
  const [billable, setBillable] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inspect, setInspect] = useState<OrderRow | null>(null);

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams(rangeQuery);
      if (channel !== "all") qs.set("channel", channel);
      if (status !== "all") qs.set("status", status);
      if (billable !== "all") qs.set("billable", billable);
      qs.set("pageSize", "200");
      const res = await fetch(`/api/admin/orders?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load orders.");
        return;
      }
      setOrders(data.orders || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [rangeQuery, channel, status, billable]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const columns: TableColumn<OrderRow>[] = [
    { key: "order_number", label: "Order ID", sortable: true, sortValue: (o) => o.order_number, render: (o) => <span className="font-mono font-semibold text-[#17211D]">{o.order_number}</span> },
    { key: "restaurant_name", label: "Restaurant / Outlet", sortable: true, sortValue: (o) => o.restaurant_name, render: (o) => <div><div className="font-medium text-[#17211D]">{o.restaurant_name}</div><div className="text-[10.5px] text-[#748078]">{o.outlet_name}</div></div> },
    { key: "customer_name", label: "Customer", render: (o) => o.customer_name },
    { key: "source", label: "Channel", render: (o) => <span className="uppercase text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F7F9F8] border border-[#E7ECE8]">{o.source}</span> },
    { key: "total_amount", label: "Amount", align: "right", sortable: true, sortValue: (o) => o.total_amount, render: (o) => <span className="tabular-nums font-semibold">{formatMoney(o.total_amount)}</span> },
    { key: "status", label: "Order Status", sortable: true, sortValue: (o) => o.status, render: (o) => <StatusBadge status={o.status} /> },
    { key: "payment_status", label: "Payment", render: (o) => <StatusBadge status={o.payment_status} /> },
    { key: "created_at", label: "Created", sortable: true, sortValue: (o) => Date.parse(o.created_at) || 0, render: (o) => <span className="text-[11px] text-[#748078] whitespace-nowrap">{formatDateTime(o.created_at)}</span> },
    { key: "is_billable", label: "Billable", align: "center", render: (o) => o.is_billable ? <span className="text-[#16A36A] font-semibold">₹{o.platform_fee}</span> : <span className="text-[#748078]">No</span> },
    { key: "view", label: "Inspect", align: "right", render: (o) => <button type="button" onClick={() => setInspect(o)} className="p-1.5 rounded-lg border border-[#E7ECE8] bg-white hover:bg-[#F7F9F8]"><Eye className="w-3.5 h-3.5 text-[#176B50]" /></button> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform Orders"
        description="Read-only cross-tenant order analytics. Restaurant orders cannot be altered without audit authorization."
        actions={
          <>
            <DateRangeSelector />
            <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Orders Today" value={summary.orders_today} hint={`Week: ${summary.orders_this_week}`} />
        <KpiCard label="Orders This Month" value={summary.orders_this_month} hint={`Lifetime: ${summary.lifetime_orders}`} />
        <KpiCard label="POS / QR / Takeaway" value={`${summary.pos_orders} / ${summary.qr_orders} / ${summary.takeaway_orders}`} />
        <KpiCard label="Avg Order Value" value={formatMoney(summary.avg_order_value)} hint={`Avg prep: ${summary.avg_prep_minutes} min`} />
        <KpiCard label="Completed" value={summary.completed_orders} tone="success" />
        <KpiCard label="Pending / Active" value={summary.pending_orders} tone="warning" />
        <KpiCard label="Cancelled" value={summary.cancelled_orders} tone="error" />
        <KpiCard label="Eligible Billable" value={summary.billable_orders} tone="brand" />
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={orders}
          columns={columns}
          exportUrl="/api/admin/export?type=orders"
          searchPlaceholder="Search order #, restaurant, customer..."
          searchFilter={(o, q) =>
            o.order_number.toLowerCase().includes(q) ||
            o.restaurant_name.toLowerCase().includes(q) ||
            o.customer_name.toLowerCase().includes(q)
          }
          toolbarExtra={
            <>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs">
                <option value="all">All channels</option>
                <option value="pos">POS</option>
                <option value="qr">QR</option>
                <option value="waiter">Waiter</option>
                <option value="online">Online</option>
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs">
                <option value="all">All statuses</option>
                <option value="new">New</option>
                <option value="preparing">Preparing</option>
                <option value="ready">Ready</option>
                <option value="served">Served</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select value={billable} onChange={(e) => setBillable(e.target.value)} className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs">
                <option value="all">All billable</option>
                <option value="yes">Billable only</option>
                <option value="no">Non-billable</option>
              </select>
            </>
          }
        />
      )}

      <Modal open={Boolean(inspect)} title={`Order ${inspect?.order_number || ""}`} onClose={() => setInspect(null)}>
        {inspect && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-[#F7F9F8] border border-[#E7ECE8]">
              <div><div className="text-[#748078]">Restaurant</div><div className="font-semibold">{inspect.restaurant_name}</div></div>
              <div><div className="text-[#748078]">Outlet</div><div className="font-semibold">{inspect.outlet_name}</div></div>
              <div><div className="text-[#748078]">Channel / Type</div><div className="font-semibold uppercase">{inspect.source} · {inspect.order_type}</div></div>
              <div><div className="text-[#748078]">Status</div><StatusBadge status={inspect.status} /></div>
              <div><div className="text-[#748078]">Created</div><div>{formatDateTime(inspect.created_at)}</div></div>
              <div><div className="text-[#748078]">Completed</div><div>{formatDateTime(inspect.completed_at)}</div></div>
            </div>
            <div className="divide-y divide-[#EEF2EF] border border-[#E7ECE8] rounded-xl">
              {inspect.items.map((it, idx) => (
                <div key={idx} className="px-3 py-2 flex justify-between">
                  <span>{it.quantity}× {it.name}</span>
                  <span className="font-semibold tabular-nums">{formatMoney(it.total_price)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-right">
              <div className="text-[#748078]">Subtotal: {formatMoney(inspect.subtotal)}</div>
              {inspect.discount_amount > 0 && (
                <div className="text-[#16A36A]">Discount: -{formatMoney(inspect.discount_amount)}</div>
              )}
              <div className="text-[#748078]">GST: {formatMoney(inspect.cgst_amount + inspect.sgst_amount + (inspect.igst_amount || 0))}</div>
              <div className="text-sm font-bold text-[#17211D]">Restaurant Order Total: {formatMoney(inspect.total_amount)}</div>
              <div className="text-xs font-semibold text-[#176B50]">
                Findine Platform Fee: {inspect.is_billable ? formatMoney(inspect.platform_fee) : "₹0 (Not billable)"}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

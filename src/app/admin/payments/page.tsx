"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  DataTable,
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
  formatMoney,
  type TableColumn,
} from "@/components/admin/AdminPrimitives";

interface PayTx {
  id: string;
  order_ref: string;
  merchant_name: string;
  upi_vpa: string;
  amount: number;
  utr?: string;
  status: string;
  created_at: string;
}

export default function PaymentsMonitoringPage() {
  const [txs, setTxs] = useState<PayTx[]>([]);
  const [summary, setSummary] = useState({
    total_tx: 0,
    successful: 0,
    failed: 0,
    pending: 0,
    reconciliation_mismatches: 0,
    upi_volume_inr: 0,
    pending_volume_inr: 0,
    success_rate: 0,
    platform_fees_collected_separate: 0,
    platform_fees_outstanding_separate: 0,
    connected_merchants_count: 0,
  });
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/payments?status=${encodeURIComponent(status)}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Failed to load payments.");
        return;
      }
      setTxs(data.transactions || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const columns: TableColumn<PayTx>[] = [
    { key: "order_ref", label: "Order Ref", render: (t) => <span className="font-mono font-semibold">{t.order_ref}</span> },
    { key: "merchant_name", label: "Restaurant / VPA", render: (t) => <div><div className="font-medium">{t.merchant_name}</div><div className="text-[10.5px] font-mono text-[#748078]">{t.upi_vpa}</div></div> },
    { key: "amount", label: "Amount (Restaurant)", align: "right", sortable: true, sortValue: (t) => t.amount, render: (t) => <span className="tabular-nums font-semibold">{formatMoney(t.amount)}</span> },
    { key: "utr", label: "UTR / Ref", render: (t) => <span className="font-mono text-[11px]">{t.utr || "—"}</span> },
    { key: "status", label: "Status", render: (t) => <StatusBadge status={t.status} /> },
    { key: "created_at", label: "Timestamp", sortable: true, sortValue: (t) => Date.parse(t.created_at) || 0, render: (t) => <span className="text-[11px] text-[#748078]">{formatDateTime(t.created_at)}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments & UPI Monitoring"
        description="YouPI-PG restaurant UPI collections are shown strictly separate from Findine platform fee revenue."
        actions={
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-[#E7ECE8] text-xs font-medium">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Restaurant UPI Volume" value={formatMoney(summary.upi_volume_inr)} hint={`Pending: ${formatMoney(summary.pending_volume_inr)}`} />
        <KpiCard label="Payment Success Rate" value={`${summary.success_rate}%`} tone="success" hint={`${summary.successful} / ${summary.total_tx} tx`} />
        <KpiCard label="Failed / Mismatches" value={`${summary.failed} / ${summary.reconciliation_mismatches}`} tone={summary.failed > 0 ? "error" : "default"} />
        <KpiCard label="Findine Platform Fees (Separate)" value={formatMoney(summary.platform_fees_collected_separate)} tone="brand" hint={`Outstanding: ${formatMoney(summary.platform_fees_outstanding_separate)}`} />
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          rows={txs}
          columns={columns}
          emptyTitle="No UPI transactions yet"
          emptyDescription={`${summary.connected_merchants_count} merchant UPI integration(s) active.`}
          searchPlaceholder="Search order ref, merchant, UTR..."
          searchFilter={(t, q) =>
            t.order_ref.toLowerCase().includes(q) ||
            t.merchant_name.toLowerCase().includes(q) ||
            (t.utr || "").toLowerCase().includes(q)
          }
          toolbarExtra={
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 px-2.5 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] text-xs">
              <option value="all">All statuses</option>
              <option value="VERIFIED">Verified</option>
              <option value="MANUAL_REVIEW">Manual Review</option>
              <option value="INITIATED">Initiated</option>
              <option value="FAILED">Failed</option>
            </select>
          }
        />
      )}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { useBillingSummary } from "@/components/dashboard/DashboardShell";
import { realtimeManager } from "@/lib/realtimeClient";
import type { TenantBillingSummary } from "@/lib/saasBillingEngine";

export default function BillingPage() {
  const { org, ledger, outstandingPlatformFee } = useDineos();
  const ssrSummary = useBillingSummary();
  const [fetchedSummary, setFetchedSummary] = useState<TenantBillingSummary | null>(null);
  const summary = fetchedSummary || ssrSummary;
  const [loading, setLoading] = useState(!ssrSummary);
  const [paying, setPaying] = useState(false);
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [utrInput, setUtrInput] = useState("");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [checkoutInfo, setCheckoutInfo] = useState<{
    txId: string;
    invoiceId: string;
    amount: number;
    upiUri: string | null;
    provider: string;
    gatewayOrderId: string | null;
    checkoutUrl: string | null;
  } | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const qs =
        org.tenant_code && org.tenant_code !== "FN-000000"
          ? `?tenant_code=${encodeURIComponent(org.tenant_code)}`
          : "";
      const res = await fetch(`/api/billing/status${qs}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data?.ok && data?.summary) {
        setFetchedSummary(data.summary as TenantBillingSummary);
      }
    } catch {
      // keep existing state cleanly
    } finally {
      setLoading(false);
    }
  }, [org.tenant_code]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSummary();
    }, 0);
    const onRealtimeBilling = (e: Event) => {
      const ev = (e as CustomEvent<{ event_type?: string }>).detail;
      if (ev?.event_type === "payment_confirmed") {
        setStatusMessage("Payment successful! Your Findine account is active again.");
      }
      void loadSummary();
    };
    window.addEventListener("findine:billing_realtime", onRealtimeBilling);
    const unsub =
      org.tenant_code && org.tenant_code !== "FN-000000"
        ? realtimeManager.subscribe({
            authScope: "restaurant",
            tenantCode: org.tenant_code,
            onEvent: (ev) => {
              if (ev.event_type === "payment_confirmed") {
                setStatusMessage("Payment successful! Your Findine account is active again.");
              }
              if (
                ev.event_type === "payment_confirmed" ||
                ev.event_type === "payment_failed" ||
                ev.event_type === "billing_updated" ||
                ev.event_type === "invoice_generated" ||
                ev.event_type === "access_status_changed" ||
                ev.event_type === "account_unblocked" ||
                ev.event_type === "temp_access_updated"
              ) {
                void loadSummary();
              }
            },
            onReconcile: () => void loadSummary(),
          })
        : () => {};
    return () => {
      clearTimeout(t);
      window.removeEventListener("findine:billing_realtime", onRealtimeBilling);
      unsub();
    };
  }, [loadSummary, org.tenant_code]);

  const effectiveStatus = summary?.decision.effective_status || "ACTIVE";
  const isPaymentDue = effectiveStatus === "PAYMENT_DUE";
  const isTempAccess = effectiveStatus === "TEMPORARY_ACCESS";
  const isAdminBlocked =
    effectiveStatus === "ADMIN_BLOCKED" || effectiveStatus === "SUSPENDED";
  const dueInvoice = summary?.due_invoice || null;

  const billableOrdersDisplay =
    dueInvoice?.total_billable_orders ??
    summary?.current_cycle_orders ??
    ledger.filter((l) => l.status === "charged").length;

  const amountDueDisplay =
    summary?.decision.has_unpaid_invoice
      ? summary.decision.amount_due
      : summary?.current_cycle_amount ?? outstandingPlatformFee;

  const ratePerOrder = summary?.subscription.price_per_order ?? 1;
  const cycleDays = summary?.subscription.billing_cycle_days ?? 30;
  const daysElapsed = summary?.days_elapsed ?? 0;

  const handlePayNow = async () => {
    setErrorMessage("");
    setStatusMessage("");
    setPaying(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant_code: summary?.tenant_code || org.tenant_code,
          invoice_id: dueInvoice?.id,
          method: "upi",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Could not start payment session.");
      }
      setCheckoutInfo({
        txId: json.transaction.id,
        invoiceId: json.invoice.id,
        amount: json.checkout.amount,
        upiUri: json.checkout.upi_uri,
        provider: json.checkout.provider,
        gatewayOrderId: json.checkout.gateway_order_id,
        checkoutUrl: json.checkout.checkout_url,
      });
      if (json.checkout?.checkout_url && /^https:\/\//i.test(json.checkout.checkout_url)) {
        window.open(json.checkout.checkout_url, "_blank", "noopener,noreferrer");
      }
      setStatusMessage(
        "Payment session created. Complete UPI payment below and submit your 12-digit UTR or wait for webhook confirmation."
      );
      await loadSummary();
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : "Payment initiation failed.");
    } finally {
      setPaying(false);
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dueInvoice && !checkoutInfo?.invoiceId) return;
    setErrorMessage("");
    setSubmittingUtr(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_id: checkoutInfo?.invoiceId || dueInvoice?.id,
          tx_id: checkoutInfo?.txId,
          utr: utrInput.trim(),
          status: "PENDING",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Could not submit UTR reference.");
      }
      setStatusMessage(
        "UTR recorded as Payment Pending Verification. Access restores automatically as soon as payment is verified."
      );
      setUtrInput("");
      await loadSummary();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "UTR submission failed.");
    } finally {
      setSubmittingUtr(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg font-bold text-[#24342a]">
              Findine 30-Day Billing &amp; Wallet
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#edf6ef] border border-[#dce9df] text-[#2c7957] text-[10px] font-bold">
              ₹0/MONTH • ₹{ratePerOrder.toFixed(2)} / ELIGIBLE ORDER · NO CAP
            </span>
          </div>
          <p className="text-xs text-[#6f7b72] mt-1">
            Unlimited orders over each {cycleDays}-day billing cycle at ₹{ratePerOrder.toFixed(2)} per completed order. Cancelled, failed, and duplicate orders are never billed.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadSummary()}
          disabled={loading}
          className="dineos-btn dineos-btn-secondary text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Check Status
        </button>
      </div>

      {/* Temporary Access Notice */}
      {isTempAccess && summary && (
        <div className="rounded-2xl border border-[#E9A23B]/40 bg-[#FFF8EB] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#9C6514] shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-[#74480A]">
                Temporary Access Active Until {summary.decision.temp_access_expires_ist}
              </div>
              <p className="text-xs text-[#875814] mt-0.5">
                {summary.decision.temp_access_reason || "Payment promised"}.{" "}
                {summary.decision.has_unpaid_invoice
                  ? `Pending balance: ₹${summary.decision.amount_due.toFixed(2)} (your 30-day billing cycle remains unchanged).`
                  : ""}
              </p>
            </div>
          </div>
          {dueInvoice && (
            <button
              type="button"
              onClick={handlePayNow}
              disabled={paying}
              className="dineos-btn dineos-btn-primary text-xs"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Pay Now (₹{summary.decision.amount_due.toFixed(2)})
            </button>
          )}
        </div>
      )}

      {/* Full-Screen Payment-Required Alert Card when Billing Cycle Ended */}
      {(isPaymentDue || (dueInvoice && summary?.decision.amount_due)) && !isAdminBlocked && (
        <div className="rounded-2xl border-2 border-[#DC4C4C]/35 bg-white shadow-sm overflow-hidden">
          <div className="bg-[#DC4C4C] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <h2 className="text-base font-bold leading-snug">
                  {isPaymentDue
                    ? "Your Findine billing cycle has ended."
                    : "Pending Findine Billing Invoice"}
                </h2>
                <p className="text-xs text-white/90 mt-0.5">
                  Your 30-day usage period has ended. Please complete your pending payment to continue using Findine.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-wide">
              {dueInvoice?.payment_status === "payment_pending"
                ? "Payment Pending Verification"
                : effectiveStatus.replace(/_/g, " ")}
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#748078]">
                  Restaurant Name
                </div>
                <div className="text-sm font-bold text-[#17211D] mt-1">
                  {summary?.restaurant_name || org.name}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#748078]">
                  Billing Period (IST)
                </div>
                <div className="text-xs font-semibold text-[#17211D] mt-1">
                  {dueInvoice
                    ? `${new Date(dueInvoice.cycle_start_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} → ${new Date(dueInvoice.cycle_end_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`
                    : `${summary?.cycle_start_ist || "—"} → ${summary?.cycle_end_ist || "—"}`}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#748078]">
                  Total Billable Orders
                </div>
                <div className="text-sm font-bold text-[#17211D] mt-1 tabular-nums">
                  {dueInvoice?.total_billable_orders ?? billableOrdersDisplay} orders
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#748078]">
                  Price Per Order
                </div>
                <div className="text-sm font-bold text-[#176B50] mt-1">
                  ₹{ratePerOrder.toFixed(2)} / order
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF4F4] border border-[#DC4C4C]/25 p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#B42F2F]">
                  Total Amount Payable
                </div>
                <div className="text-xl font-extrabold text-[#DC4C4C] mt-0.5 tabular-nums">
                  ₹{amountDueDisplay.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAF8] border border-[#E7ECE8] p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#748078]">
                  Payment Status
                </div>
                <div className="text-sm font-bold text-[#17211D] mt-1 uppercase">
                  {(dueInvoice?.payment_status || "unpaid").replace(/_/g, " ")}
                </div>
              </div>
            </div>

            {isPaymentDue && (
              <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs font-medium text-[#991B1B]">
                Your restaurant account is temporarily restricted until payment is completed.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#6f7b72]">
                {dueInvoice
                  ? `Invoice ${dueInvoice.invoice_number} · Verified server-side before unlocking.`
                  : "Invoice settles directly into your Findine account upon webhook verification."}
              </div>
              <button
                type="button"
                disabled={paying || amountDueDisplay <= 0}
                onClick={handlePayNow}
                className="dineos-btn dineos-btn-primary text-sm px-6 py-2.5 disabled:opacity-40"
              >
                <CreditCard className="w-4 h-4" />
                {paying ? "Starting Payment..." : "Pay Now"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Instructions / UTR Submission Box */}
      {checkoutInfo && (
        <div className="dineos-panel space-y-4 border-[#176B50]/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="panel-kicker">PAYMENT SESSION ({checkoutInfo.txId})</div>
              <div className="text-sm font-bold text-[#17211D] mt-1">
                Pay ₹{checkoutInfo.amount.toFixed(2)} via UPI / Gateway ({checkoutInfo.provider.toUpperCase()})
              </div>
            </div>
            {checkoutInfo.upiUri && (
              <a
                href={checkoutInfo.upiUri}
                className="dineos-btn dineos-btn-primary text-xs"
              >
                Open UPI App <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <form onSubmit={handleSubmitUtr} className="flex flex-col sm:flex-row gap-2">
            <input
              value={utrInput}
              onChange={(e) => setUtrInput(e.target.value)}
              placeholder="Enter 12-digit UPI UTR / Transaction Reference"
              className="flex-1 h-10 px-3 rounded-xl border border-[#e3e7df] text-xs"
            />
            <button
              type="submit"
              disabled={submittingUtr || utrInput.trim().length < 6}
              className="dineos-btn dineos-btn-secondary text-xs disabled:opacity-50"
            >
              {submittingUtr ? "Submitting..." : "Submit UTR for Verification"}
            </button>
          </form>
        </div>
      )}

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-[#edf6ef] border border-[#dce9df] text-xs text-[#1f694c] flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {errorMessage}
        </div>
      )}

      {/* Current 30-Day Usage Card */}
      <div className="dineos-panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="panel-kicker">
              ACTIVE 30-DAY BILLING CYCLE (#{summary?.subscription.cycle_number || 1})
            </div>
            <div className="text-3xl font-bold text-[#24342a] mt-1 tabular-nums">
              ₹{(summary?.current_cycle_amount ?? outstandingPlatformFee).toFixed(2)}{" "}
              <span className="text-sm font-normal text-[#6f7b72]">
                ({summary?.current_cycle_orders ?? ledger.length} billable orders × ₹{ratePerOrder.toFixed(2)})
              </span>
            </div>
            {summary && (
              <div className="text-xs text-[#6f7b72] mt-1">
                Cycle Window: {summary.cycle_start_ist} →{" "}
                <strong className="text-[#176B50]">{summary.cycle_end_ist}</strong>
              </div>
            )}
          </div>
          {!isPaymentDue && !isAdminBlocked && dueInvoice && (
            <button
              type="button"
              onClick={handlePayNow}
              disabled={paying}
              className="dineos-btn dineos-btn-primary"
            >
              <CreditCard className="w-4 h-4" />
              Pay Now (₹{summary?.decision.amount_due.toFixed(2)})
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">CYCLE TIMELINE</div>
          <div className="metric-value text-[#1f694c]">
            Day {daysElapsed} of {cycleDays}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">CYCLE BILLABLE ORDERS</div>
          <div className="metric-value">
            {summary?.current_cycle_orders ?? ledger.length}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">MONTHLY SUBSCRIPTION</div>
          <div className="metric-value text-[#1f694c]">₹0.00</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">USAGE MODEL</div>
          <div className="metric-value text-[#1f694c] text-base">
            Unlimited Orders (₹{ratePerOrder}/order)
          </div>
        </div>
      </div>

      {/* Billing Invoices History */}
      {summary && summary.invoices.length > 0 && (
        <div className="dineos-panel dineos-table-wrap">
          <div className="panel-kicker mb-3">30-DAY BILLING INVOICES ({summary.invoices.length})</div>
          <table className="dineos-table">
            <thead>
              <tr>
                <th>INVOICE #</th>
                <th>BILLING PERIOD (IST)</th>
                <th>ORDERS</th>
                <th>TOTAL PAYABLE</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {summary.invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="font-mono font-bold text-[#24342a]">{inv.invoice_number}</td>
                  <td className="text-xs text-[#6f7b72]">
                    {new Date(inv.cycle_start_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} →{" "}
                    {new Date(inv.cycle_end_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}
                  </td>
                  <td className="font-semibold tabular-nums">{inv.total_billable_orders}</td>
                  <td className="font-bold text-[#24342a] tabular-nums">
                    ₹{inv.total_amount.toFixed(2)}
                  </td>
                  <td>
                    <span
                      className={`status-pill ${
                        inv.payment_status === "paid"
                          ? "status-completed"
                          : inv.payment_status === "payment_pending"
                          ? "status-preparing"
                          : "status-cancelled"
                      }`}
                    >
                      <i /> {inv.payment_status.replace(/_/g, " ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Payment Transactions History */}
      {summary && summary.transactions.length > 0 && (
        <div className="dineos-panel dineos-table-wrap">
          <div className="panel-kicker mb-3">
            PAYMENT TRANSACTIONS ({summary.transactions.length})
          </div>
          <table className="dineos-table">
            <thead>
              <tr>
                <th>TRANSACTION ID</th>
                <th>METHOD / UTR</th>
                <th>AMOUNT</th>
                <th>DATE (IST)</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {summary.transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="font-mono text-xs font-semibold text-[#24342a]">{tx.id}</td>
                  <td className="text-xs text-[#6f7b72]">
                    {tx.payment_method.toUpperCase()} {tx.utr ? `· UTR ${tx.utr}` : ""}
                  </td>
                  <td className="font-bold tabular-nums">₹{tx.amount.toFixed(2)}</td>
                  <td className="text-xs text-[#6f7b72]">
                    {new Date(tx.updated_at).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    IST
                  </td>
                  <td>
                    <span
                      className={`status-pill ${
                        tx.payment_status === "SUCCESS"
                          ? "status-completed"
                          : tx.payment_status === "FAILED"
                          ? "status-cancelled"
                          : "status-preparing"
                      }`}
                    >
                      <i /> {tx.payment_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Idempotent Usage Ledger Table */}
      <div className="dineos-panel dineos-table-wrap">
        <div className="flex items-center justify-between mb-3">
          <div className="panel-kicker">ORDER FEE LEDGER ({ledger.length})</div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2c7957]">
            <ShieldCheck className="w-3.5 h-3.5" /> Duplicate-Event Protected
          </span>
        </div>
        <table className="dineos-table">
          <thead>
            <tr>
              <th>ORDER #</th>
              <th>IDEMPOTENCY KEY</th>
              <th>BILLED (IST)</th>
              <th>FEE</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {ledger.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center text-xs text-[#6f7b72] py-6">
                  No billable orders recorded in this cycle yet.
                </td>
              </tr>
            ) : (
              ledger.slice(0, 100).map((entry) => (
                <tr key={entry.id}>
                  <td className="font-bold font-mono text-[#176B50]">{entry.order_number}</td>
                  <td className="font-mono text-[11px] text-[#8a948c]">
                    {entry.idempotency_key}
                  </td>
                  <td className="text-[#6f7b72] text-xs">
                    {new Date(entry.billed_at).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    IST
                  </td>
                  <td className="font-bold text-[#24342a]">₹{entry.fee_amount.toFixed(2)}</td>
                  <td>
                    <span
                      className={`status-pill ${
                        entry.status === "settled"
                          ? "status-completed"
                          : "status-preparing"
                      }`}
                    >
                      <i /> {entry.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

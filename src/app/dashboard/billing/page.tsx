"use client";

import React, { useState } from "react";
import { ShieldCheck, CheckCircle2, CreditCard } from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";

export default function BillingPage() {
  const { ledger, outstandingPlatformFee } = useDineos();
  const [settledNotice, setSettledNotice] = useState(false);

  const ceiling = 200;
  const pct = Math.min(100, Math.round((outstandingPlatformFee / ceiling) * 100));

  const handlePay = () => {
    if (outstandingPlatformFee <= 0) return;
    // Never settle software fees client-side without server-verified payment confirmation.
    setSettledNotice(true);
    setTimeout(() => setSettledNotice(false), 6000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-[#24342a]">Platform Bill</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#edf6ef] border border-[#dce9df] text-[#2c7957] text-[10px] font-bold">
              ₹0/MONTH • ₹1.00 / ORDER
            </span>
          </div>
          <p className="text-xs text-[#6f7b72] mt-1">
            ₹1.00 per order. Cancelled, held, or abandoned orders are never charged.
          </p>
        </div>
      </div>

      {/* Outstanding Balance Card */}
      <div className="dineos-panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="panel-kicker">CURRENT OUTSTANDING USAGE</div>
            <div className="text-3xl font-bold text-[#24342a] mt-1 tabular-nums">
              ₹{outstandingPlatformFee.toFixed(2)}{" "}
              <span className="text-sm font-normal text-[#8a948c]">/ ₹{ceiling}.00</span>
            </div>
          </div>
          <button
            disabled={outstandingPlatformFee <= 0}
            onClick={handlePay}
            className="dineos-btn dineos-btn-primary disabled:opacity-40"
          >
            <CreditCard className="w-4 h-4" />
            {outstandingPlatformFee > 0
              ? `Pay ₹${outstandingPlatformFee.toFixed(2)} via Razorpay`
              : "All Clear (₹0.00 Due)"}
          </button>
        </div>

        <div className="h-2 w-full rounded-full bg-[#edf0eb] overflow-hidden">
          <div
            className="h-full bg-[#246c4f] transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        {settledNotice && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> Online Razorpay settlement requires server-verified checkout. Your outstanding balance remains ₹{outstandingPlatformFee.toFixed(2)} until confirmed via payment webhook or Findine Admin.
          </div>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="metric-card">
          <div className="metric-top">ELIGIBLE ORDERS</div>
          <div className="metric-value">
            {ledger.length}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-top">RATE PER ORDER</div>
          <div className="metric-value text-[#1f694c]">₹1.00</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">MONTHLY SUBSCRIPTION</div>
          <div className="metric-value text-[#1f694c]">₹0.00</div>
        </div>
        <div className="metric-card">
          <div className="metric-top">USAGE CEILING</div>
          <div className="metric-value text-[#b77a42]">₹{ceiling}.00</div>
        </div>
      </div>

      {/* Idempotent Usage Ledger Table */}
      <div className="dineos-panel dineos-table-wrap">
        <div className="flex items-center justify-between mb-3">
          <div className="panel-kicker">IDEMPOTENT USAGE LEDGER ({ledger.length})</div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2c7957]">
            <ShieldCheck className="w-3.5 h-3.5" /> Duplicate-Event Protected
          </span>
        </div>
        <table className="dineos-table">
          <thead>
            <tr>
              <th>ORDER #</th>
              <th>IDEMPOTENCY KEY</th>
              <th>BILLED</th>
              <th>FEE</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {ledger.map((entry) => (
              <tr key={entry.id}>
                <td className="font-bold text-[#24342a]">{entry.order_number}</td>
                <td className="font-mono text-[11px] text-[#8a948c]">
                  {entry.idempotency_key}
                </td>
                <td className="text-[#6f7b72]">
                  <TimeAgo iso={entry.billed_at} />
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

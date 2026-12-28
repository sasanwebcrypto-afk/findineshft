"use client";

import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CreditCard,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Smartphone,
} from "lucide-react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import type { YoupiTransaction } from "@/app/api/payments/youpi/route";

export default function PaymentIntegrationsPage() {
  const { org, tables, activeOutlet, updateOutlet } = useDineos();

  const [provider, setProvider] = useState<"youpi_pg" | "upi_direct">("youpi_pg");
  const [enabled, setEnabled] = useState(true);
  const [upiVpa, setUpiVpa] = useState(activeOutlet?.upi_id || "");
  const [merchantName, setMerchantName] = useState(org.name || "");
  const [youpiApiUrl, setYoupiApiUrl] = useState("");
  const [youpiMerchantId, setYoupiMerchantId] = useState("");
  const [youpiApiKey, setYoupiApiKey] = useState("");
  const [youpiWebhookSecret, setYoupiWebhookSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [transactions, setTransactions] = useState<YoupiTransaction[]>([]);

  // Take Payment Now (YouPI-PG Counter QR)
  const [collectAmt, setCollectAmt] = useState("");
  const [collectGuest, setCollectGuest] = useState("");
  const [collectPhone, setCollectPhone] = useState("");
  const [activePayTx, setActivePayTx] = useState<YoupiTransaction | null>(null);
  const [collectBusy, setCollectBusy] = useState(false);

  const loadConfigAndTx = async () => {
    if (!org?.id) return;
    try {
      const [cfgRes, txRes] = await Promise.all([
        fetch(
          `/api/payments/config?org_id=${encodeURIComponent(org.id)}&tenant_code=${encodeURIComponent(
            org.tenant_code || ""
          )}`,
          { cache: "no-store" }
        ),
        fetch(
          `/api/payments/youpi?org_id=${encodeURIComponent(org.id)}&tenant_code=${encodeURIComponent(
            org.tenant_code || ""
          )}`,
          { cache: "no-store" }
        ),
      ]);
      const cfgData = await cfgRes.json();
      if (cfgData?.found && cfgData.config) {
        const c = cfgData.config;
        setProvider(c.provider || "youpi_pg");
        setEnabled(c.enabled !== false);
        setUpiVpa(c.upi_vpa || "");
        setMerchantName(c.merchant_name || org.name);
        setYoupiApiUrl(c.youpi_api_url || "");
        setYoupiMerchantId(c.youpi_merchant_id || "");
        setYoupiApiKey(c.youpi_api_key || "");
        setYoupiWebhookSecret(c.youpi_webhook_secret || "");
      }
      const txData = await txRes.json();
      if (Array.isArray(txData?.transactions)) {
        setTransactions(txData.transactions);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadConfigAndTx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org.id, org.tenant_code]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!upiVpa.trim() || !upiVpa.includes("@")) {
      setError("Please enter a valid Merchant UPI ID / VPA (e.g. mycafe@okicici).");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/payments/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: org.id,
          tenant_code: org.tenant_code,
          qr_tokens: tables.map((t) => t.qr_token),
          provider,
          enabled,
          upi_vpa: upiVpa.trim(),
          merchant_name: merchantName.trim() || org.name,
          youpi_api_url: youpiApiUrl.trim(),
          youpi_merchant_id: youpiMerchantId.trim(),
          youpi_api_key: youpiApiKey.trim(),
          youpi_webhook_secret: youpiWebhookSecret.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data?.error || "Failed to save payment settings.");
        return;
      }
      if (activeOutlet?.id) {
        updateOutlet(activeOutlet.id, { upi_id: upiVpa.trim() });
      }
      setNotice("YouPI-PG payment integration saved! Customers on the Phone QR Ordering app can now pay directly via UPI.");
    } catch {
      setError("Network error while saving payment integration.");
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyTx = async (id: string, status: "VERIFIED" | "FAILED") => {
    try {
      const res = await fetch("/api/payments/youpi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (data?.ok && data.transaction) {
        setTransactions((prev) =>
          prev.map((t) => (t.id === id ? data.transaction : t))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleTakePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const amt = Number(collectAmt);
    if (!amt || amt <= 0) {
      setError("Please enter a valid payment amount.");
      return;
    }
    setCollectBusy(true);
    try {
      const res = await fetch("/api/payments/youpi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amt,
          org_id: org.id,
          tenant_code: org.tenant_code,
          customer_name: collectGuest.trim() || "Walk-in Guest",
          customer_phone: collectPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Connect & save your UPI ID below before taking payments.");
        return;
      }
      setActivePayTx(data.transaction);
      setTransactions((prev) => [data.transaction, ...prev]);
    } catch {
      setError("Network error creating payment QR.");
    } finally {
      setCollectBusy(false);
    }
  };

  const previewUpiUri = upiVpa.includes("@")
    ? `upi://pay?pa=${encodeURIComponent(upiVpa.trim())}&pn=${encodeURIComponent(
        merchantName.trim() || org.name
      )}&am=1.00&cu=INR&tn=${encodeURIComponent("YouPI-PG Verification Test")}`
    : "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#24342a]">
            Take Payments &amp; UPI Connector (YouPI-PG)
          </h1>
          <p className="text-xs text-[#6f7b72]">
            Accept instant UPI payments at the counter or via the Phone QR Ordering app, connected directly to your <strong>YouPI-PG</strong> Merchant UPI ID.
          </p>
        </div>
        <a
          href="https://github.com/youpi-pg/YouPI-PG"
          target="_blank"
          rel="noopener noreferrer"
          className="dineos-btn border border-[#e3e7df] bg-white text-[#24342a]"
        >
          YouPI-PG Docs <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Take Instant Payment Section */}
      <div className="dineos-panel space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#24342a]">
              Take Payment Now (YouPI-PG Counter QR)
            </h2>
            <p className="text-[11px] text-[#6f7b72]">
              Generate a dynamic UPI QR code for any bill amount so guests can scan and pay directly to your connected UPI.
            </p>
          </div>
          {upiVpa && (
            <span className="px-2.5 py-1 rounded-full bg-[#eaf3ec] text-[#176B50] text-[11px] font-bold">
              UPI Connected: {upiVpa}
            </span>
          )}
        </div>

        <form onSubmit={handleTakePayment} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="number"
            min="1"
            step="0.01"
            required
            value={collectAmt}
            onChange={(e) => setCollectAmt(e.target.value)}
            placeholder="Amount (₹) *"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            value={collectGuest}
            onChange={(e) => setCollectGuest(e.target.value)}
            placeholder="Customer Name (optional)"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <input
            type="tel"
            value={collectPhone}
            onChange={(e) => setCollectPhone(e.target.value)}
            placeholder="Phone (optional)"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
          />
          <button
            type="submit"
            disabled={collectBusy}
            className="dineos-btn dineos-btn-primary justify-center"
          >
            {collectBusy ? "Generating..." : "Generate Payment QR"}
          </button>
        </form>

        {activePayTx && (
          <div className="rounded-2xl bg-[#f8f9f5] border border-[#dce9df] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-2.5 rounded-xl bg-white border border-[#e3e7df]">
                <QRCodeSVG value={activePayTx.upi_uri} size={116} />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase text-[#176B50]">
                  Scan to Pay {formatINR(activePayTx.amount)}
                </div>
                <div className="text-xs text-[#24342a]">
                  Merchant: <strong>{activePayTx.merchant_name}</strong> ({activePayTx.upi_vpa})
                </div>
                <div className="text-[11px] font-mono text-[#6f7b72]">
                  Ref: {activePayTx.order_ref} • Status: {activePayTx.status}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await handleVerifyTx(activePayTx.id, "VERIFIED");
                  setActivePayTx((p) => (p ? { ...p, status: "VERIFIED" } : null));
                }}
                className="dineos-btn dineos-btn-primary"
              >
                Mark Received ✓
              </button>
              <button
                type="button"
                onClick={() => setActivePayTx(null)}
                className="dineos-btn border border-[#e3e7df] bg-white text-[#24342a]"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-[#eaf3ec] border border-[#dce9df] text-xs font-semibold text-[#176B50] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form onSubmit={handleSave} className="dineos-panel lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#eaf3ec] text-[#176B50] flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#24342a]">YouPI-PG UPI Configuration</div>
                <div className="text-[11px] text-[#6f7b72]">
                  Direct-to-bank UPI QR + GPay / PhonePe / Paytm deep-link
                </div>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#24342a] cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-[#176B50] w-4 h-4"
              />
              Active on QR App
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Integration Mode
              </label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as "youpi_pg" | "upi_direct")}
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              >
                <option value="youpi_pg">YouPI-PG Sovereign UPI Gateway</option>
                <option value="upi_direct">Direct Merchant UPI Intent + QR</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Merchant UPI ID (VPA) *
              </label>
              <input
                required
                value={upiVpa}
                onChange={(e) => setUpiVpa(e.target.value)}
                placeholder="e.g. myrestaurant@okicici"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                Merchant Display Name *
              </label>
              <input
                required
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                placeholder="Restaurant Name on UPI"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                YouPI-PG Server URL (Optional Self-Hosted)
              </label>
              <input
                value={youpiApiUrl}
                onChange={(e) => setYoupiApiUrl(e.target.value)}
                placeholder="https://pay.yourdomain.com or http://localhost:7000"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                YouPI Merchant ID (X-Merchant-Id)
              </label>
              <input
                value={youpiMerchantId}
                onChange={(e) => setYoupiMerchantId(e.target.value)}
                placeholder="UUID from YouPI-PG Admin"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
                YouPI Merchant API Key
              </label>
              <input
                type="password"
                value={youpiApiKey}
                onChange={(e) => setYoupiApiKey(e.target.value)}
                placeholder="Server-side API key"
                className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#6f7b72] mb-1">
              YouPI Webhook Secret (HMAC-SHA256)
            </label>
            <input
              type="password"
              value={youpiWebhookSecret}
              onChange={(e) => setYoupiWebhookSecret(e.target.value)}
              placeholder="Optional webhook signing secret"
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24]"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-[#6f7b72] inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#176B50]" />
              0% aggregator fee • Direct bank settlement
            </span>
            <button
              type="submit"
              disabled={saving}
              className="dineos-btn dineos-btn-primary"
            >
              {saving ? "Saving..." : "Save Payment Integration"}
            </button>
          </div>
        </form>

        {/* Live QR Preview */}
        <div className="dineos-panel flex flex-col items-center justify-center text-center space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#176B50] flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5" /> Live Phone UPI QR Preview
          </div>
          {previewUpiUri ? (
            <>
              <div className="p-3 rounded-2xl bg-white border border-[#e3e7df] shadow-xs">
                <QRCodeSVG value={previewUpiUri} size={152} />
              </div>
              <div className="text-xs font-bold text-[#24342a]">
                {merchantName || org.name}
              </div>
              <div className="text-[11px] font-mono text-[#176B50] bg-[#eaf3ec] px-2.5 py-1 rounded-full">
                {upiVpa}
              </div>
            </>
          ) : (
            <div className="p-6 rounded-2xl bg-[#f8f9f5] border border-dashed border-[#dce9df] text-xs text-[#6f7b72]">
              Enter your Merchant UPI ID (VPA) to preview your live YouPI-PG payment QR code.
            </div>
          )}
        </div>
      </div>

      {/* Transactions & UTR Verification */}
      <div className="dineos-panel space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#24342a]">
              YouPI-PG Phone Order Transactions ({transactions.length})
            </h2>
            <p className="text-[11px] text-[#6f7b72]">
              Verify customer UTR references from QR mobile orders against your bank statement.
            </p>
          </div>
          <button
            type="button"
            onClick={loadConfigAndTx}
            className="dineos-btn border border-[#e3e7df] bg-white text-[#24342a]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#f8f9f5] border border-[#e9ede7] p-3">
            <div className="text-[10px] font-bold uppercase text-[#6f7b72]">
              Total Payment Records
            </div>
            <div className="text-lg font-bold text-[#24342a] mt-0.5 tabular-nums">
              {transactions.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#edf6ef] border border-[#dce9df] p-3">
            <div className="text-[10px] font-bold uppercase text-[#2c7957]">
              Verified Collected ({transactions.filter((t) => t.status === "VERIFIED").length})
            </div>
            <div className="text-lg font-bold text-[#176B50] mt-0.5 tabular-nums">
              {formatINR(
                transactions
                  .filter((t) => t.status === "VERIFIED")
                  .reduce((s, t) => s + Number(t.amount || 0), 0)
              )}
            </div>
          </div>
          <div className="rounded-xl bg-[#fff4e9] border border-[#f3dfc9] p-3">
            <div className="text-[10px] font-bold uppercase text-[#b77a42]">
              Awaiting Verification ({transactions.filter((t) => t.status === "INITIATED" || t.status === "MANUAL_REVIEW").length})
            </div>
            <div className="text-lg font-bold text-[#b77a42] mt-0.5 tabular-nums">
              {formatINR(
                transactions
                  .filter((t) => t.status === "INITIATED" || t.status === "MANUAL_REVIEW")
                  .reduce((s, t) => s + Number(t.amount || 0), 0)
              )}
            </div>
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="text-xs text-[#6f7b72] py-4">
            No UPI transactions yet. Once guests pay via YouPI-PG in the QR ordering app, their payments and UTRs appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf0eb] text-[10px] uppercase text-[#6f7b72]">
                  <th className="py-2 pr-3">Order Ref</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">UTR / Ref</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="border-b border-[#f4f6f2]">
                    <td className="py-2.5 pr-3 font-mono font-bold">{tx.order_ref}</td>
                    <td className="py-2.5 pr-3">
                      {tx.customer_name || "QR Guest"}
                      {tx.customer_phone ? ` (${tx.customer_phone})` : ""}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-[#176B50]">
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{tx.utr || "—"}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          tx.status === "VERIFIED"
                            ? "bg-emerald-50 text-emerald-700"
                            : tx.status === "FAILED"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right space-x-1.5">
                      {tx.status !== "VERIFIED" && (
                        <button
                          onClick={() => handleVerifyTx(tx.id, "VERIFIED")}
                          className="px-2.5 py-1 rounded-lg bg-[#176B50] text-white text-[10px] font-bold"
                        >
                          Verify
                        </button>
                      )}
                      {tx.status !== "FAILED" && (
                        <button
                          onClick={() => handleVerifyTx(tx.id, "FAILED")}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-[10px] font-bold"
                        >
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

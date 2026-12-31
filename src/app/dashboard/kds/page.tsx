"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChefHat, Check, Play, Printer, Clock, RefreshCw } from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";

export default function KdsPage() {
  const router = useRouter();
  const {
    org,
    branchKots: kots,
    branchOrders: orders,
    updateKotStatus,
    updateOrderStatus,
    markAllKotsReady,
    incrementKotPrint,
  } = useDineos();
  const [tab, setTab] = useState<"active" | "ready">("active");
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [nowMs, setNowMs] = useState(0);

  // Silently refresh KOT data every 1 minute (60s) & track prep SLA timers
  useEffect(() => {
    const tick = setInterval(() => {
      setNowMs(Date.now());
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          router.refresh();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [router]);

  const handlePrintThermalKot = (kot: (typeof kots)[number]) => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    incrementKotPrint(kot.id);
    const reprintCount = (kot.print_count || 0) + 1;
    const isReprint = reprintCount > 1;
    const itemsHtml = kot.items
      .map(
        (it) =>
          `<div style="margin:6px 0;font-size:13px;"><strong>${it.quantity}x ${it.name}</strong>${
            it.variant_name ? ` <span>(${it.variant_name})</span>` : ""
          }${
            it.special_instructions
              ? `<div style="font-size:11px;margin-left:10px;">Note: ${it.special_instructions}</div>`
              : ""
          }</div>`
      )
      .join("");
    const html = `<!DOCTYPE html><html><body style="font-family:monospace;padding:12px;width:280px;">
      <div style="text-align:center;font-weight:bold;font-size:14px;">${org.name || "Findine KOT"}</div>
      ${
        isReprint
          ? `<div style="text-align:center;font-weight:bold;border:1px solid #000;padding:2px;margin:4px 0;">REPRINT #${reprintCount}</div>`
          : ""
      }
      <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:6px 0;margin:6px 0;font-size:12px;">
        <div><strong>${kot.kot_number}</strong> • ${kot.order_number}${
      kot.submission_number && kot.submission_number > 1
        ? ` (Round #${kot.submission_number})`
        : ""
    }</div>
        <div>${kot.table_number ? `Table ${kot.table_number}` : "Takeaway"} • ${kot.station}</div>
        <div>${new Date(kot.created_at).toLocaleTimeString("en-IN")}</div>
      </div>
      ${itemsHtml}
      <div style="border-top:1px dashed #000;margin-top:8px;padding-top:4px;font-size:11px;text-align:center;">
        Incremental Ticket • Only new round items
      </div>
    </body></html>`;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // ignore
      }
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 3000);
    }, 100);
  };

  const activeKots = kots.filter((k) => k.status !== "ready");
  const readyKots = kots.filter((k) => k.status === "ready");
  const displayed = tab === "active" ? activeKots : readyKots;

  return (
    <div className="space-y-5">
      {/* Top Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab("active")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === "active"
                ? "bg-[#246c4f] text-white"
                : "bg-white border border-[#e9ede7] text-[#59665c]"
            }`}
          >
            To Make & Preparing ({activeKots.length})
          </button>
          <button
            onClick={() => setTab("ready")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === "ready"
                ? "bg-[#246c4f] text-white"
                : "bg-white border border-[#e9ede7] text-[#59665c]"
            }`}
          >
            Ready to Serve ({readyKots.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#eaf3ec] border border-[#dce9df] text-[11px] font-bold text-[#246c4f] hover:bg-[#dcecdf] transition"
            title="Auto-refreshes every 1 minute"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh ({secondsLeft}s)
          </button>
          {activeKots.length > 0 && (
            <button
              onClick={markAllKotsReady}
              className="dineos-btn dineos-btn-primary"
            >
              <Check className="w-3.5 h-3.5" /> Mark All Ready ({activeKots.length})
            </button>
          )}
          <button
            onClick={() => window.print()}
            className="dineos-btn dineos-btn-secondary"
          >
            <Printer className="w-3.5 h-3.5" /> Print Active KOTs
          </button>
        </div>
      </div>

      {/* Tickets Grid */}
      {displayed.length === 0 ? (
        <div className="dineos-panel p-12 text-center space-y-2">
          <ChefHat className="w-8 h-8 text-[#8a948c] mx-auto" />
          <div className="text-sm font-bold text-[#24342a]">Kitchen queue is clear</div>
          <div className="text-xs text-[#8a948c]">
            New POS and QR orders appear here instantaneously.
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {displayed.map((kot) => {
            const linkedOrder = orders.find((o) => o.id === kot.order_id);
            const ageMins = nowMs
              ? Math.floor((nowMs - new Date(kot.created_at).getTime()) / 60000)
              : 0;
            const isDelayed = kot.status !== "ready" && ageMins >= 15;
            const isWarn = kot.status !== "ready" && ageMins >= 10 && ageMins < 15;
            return (
            <div
              key={kot.id}
              className={`dineos-panel flex flex-col justify-between space-y-4 ${
                isDelayed
                  ? "border-red-300 bg-red-50/30"
                  : isWarn
                  ? "border-amber-300 bg-amber-50/30"
                  : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#edf0eb]">
                  <div>
                    <div className="text-base font-bold text-[#24342a] flex items-center gap-2">
                      <span>{kot.table_number ? `TABLE ${kot.table_number}` : "TAKEAWAY"}</span>
                      {kot.submission_number && kot.submission_number > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#eaf3ec] text-[#246c4f] text-[10px] font-bold">
                          Round #{kot.submission_number}
                        </span>
                      )}
                      {isDelayed && (
                        <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                          DELAYED {ageMins}m
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#8a948c]">
                      {kot.kot_number} • {kot.order_number}
                      {(kot.print_count || 0) > 0 ? ` • Printed ${kot.print_count}x` : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`status-pill ${
                        kot.status === "ready"
                          ? "status-completed"
                          : kot.status === "preparing"
                          ? "status-ready"
                          : "status-preparing"
                      }`}
                    >
                      <i />
                      {kot.status === "new" ? "TO MAKE" : kot.status}
                    </span>
                    <div className="flex items-center justify-end gap-1 text-[11px] text-[#8a948c] mt-1">
                      <Clock className="w-3 h-3" /> <TimeAgo iso={kot.created_at} />
                    </div>
                  </div>
                </div>

                <div className="py-3 space-y-2">
                  {kot.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#24342a]">
                          {it.quantity}× {it.name}
                        </div>
                        {it.variant_name && (
                          <div className="text-[11px] text-[#6f7b72]">{it.variant_name}</div>
                        )}
                        {it.special_instructions && (
                          <div className="text-[11px] text-[#b77a42] mt-0.5">
                            Note: {it.special_instructions}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                {kot.status === "new" && (
                  <button
                    onClick={() => updateKotStatus(kot.id, "preparing")}
                    className="flex-1 py-2.5 rounded-lg bg-[#edf3fb] text-[#436892] text-xs font-bold hover:bg-[#dce8f7] inline-flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" /> Start Prep
                  </button>
                )}
                {kot.status !== "ready" && (
                  <button
                    onClick={() => updateKotStatus(kot.id, "ready")}
                    className="flex-1 py-2.5 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> Mark Ready
                  </button>
                )}
                {kot.status === "ready" && linkedOrder && linkedOrder.status === "ready" && (
                  <button
                    onClick={() => updateOrderStatus(linkedOrder.id, "served")}
                    className="flex-1 py-2.5 rounded-lg bg-[#eaf3ec] text-[#246c4f] text-xs font-bold hover:bg-[#dcecdf] inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> Mark Served
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handlePrintThermalKot(kot)}
                  className="px-3 py-2.5 rounded-lg bg-white border border-[#e5eae3] text-xs font-semibold text-[#59665c] hover:bg-[#f8f9f5] inline-flex items-center gap-1"
                  title={(kot.print_count || 0) > 0 ? "Reprint KOT" : "Print KOT"}
                >
                  <Printer className="w-3.5 h-3.5" />
                  {(kot.print_count || 0) > 0 ? `Reprint #${(kot.print_count || 0) + 1}` : "KOT"}
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChefHat, Check, Play, Printer, Clock, RefreshCw } from "lucide-react";
import { useDineos } from "@/lib/store";
import { TimeAgo } from "@/components/TimeAgo";

export default function KdsPage() {
  const router = useRouter();
  const { branchKots: kots, updateKotStatus, markAllKotsReady } = useDineos();
  const [tab, setTab] = useState<"active" | "ready">("active");
  const [secondsLeft, setSecondsLeft] = useState(60);

  // Auto-refresh KOT page every 1 minute (60s)
  useEffect(() => {
    const tick = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          router.refresh();
          window.location.reload();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [router]);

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
          {displayed.map((kot) => (
            <div
              key={kot.id}
              className="dineos-panel flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#edf0eb]">
                  <div>
                    <div className="text-base font-bold text-[#24342a]">
                      {kot.table_number ? `TABLE ${kot.table_number}` : "TAKEAWAY"}
                    </div>
                    <div className="text-[11px] text-[#8a948c]">
                      {kot.kot_number} • {kot.order_number}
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
                    <Check className="w-3.5 h-3.5" /> Mark All Ready
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

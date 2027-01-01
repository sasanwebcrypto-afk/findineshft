"use client";

import React from "react";
import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { realtimeManager, useRealtimeStatus } from "@/lib/realtimeClient";
import type { RealtimeConnectionStatus } from "@/lib/realtimeTypes";

export function RealtimeStatusBadge({
  statusOverride,
  compact = false,
}: {
  statusOverride?: RealtimeConnectionStatus;
  compact?: boolean;
}) {
  const globalStatus = useRealtimeStatus();
  const status = statusOverride ?? globalStatus;

  if (status === "connected") {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF3EC] border border-[#DCE9DF] text-[#176B50] text-[10px] font-semibold whitespace-nowrap"
        title="Real-time WebSocket/Event stream connected"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#16A36A]" />
        {!compact && <span>Live</span>}
      </span>
    );
  }

  if (status === "reconnecting") {
    return (
      <button
        type="button"
        onClick={() => realtimeManager.reconnectAll()}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF8EB] border border-[#E9A23B]/40 text-[#9C6514] text-[10px] font-semibold whitespace-nowrap"
        title="Click to reconnect immediately"
      >
        <RefreshCw className="w-3 h-3 animate-spin" />
        <span>Reconnecting…</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => realtimeManager.reconnectAll()}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B42F2F] text-[10px] font-semibold whitespace-nowrap"
      title="Offline — will auto-sync when internet returns"
    >
      <WifiOff className="w-3 h-3" />
      <span>Offline</span>
    </button>
  );
}

export { Wifi };

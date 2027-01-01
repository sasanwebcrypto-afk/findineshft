"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error:", error);
    fetch("/api/monitoring/error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        module: "restaurant_dashboard",
        message: error?.message || "Dashboard module error",
        digest: error?.digest,
        pathname: typeof window !== "undefined" ? window.location.pathname : "",
        severity: "high",
      }),
    }).catch(() => {});
  }, [error]);

  return (
    <div className="dineos-panel max-w-lg mx-auto mt-12 p-8 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-[#fff4e9] text-[#b77a42] font-bold text-lg flex items-center justify-center mx-auto">
        !
      </div>
      <h2 className="text-lg font-bold text-[#24342a]">Temporary Workspace Error</h2>
      <p className="text-xs text-[#6f7b72] leading-relaxed">
        {error?.message || "Could not render this dashboard module cleanly."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => reset()}
          className="dineos-btn dineos-btn-primary"
        >
          Retry Module
        </button>
        <Link href="/dashboard" className="dineos-btn dineos-btn-secondary">
          Dashboard Overview
        </Link>
      </div>
    </div>
  );
}

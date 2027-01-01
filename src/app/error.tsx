"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Findine route error:", error);
    fetch("/api/monitoring/error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        module: "app_route",
        message: error?.message || "Unhandled route error",
        digest: error?.digest,
        pathname: typeof window !== "undefined" ? window.location.pathname : "",
        severity: "high",
      }),
    }).catch(() => {});
  }, [error]);

  return (
    <div className="min-h-screen bg-[#f5f6f2] text-[#202a24] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl bg-white border border-[#e3e7df] p-8 text-center space-y-4 shadow-xl">
        <div className="w-12 h-12 rounded-2xl bg-[#eaf3ec] text-[#176B50] font-bold text-lg flex items-center justify-center mx-auto">
          !
        </div>
        <h2 className="text-lg font-bold text-[#24342a]">Something went wrong</h2>
        <p className="text-xs text-[#6f7b72] leading-relaxed">
          {error?.message || "An unexpected glitch occurred while loading this page."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold hover:bg-[#1b5b40] transition cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-lg bg-white border border-[#e3e7df] text-xs font-semibold text-[#24342a] hover:bg-[#f8f9f5] transition"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

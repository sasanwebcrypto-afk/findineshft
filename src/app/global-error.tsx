"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    fetch("/api/monitoring/error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        module: "global_boundary",
        message: error?.message || "Global error boundary triggered",
        digest: error?.digest,
        severity: "critical",
      }),
    }).catch(() => {});
  }, [error]);
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f5f6f2] text-[#202a24] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border border-[#e3e7df] p-8 text-center space-y-4 shadow-xl">
          <h2 className="text-lg font-bold text-[#24342a]">Findine Recovery</h2>
          <p className="text-xs text-[#6f7b72]">
            {error?.message || "A temporary application error occurred."}
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => reset()}
              className="px-4 py-2 rounded-lg bg-[#246c4f] text-white text-xs font-bold cursor-pointer"
            >
              Reload View
            </button>
            <Link
              href="/"
              className="px-4 py-2 rounded-lg border border-[#e3e7df] text-xs font-semibold text-[#24342a]"
            >
              Go Home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}

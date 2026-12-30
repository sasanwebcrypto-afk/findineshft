"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  ErrorState,
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
  formatDateTime,
} from "@/components/admin/AdminPrimitives";

interface SecurityResponse {
  ok: boolean;
  policies: {
    session_timeout_hours: number;
    max_failed_logins: number;
    lockout_minutes: number;
    require_2fa_for_super_admin: boolean;
    cookie_flags: string;
    password_hashing: string;
    env_secrets_isolated: boolean;
    hardcoded_credentials: boolean;
  };
  summary: {
    failed_logins: number;
    denied_actions: number;
    rate_limit_blocks: number;
    successful_logins: number;
  };
  recent_failed_logins: { id: string; admin_email: string; ip_address?: string; created_at: string }[];
  recent_denied: { id: string; admin_email: string; target_entity: string; created_at: string }[];
}

export default function SecurityPage() {
  const [data, setData] = useState<SecurityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/security", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error || "Failed to load security centre.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Security"
        description="Authentication hardening, rate-limit events, access denials, and credential hygiene."
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error || !data ? (
        <ErrorState message={error || "No data"} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard label="Successful Logins" value={data.summary.successful_logins} tone="success" />
            <KpiCard label="Failed Logins" value={data.summary.failed_logins} tone={data.summary.failed_logins > 0 ? "warning" : "success"} />
            <KpiCard label="Denied RBAC Actions" value={data.summary.denied_actions} tone={data.summary.denied_actions > 0 ? "error" : "success"} />
            <KpiCard label="Rate-Limit Lockouts" value={data.summary.rate_limit_blocks} tone={data.summary.rate_limit_blocks > 0 ? "error" : "success"} />
          </div>

          <div className="rounded-xl bg-white border border-[#E7ECE8] p-5 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#17211D] mb-2">
              <ShieldCheck className="w-4 h-4 text-[#16A36A]" /> Active Security Posture
            </div>
            {[
              ["Session Cookie Security", data.policies.cookie_flags],
              ["Password Hashing", data.policies.password_hashing],
              ["Session Timeout", `${data.policies.session_timeout_hours} hours`],
              ["Rate Limit Policy", `${data.policies.max_failed_logins} failures / ${data.policies.lockout_minutes} min lockout`],
              ["Hardcoded Credentials in Code", data.policies.hardcoded_credentials ? "Found" : "None (Verified Clean)"],
              ["Environment Secrets Isolated", data.policies.env_secrets_isolated ? "Yes (Server-only)" : "No"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1.5 border-b border-[#F2F5F3] last:border-0">
                <span className="text-[#748078]">{k}</span>
                <span className="font-semibold text-[#17211D]">{v}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E7ECE8] font-semibold">Recent Failed Logins</div>
              <div className="divide-y divide-[#EEF2EF]">
                {data.recent_failed_logins.length === 0 ? (
                  <div className="p-6 text-center text-[#748078]">No failed logins recorded.</div>
                ) : (
                  data.recent_failed_logins.map((f) => (
                    <div key={f.id} className="px-4 py-2.5 flex justify-between">
                      <span>{f.admin_email} · <span className="font-mono text-[#748078]">{f.ip_address}</span></span>
                      <span className="text-[#748078]">{formatDateTime(f.created_at)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl bg-white border border-[#E7ECE8] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E7ECE8] font-semibold">Denied Permission Events</div>
              <div className="divide-y divide-[#EEF2EF]">
                {data.recent_denied.length === 0 ? (
                  <div className="p-6 text-center text-[#748078]">No RBAC denials recorded.</div>
                ) : (
                  data.recent_denied.map((d) => (
                    <div key={d.id} className="px-4 py-2.5 flex justify-between items-center">
                      <span>{d.admin_email} → <code className="font-mono">{d.target_entity}</code></span>
                      <StatusBadge status="denied" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

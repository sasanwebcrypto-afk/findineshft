"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, ShieldCheck, ArrowRight } from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";
import { useAdmin } from "@/components/admin/AdminContext";

function AdminLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshSession } = useAdmin();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || "Invalid administrator credentials.");
        setLoading(false);
        return;
      }
      await refreshSession();
      const target = params.get("redirect");
      const safeTarget =
        target && target.startsWith("/admin") && target !== "/admin/login"
          ? target
          : "/admin";
      router.replace(safeTarget);
    } catch {
      setError("Unable to reach authentication server.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9F8] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="rounded-2xl bg-white border border-[#E7ECE8] p-8 shadow-[0_8px_30px_rgba(23,33,29,0.06)] space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#176B50] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[#17211D]">
                Findine Super Admin
              </h1>
              <p className="text-xs text-[#748078]">
                Enterprise Platform Control Centre
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#DC4C4C]/10 border border-[#DC4C4C]/25 text-xs font-medium text-[#B42F2F]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[11px] font-medium text-[#424E47] mb-1.5"
              >
                Administrator Email
              </label>
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="w-full h-10 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] px-3.5 text-sm text-[#17211D] focus:outline-none focus:border-[#176B50]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[11px] font-medium text-[#424E47] mb-1.5"
              >
                Password
              </label>
              <PasswordInput
                id="admin-password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full h-10 rounded-lg bg-[#F7F9F8] border border-[#E7ECE8] px-3.5 text-sm text-[#17211D] focus:outline-none focus:border-[#176B50]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-lg bg-[#176B50] hover:bg-[#124B3B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {loading ? "Verifying session..." : "Sign In to Control Centre"}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="pt-4 border-t border-[#E7ECE8] flex items-center justify-between text-[11px] text-[#748078]">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#176B50]" /> RBAC &amp; Audit Logged
            </span>
            <Link href="/" className="font-medium text-[#176B50] hover:underline">
              Back to site
            </Link>
          </div>
        </div>
        <p className="text-center text-[11px] text-[#748078]">
          Rate-limited HttpOnly session • Credentials managed via Supabase &amp; server environment
        </p>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F9F8] flex items-center justify-center text-xs text-[#748078]">
          Loading sign-in...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { PublicHeader } from "@/components/marketing/PublicChrome";
import { useDineos } from "@/lib/store";
import { PasswordInput } from "@/components/PasswordInput";

const SPRING = { type: "spring" as const, duration: 0.85, bounce: 0 };

function getLandingRoute(role: string | undefined, code: string): string {
  const r = (role || "owner").toLowerCase();
  if (r === "waiter") return `/dashboard/pos?code=${code}`;
  if (r === "kitchen") return `/dashboard/kds?code=${code}`;
  return `/dashboard?code=${code}`;
}

export default function LoginPage() {
  const router = useRouter();
  const { org, switchWorkspace } = useDineos();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Auto re-login only if this browser has a valid signed HttpOnly session cookie
  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/login", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d?.authenticated && d?.session?.tenant_code) {
          router.replace(getLandingRoute(d.session.role, d.session.tenant_code));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Invalid email or password.");
        setLoading(false);
        return;
      }

      const acct = data.account || {};
      const targetCode = acct.tenant_code || org.tenant_code;

      await switchWorkspace({
        org_id: acct.org_id,
        tenant_code: targetCode,
        name: acct.restName,
        email: acct.email || email.trim(),
        phone: acct.phone,
        city: acct.city,
      });

      await fetch("/api/auth/ip-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          name: acct.ownerName || "Owner",
          role: acct.role || "owner",
          tenant_code: targetCode,
        }),
      }).catch(() => {});

      router.push(getLandingRoute(acct.role, targetCode));
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING}
          className="w-full max-w-md rounded-3xl bg-white border border-[#DDE5ED] p-8 space-y-5 shadow-xl"
        >
          <div>
            <h1
              className="text-3xl font-semibold"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              Sign in to Findine
            </h1>
            <p className="text-xs text-[#4D585F] mt-1">
              Enter your credentials to open your restaurant dashboard.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3">
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                try {
                  localStorage.setItem("findine_last_email", e.target.value.trim().toLowerCase());
                } catch {
                  // ignore
                }
              }}
              placeholder="owner@restaurant.in"
              className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
            />
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
            />

            <div className="flex justify-end">
              <Link
                href={email.trim() ? `/forgot-password?email=${encodeURIComponent(email.trim())}` : "/forgot-password"}
                className="text-xs font-semibold text-[#176B50] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#002D23] hover:bg-[#001F19] text-white text-sm font-semibold shadow-md transition disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In to My Dashboard"}
            </button>
          </form>

          <div className="pt-3 border-t border-[#EDF1F4] text-center">
            <div className="text-xs text-[#4D585F]">
              New to Findine?{" "}
              <Link href="/signup" className="font-semibold text-[#1D1D1D] underline">
                Create free account
              </Link>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

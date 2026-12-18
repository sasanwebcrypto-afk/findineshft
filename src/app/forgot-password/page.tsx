"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { PublicHeader } from "@/components/marketing/PublicChrome";

const SPRING = { type: "spring" as const, duration: 0.85, bounce: 0 };

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [demoResetUrl, setDemoResetUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not send password reset email.");
      } else {
        setSent(true);
        setDemoResetUrl(data.demoResetUrl || null);
      }
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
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
          {sent ? (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-[#EBF5EF] text-[#176B50] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h1
                className="text-2xl font-semibold"
                style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
              >
                Check your email
              </h1>
              <p className="text-xs text-[#4D585F] leading-relaxed">
                We sent a password reset link via Resend to <strong>{email}</strong>.
              </p>
              {demoResetUrl && (
                <div className="p-3 rounded-xl bg-[#EBF5EF] border border-[#DCE7E1] text-left space-y-1.5">
                  <div className="text-[10px] font-bold uppercase text-[#176B50]">
                    Dev Preview Reset Link (set RESEND_API_KEY for live email)
                  </div>
                  <Link
                    href={demoResetUrl}
                    className="block text-xs font-semibold text-[#002D23] underline break-all"
                  >
                    Open Reset Password Page →
                  </Link>
                </div>
              )}
              <Link
                href="/login"
                className="inline-block text-xs font-semibold text-[#176B50] hover:underline"
              >
                Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176B50] mb-1">
                  <Mail className="w-3.5 h-3.5" /> Password Recovery
                </div>
                <h1
                  className="text-3xl font-semibold"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  Forgot password?
                </h1>
                <p className="text-xs text-[#4D585F] mt-1">
                  Enter your registered email and we&apos;ll send you a reset link via Resend.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@restaurant.in"
                  className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#002D23] hover:bg-[#001F19] text-white text-sm font-semibold shadow-md inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  {loading ? "Sending Reset Link..." : "Send Reset Link"} <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="pt-3 border-t border-[#EDF1F4] text-center text-xs text-[#4D585F]">
                Remembered your password?{" "}
                <Link href="/login" className="font-semibold text-[#1D1D1D] underline">
                  Sign in
                </Link>
              </div>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}

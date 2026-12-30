"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { PublicHeader } from "@/components/marketing/PublicChrome";

const SPRING = { type: "spring" as const, duration: 0.85, bounce: 0 };

function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [askEmail, setAskEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [demoResetUrl, setDemoResetUrl] = useState<string | null>(null);
  const autoSentRef = useRef(false);

  const sendReset = async (targetEmail: string) => {
    const clean = targetEmail.trim().toLowerCase();
    if (!clean) {
      setAskEmail(true);
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not send password reset email.");
        setAskEmail(true);
      } else {
        setSent(true);
        setDemoResetUrl(data.demoResetUrl || null);
      }
    } catch {
      setError("Network error while requesting password reset.");
      setAskEmail(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoSentRef.current) return;
    autoSentRef.current = true;
    const paramEmail = searchParams.get("email")?.trim().toLowerCase() || "";
    let savedEmail = "";
    try {
      savedEmail = localStorage.getItem("findine_last_email")?.trim().toLowerCase() || "";
    } catch {
      // ignore
    }
    const target = paramEmail || savedEmail;
    const t = setTimeout(() => {
      if (target && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
        setEmail(target);
      }
      // Never auto-send reset email on mount — require explicit user submit
      setAskEmail(true);
    }, 0);
    return () => clearTimeout(t);
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem("findine_last_email", email.trim().toLowerCase());
    } catch {
      // ignore
    }
    await sendReset(email);
  };

  return (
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
            We sent a password reset link to <strong>{email}</strong> (your registered OTP email).
          </p>
          {demoResetUrl && (
            <div className="p-3 rounded-xl bg-[#EBF5EF] border border-[#DCE7E1] text-left space-y-1.5">
              <div className="text-[10px] font-bold uppercase text-[#176B50]">
                Dev Preview Reset Link
              </div>
              <Link
                href={demoResetUrl}
                className="block text-xs font-semibold text-[#002D23] underline break-all"
              >
                Open Reset Password Page →
              </Link>
            </div>
          )}
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={() => sendReset(email)}
              disabled={loading}
              className="text-xs font-semibold text-[#176B50] hover:underline"
            >
              {loading ? "Resending..." : "Resend reset link"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setAskEmail(true);
              }}
              className="text-xs text-[#64748B] hover:underline"
            >
              Use a different email address
            </button>
            <Link
              href="/login"
              className="inline-block text-xs font-semibold text-[#1D1D1D] underline pt-1"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      ) : !askEmail && loading ? (
        <div className="space-y-3 text-center py-4">
          <div className="w-12 h-12 rounded-full bg-[#EBF5EF] text-[#176B50] flex items-center justify-center mx-auto">
            <Mail className="w-5 h-5 animate-pulse" />
          </div>
          <h1
            className="text-2xl font-semibold"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Sending reset link...
          </h1>
          <p className="text-xs text-[#4D585F]">
            Sending password reset email to <strong>{email}</strong>
          </p>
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
              Enter your registered email and we&apos;ll send you a reset link.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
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
  );
}

export default function ForgotPasswordPage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center p-4">
        <Suspense fallback={null}>
          <ForgotPasswordContent />
        </Suspense>
      </main>
    </div>
  );
}

"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { CheckCircle2, KeyRound } from "lucide-react";
import { PublicHeader } from "@/components/marketing/PublicChrome";
import { PasswordInput } from "@/components/PasswordInput";

const SPRING = { type: "spring" as const, duration: 0.85, bounce: 0 };

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not reset password.");
      } else {
        setDone(true);
        setTimeout(() => router.push("/login"), 1800);
      }
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0.001, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
      className="w-full max-w-md rounded-3xl bg-white border border-[#DDE5ED] p-8 space-y-5 shadow-xl"
    >
      {done ? (
        <div className="space-y-3 text-center">
          <div className="w-12 h-12 rounded-full bg-[#EBF5EF] text-[#176B50] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1
            className="text-2xl font-semibold"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Password Updated!
          </h1>
          <p className="text-xs text-[#4D585F]">
            Redirecting you to Sign In...
          </p>
        </div>
      ) : (
        <>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176B50] mb-1">
              <KeyRound className="w-3.5 h-3.5" /> Reset Password
            </div>
            <h1
              className="text-3xl font-semibold"
              style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
            >
              Set new password
            </h1>
            <p className="text-xs text-[#4D585F] mt-1">
              Choose a new password for <strong>{email || "your Findine account"}</strong>.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleReset} className="space-y-3">
            <PasswordInput
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 6 chars)"
              className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
            />
            <PasswordInput
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#002D23] hover:bg-[#001F19] text-white text-sm font-semibold shadow-md transition disabled:opacity-50"
            >
              {loading ? "Updating Password..." : "Update Password"}
            </button>
          </form>

          <div className="pt-3 border-t border-[#EDF1F4] text-center text-xs text-[#4D585F]">
            <Link href="/login" className="font-semibold text-[#1D1D1D] underline">
              Back to Sign In
            </Link>
          </div>
        </>
      )}
    </motion.div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center p-4">
        <Suspense fallback={null}>
          <ResetPasswordForm />
        </Suspense>
      </main>
    </div>
  );
}

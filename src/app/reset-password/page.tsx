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
      className="w-full max-w-md rounded-[28px] bg-white border border-[#DCE3DC] p-8 space-y-5 shadow-[0_2px_12px_rgba(25,28,26,0.06)]"
    >
      {done ? (
        <div className="space-y-3 text-center">
          <div className="w-12 h-12 rounded-full bg-[#C4EED0] text-[#072711] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1
            className="text-2xl font-semibold text-[#191C1A]"
            style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
          >
            Password Updated!
          </h1>
          <p className="text-xs text-[#424943]">
            Redirecting you to Sign In...
          </p>
        </div>
      ) : (
        <>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#146C2E] mb-1">
              <KeyRound className="w-3.5 h-3.5" /> Reset Password
            </div>
            <h1
              className="text-3xl font-semibold text-[#191C1A]"
              style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
            >
              Set new password
            </h1>
            <p className="text-xs text-[#424943] mt-1">
              Choose a new password for <strong>{email || "your Findine account"}</strong>.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-[#FCE8E6] border border-[#F2B8B5] text-xs text-[#B3261E] font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleReset} className="space-y-3">
            <PasswordInput
              id="reset-new-password"
              name="newPassword"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 6 chars)"
              className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
            />
            <PasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-sm font-medium shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Updating Password..." : "Update Password"}
            </button>
          </form>

          <div className="pt-3 border-t border-[#E1E7E2] text-center text-xs text-[#424943]">
            <Link href="/login" className="font-semibold text-[#146C2E] hover:underline">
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
      className="min-h-screen flex flex-col bg-[#F0F5F1] text-[#191C1A]"
      style={{ fontFamily: "var(--font-plus-jakarta), var(--font-figtree), sans-serif" }}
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

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, ArrowLeft, MailCheck, RefreshCw } from "lucide-react";
import { PublicHeader } from "@/components/marketing/PublicChrome";
import { useDineos } from "@/lib/store";
import { PasswordInput } from "@/components/PasswordInput";

const SPRING = { type: "spring" as const, duration: 0.85, bounce: 0 };

export default function SignupPage() {
  const router = useRouter();
  const { switchWorkspace } = useDineos();

  const [step, setStep] = useState<1 | 2>(1);
  const [ownerName, setOwnerName] = useState("");
  const [restName, setRestName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [sentViaResend, setSentViaResend] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const sendCode = async () => {
    const res = await fetch("/api/auth/send-verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim(),
        ownerName: ownerName.trim(),
        restName: restName.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "Could not send verification email.");
    }
    try {
      localStorage.setItem("findine_last_email", email.trim().toLowerCase());
    } catch {
      // ignore
    }
    setSentViaResend(Boolean(data.sentViaResend));
  };

  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName.trim() || !restName.trim() || !email.trim() || password.length < 6) {
      setError("Please fill all required fields (password minimum 6 characters).");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await sendCode();
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setResending(true);
    try {
      await sendCode();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend code.");
    } finally {
      setResending(false);
    }
  };

  const handleVerifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length < 6) {
      setError("Please enter the 6-digit verification code sent to your email.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-and-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          code: otp.trim(),
          password,
          ownerName: ownerName.trim(),
          restName: restName.trim(),
          city: city.trim(),
          phone: phone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Verification failed.");
        setLoading(false);
        return;
      }

      const acct = data.account;
      await switchWorkspace({
        org_id: acct.org_id,
        tenant_code: acct.tenant_code,
        name: acct.restName || restName.trim() || "My Cafe",
        email: acct.email || email.trim(),
        phone: acct.phone || phone.trim(),
        city: acct.city || city.trim(),
        isNew: true,
      });

      await fetch("/api/auth/ip-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          name: ownerName.trim(),
          phone: phone.trim(),
          role: "owner",
          tenant_code: acct.tenant_code,
        }),
      }).catch(() => {});

      router.push(`/dashboard?code=${acct.tenant_code}`);
    } catch {
      setError("Network error while verifying email.");
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-[#F0F5F1] text-[#191C1A]"
      style={{ fontFamily: "var(--font-plus-jakarta), var(--font-figtree), sans-serif" }}
    >
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING}
          className="w-full max-w-lg rounded-[28px] bg-white border border-[#DCE3DC] p-8 space-y-5 shadow-[0_2px_12px_rgba(25,28,26,0.06)]"
        >
          <div className="flex items-center justify-between">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#C4EED0] text-[#072711] text-[11px] font-semibold">
              ₹0/Month • ₹1/Order
            </span>
            <span className="text-[11px] font-semibold text-[#424943]">
              Step {step} of 2
            </span>
          </div>

          {step === 1 ? (
            <>
              <div>
                <h1
                  className="text-3xl font-semibold text-[#191C1A]"
                  style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
                >
                  Create your Findine account
                </h1>
                <p className="text-xs text-[#424943] mt-1">
                  Launch your free cafe or restaurant OS in 2 minutes. No credit card required.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-2xl bg-[#FCE8E6] border border-[#F2B8B5] text-xs text-[#B3261E] font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleStep1} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    id="signup-owner"
                    name="ownerName"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Owner Name *"
                    className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
                  />
                  <input
                    id="signup-restaurant"
                    name="restName"
                    required
                    value={restName}
                    onChange={(e) => setRestName(e.target.value)}
                    placeholder="Cafe / Restaurant Name *"
                    className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    id="signup-city"
                    name="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City (e.g. Mumbai)"
                    className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
                  />
                  <input
                    id="signup-phone"
                    name="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Mobile Number"
                    className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
                  />
                </div>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Work Email *"
                  className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
                />
                <PasswordInput
                  id="signup-password"
                  name="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create Password (min 6 chars) *"
                  className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-2.5 text-sm focus:border-[#146C2E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-sm font-medium shadow-xs inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  {loading ? "Sending Verification Code..." : "Continue & Verify Email"} <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <>
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#146C2E] mb-1">
                  <MailCheck className="w-4 h-4" /> Email Verification
                </div>
                <h1
                  className="text-2xl sm:text-3xl font-semibold text-[#191C1A]"
                  style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
                >
                  Verify your email address
                </h1>
                <p className="text-xs text-[#424943] mt-1">
                  {sentViaResend
                    ? `We sent a 6-digit verification code via Resend to ${email}.`
                    : `We sent a 6-digit verification code to ${email}. Please check your inbox (and spam folder).`}
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-2xl bg-[#FCE8E6] border border-[#F2B8B5] text-xs text-[#B3261E] font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyAndCreate} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="signup-otp" className="text-[11px] font-semibold uppercase tracking-wider text-[#424943]">
                      6-Digit Verification Code *
                    </label>
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resending}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#146C2E] hover:underline disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${resending ? "animate-spin" : ""}`} />
                      {resending ? "Resending..." : "Resend Code"}
                    </button>
                  </div>
                  <input
                    id="signup-otp"
                    name="otp"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 6-digit code"
                    className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-3 text-center text-lg font-bold tracking-[0.4em] font-mono focus:border-[#146C2E] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-3 rounded-full border border-[#C2C9C2] text-xs font-medium text-[#191C1A] hover:bg-[#E8EFE9] inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-3 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-sm font-medium shadow-xs inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? "Verifying..." : "Verify & Open Dashboard"} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          )}

          <p className="text-xs text-[#424943] text-center pt-2 border-t border-[#E1E7E2]">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-[#146C2E] hover:underline">
              Log in
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
}

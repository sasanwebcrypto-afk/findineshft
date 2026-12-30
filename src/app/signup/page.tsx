"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, ArrowLeft, MailCheck, RefreshCw, Upload, X } from "lucide-react";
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
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [sentViaResend, setSentViaResend] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file (PNG, JPG, or WebP) for your logo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 240;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setLogoUrl(typeof reader.result === "string" ? reader.result : null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        setLogoUrl(canvas.toDataURL("image/png"));
        setError(null);
      };
      img.src = typeof reader.result === "string" ? reader.result : "";
    };
    reader.readAsDataURL(file);
  };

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
        logo_url: logoUrl,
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
      className="min-h-screen flex flex-col bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <motion.div
          initial={{ opacity: 0.001, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING}
          className="w-full max-w-lg rounded-3xl bg-white border border-[#DDE5ED] p-8 space-y-5 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <span className="inline-block px-3 py-1 rounded-full bg-[#EBF5EF] text-[#176B50] text-[10px] font-bold uppercase tracking-wider">
              ₹0/Month • ₹1/Order
            </span>
            <span className="text-[11px] font-semibold text-[#4D585F]">
              Step {step} of 2
            </span>
          </div>

          {step === 1 ? (
            <>
              <div>
                <h1
                  className="text-3xl font-semibold"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  Create your Findine account
                </h1>
                <p className="text-xs text-[#4D585F] mt-1">
                  Launch your free cafe or restaurant OS in 2 minutes. No credit card required.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleStep1} className="space-y-3">
                <div className="rounded-xl bg-[#EDF1F4]/40 border border-dashed border-[#C7D3DF] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Restaurant logo preview"
                        className="w-11 h-11 rounded-xl object-cover border border-[#DDE5ED] bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-white border border-[#DDE5ED] flex items-center justify-center text-[#4D585F] shrink-0">
                        <Upload className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1D1D1D]">
                        Restaurant Logo (Optional)
                      </div>
                      <div className="text-[11px] text-[#4D585F] truncate">
                        Shown in your dashboard &amp; mobile QR ordering app
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="px-3 py-1.5 rounded-lg bg-white border border-[#DDE5ED] text-[11px] font-semibold text-[#1D1D1D] cursor-pointer hover:bg-[#F7F9FB]">
                      {logoUrl ? "Change" : "Upload"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl(null)}
                        className="p-1.5 rounded-lg bg-white border border-[#DDE5ED] text-[#4D585F] hover:text-red-600"
                        aria-label="Remove logo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Owner Name *"
                    className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
                  />
                  <input
                    required
                    value={restName}
                    onChange={(e) => setRestName(e.target.value)}
                    placeholder="Cafe / Restaurant Name *"
                    className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City (e.g. Mumbai)"
                    className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Mobile Number"
                    className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
                  />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Work Email *"
                  className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
                />
                <PasswordInput
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create Password (min 6 chars) *"
                  className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#002D23] hover:bg-[#001F19] text-white text-sm font-semibold shadow-md inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  {loading ? "Sending Verification Code..." : "Continue & Verify Email"} <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <>
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176B50] mb-1">
                  <MailCheck className="w-4 h-4" /> Email Verification (Resend)
                </div>
                <h1
                  className="text-2xl sm:text-3xl font-semibold"
                  style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
                >
                  Verify your email address
                </h1>
                <p className="text-xs text-[#4D585F] mt-1">
                  {sentViaResend
                    ? `We sent a 6-digit verification code via Resend to ${email}.`
                    : `We sent a 6-digit verification code to ${email}. Please check your inbox (and spam folder).`}
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyAndCreate} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#4D585F]">
                      6-Digit Verification Code *
                    </label>
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resending}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#176B50] hover:underline disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${resending ? "animate-spin" : ""}`} />
                      {resending ? "Resending..." : "Resend Code"}
                    </button>
                  </div>
                  <input
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 6-digit code"
                    className="w-full rounded-xl bg-[#EDF1F4]/50 border border-[#DDE5ED] px-4 py-3 text-center text-lg font-bold tracking-[0.4em] font-mono"
                  />
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-3 rounded-full border border-[#DDE5ED] text-xs font-semibold text-[#4D585F] inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-3 rounded-full bg-[#002D23] hover:bg-[#001F19] text-white text-sm font-semibold shadow-md inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
                  >
                    {loading ? "Verifying..." : "Verify & Open Dashboard"} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          )}

          <p className="text-xs text-[#4D585F] text-center pt-2 border-t border-[#EDF1F4]">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-[#1D1D1D] underline">
              Log in
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  );
}

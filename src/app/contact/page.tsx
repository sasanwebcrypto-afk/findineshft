"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Phone, Mail } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/marketing/PublicChrome";

const SPRING = { type: "spring" as const, duration: 0.9, bounce: 0 };

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [restaurant, setRestaurant] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          restaurant,
          subject: "Website Contact Inquiry",
          message,
          source: "contact",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not send message.");
      } else {
        setSent(true);
      }
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-white text-[#1D1D1D]"
      style={{ fontFamily: "var(--font-figtree), Inter, sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#EDF1F4]/70 via-white to-white">
        <PublicHeader />
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-16 pb-6 text-center space-y-3">
          <motion.span
            initial={{ opacity: 0.001, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
            className="inline-block px-3.5 py-1.5 rounded-full bg-[#EDF1F4] border border-[#DDE5ED] text-xs font-semibold"
          >
            Contact us
          </motion.span>
          <motion.h1
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.08 }}
            className="text-4xl sm:text-5xl font-semibold tracking-tight"
            style={{ fontFamily: "var(--font-bricolage), sans-serif" }}
          >
            Talk to the Findine team
          </motion.h1>
          <p className="text-sm text-[#4D585F]">
            Questions about multi-outlet rollouts, thermal printers, or SMS alerts? Reach us directly.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-2xl mx-auto px-4 sm:px-6 py-8 w-full space-y-5">
        <div className="grid sm:grid-cols-2 gap-3">
          <a
            href="tel:7359399121"
            className="rounded-2xl bg-[#EDF1F4] border border-[#DDE5ED] p-4 flex items-center gap-3 text-xs font-semibold"
          >
            <Phone className="w-4 h-4 text-[#406AE4]" /> 7359399121
          </a>
          <a
            href="mailto:support.cafeflow@gmail.com"
            className="rounded-2xl bg-[#EDF1F4] border border-[#DDE5ED] p-4 flex items-center gap-3 text-xs font-semibold"
          >
            <Mail className="w-4 h-4 text-[#406AE4]" /> support.cafeflow@gmail.com
          </a>
        </div>

        {sent ? (
          <div className="p-6 rounded-3xl bg-[#10B981]/10 border border-[#10B981]/30 text-[#1D1D1D] flex items-center gap-3 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-[#10B981]" /> Message received! Our onboarding team will reach out shortly.
          </div>
        ) : (
          <motion.form
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.16 }}
            onSubmit={handleSubmit}
            className="rounded-3xl bg-[#EDF1F4] border border-[#DDE5ED] p-7 space-y-4"
          >
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                {error}
              </div>
            )}
            <input
              id="contact-name"
              name="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name"
              className="w-full rounded-xl bg-white border border-[#DDE5ED] px-4 py-3 text-sm"
            />
            <input
              id="contact-email"
              name="email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Work Email"
              className="w-full rounded-xl bg-white border border-[#DDE5ED] px-4 py-3 text-sm"
            />
            <input
              id="contact-phone"
              name="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number (optional)"
              className="w-full rounded-xl bg-white border border-[#DDE5ED] px-4 py-3 text-sm"
            />
            <input
              id="contact-restaurant"
              name="restaurant"
              value={restaurant}
              onChange={(e) => setRestaurant(e.target.value)}
              placeholder="Restaurant / Cafe Name"
              className="w-full rounded-xl bg-white border border-[#DDE5ED] px-4 py-3 text-sm"
            />
            <textarea
              id="contact-message"
              name="message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help?"
              className="w-full rounded-xl bg-white border border-[#DDE5ED] px-4 py-3 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-7 py-3 rounded-full bg-gradient-to-b from-[#5290F4] to-[#406AE4] text-white text-sm font-semibold shadow-md disabled:opacity-50"
            >
              {submitting ? "Sending..." : "Send Message"}
            </button>
          </motion.form>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}

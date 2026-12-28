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
      className="min-h-screen flex flex-col bg-[#F7FAF7] text-[#191C1A]"
      style={{ fontFamily: "var(--font-plus-jakarta), var(--font-figtree), sans-serif" }}
    >
      <div className="bg-gradient-to-b from-[#F0F5F1] via-[#F7FAF7] to-[#F7FAF7]">
        <PublicHeader />
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-16 pb-6 text-center space-y-3">
          <motion.span
            initial={{ opacity: 0.001, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
            className="inline-block px-4 py-1.5 rounded-full bg-[#C4EED0] text-[#072711] text-xs font-semibold"
          >
            Contact us
          </motion.span>
          <motion.h1
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.08 }}
            className="text-4xl sm:text-5xl font-semibold tracking-tight"
            style={{ fontFamily: "var(--font-plus-jakarta), var(--font-bricolage), sans-serif" }}
          >
            Talk to the Findine team
          </motion.h1>
          <p className="text-sm text-[#424943]">
            Questions about multi-outlet rollouts, thermal printers, or SMS alerts? Reach us directly.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-2xl mx-auto px-4 sm:px-6 py-8 w-full space-y-5">
        <div className="grid sm:grid-cols-2 gap-3">
          <a
            href="tel:7359399121"
            className="rounded-[20px] bg-white border border-[#DCE3DC] p-4 flex items-center gap-3 text-xs font-semibold hover:bg-[#F0F5F1] transition"
          >
            <div className="w-9 h-9 rounded-full bg-[#C4EED0] text-[#072711] flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <span>7359399121</span>
          </a>
          <a
            href="mailto:support.cafeflow@gmail.com"
            className="rounded-[20px] bg-white border border-[#DCE3DC] p-4 flex items-center gap-3 text-xs font-semibold hover:bg-[#F0F5F1] transition"
          >
            <div className="w-9 h-9 rounded-full bg-[#C4EED0] text-[#072711] flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <span>support.cafeflow@gmail.com</span>
          </a>
        </div>

        {sent ? (
          <div className="p-6 rounded-[28px] bg-[#E6F4EA] border border-[#C4EED0] text-[#072711] flex items-center gap-3 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-[#146C2E]" /> Message received! Our onboarding team will reach out shortly.
          </div>
        ) : (
          <motion.form
            initial={{ opacity: 0.001, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.16 }}
            onSubmit={handleSubmit}
            className="rounded-[28px] bg-white border border-[#DCE3DC] p-7 space-y-4 shadow-xs"
          >
            {error && (
              <div className="p-3 rounded-xl bg-[#FCE8E6] border border-[#F2B8B5] text-xs text-[#B3261E] font-semibold">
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
              className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-3 text-sm focus:border-[#146C2E] focus:outline-none"
            />
            <input
              id="contact-email"
              name="email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Work Email"
              className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-3 text-sm focus:border-[#146C2E] focus:outline-none"
            />
            <input
              id="contact-phone"
              name="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number (optional)"
              className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-3 text-sm focus:border-[#146C2E] focus:outline-none"
            />
            <input
              id="contact-restaurant"
              name="restaurant"
              value={restaurant}
              onChange={(e) => setRestaurant(e.target.value)}
              placeholder="Restaurant / Cafe Name"
              className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-3 text-sm focus:border-[#146C2E] focus:outline-none"
            />
            <textarea
              id="contact-message"
              name="message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help?"
              className="w-full rounded-xl bg-[#F7FAF7] border border-[#C2C9C2] px-4 py-3 text-sm focus:border-[#146C2E] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-7 py-3 rounded-full bg-[#146C2E] hover:bg-[#0F5323] text-white text-sm font-medium shadow-xs disabled:opacity-50 transition cursor-pointer"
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

import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface FindineAccount {
  email: string;
  passwordHash: string;
  ownerName: string;
  restName: string;
  org_id?: string;
  tenant_code?: string;
  role?: string;
  city?: string;
  phone?: string;
  verified: boolean;
  verificationCode?: string;
  verificationExpiresAt?: string;
  resetToken?: string;
  resetExpiresAt?: string;
  createdAt: string;
}

const ACCOUNTS_FILE = path.join(os.tmpdir(), "findine_auth_accounts.json");
const LEGACY_ACCOUNTS_FILE = path.join(process.cwd(), ".findine-accounts.json");

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyAccountPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  if (storedHash.startsWith("scrypt:") || storedHash.startsWith("scrypt$")) {
    const sep = storedHash.startsWith("scrypt:") ? ":" : "$";
    const parts = storedHash.split(sep);
    if (parts.length !== 3) return false;
    const [, salt, hex] = parts;
    if (!salt || !hex) return false;
    try {
      const expected = Buffer.from(hex, "hex");
      const actual = crypto.scryptSync(password, salt, expected.length);
      return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }
  // Backward-compatible legacy SHA-256 check
  const candidate = crypto.createHash("sha256").update(password).digest("hex");
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function escapeHtml(input: unknown): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHttpsUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === "https:") return u.toString();
    if (
      u.protocol === "http:" &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1")
    ) {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function readAccounts(): Record<string, FindineAccount> {
  try {
    if (fs.existsSync(ACCOUNTS_FILE)) {
      return JSON.parse(fs.readFileSync(ACCOUNTS_FILE, "utf8"));
    }
    if (fs.existsSync(LEGACY_ACCOUNTS_FILE)) {
      return JSON.parse(fs.readFileSync(LEGACY_ACCOUNTS_FILE, "utf8"));
    }
  } catch {
    // ignore
  }
  return {};
}

export function writeAccounts(accounts: Record<string, FindineAccount>) {
  try {
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function sendResendEmail({
  to,
  subject,
  html,
  fromOverride,
  idempotencyKey,
}: {
  to: string;
  subject: string;
  html: string;
  fromOverride?: string;
  idempotencyKey?: string;
}): Promise<{ sentViaResend: boolean; emailId?: string; fromUsed?: string; error?: string }> {
  // 1. Free Gmail / Custom SMTP via Nodemailer (no domain verification needed)
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT || 465),
        secure: process.env.SMTP_SECURE !== "false",
        auth: { user: smtpUser, pass: smtpPass },
      });
      const sender = fromOverride || `Findine <${smtpUser || "findine.cafe@gmail.com"}>`;
      const info = await transporter.sendMail({
        from: sender,
        to,
        subject,
        html,
      });
      return { sentViaResend: true, emailId: info.messageId, fromUsed: sender };
    } catch (err) {
      // Fall through to Brevo / Resend if SMTP fails
      console.error("SMTP send failed:", err);
    }
  }

  // 2. Free Brevo Transactional API (300/day free, no custom domain verification required)
  const brevoKey = process.env.BREVO_API_KEY;
  if (brevoKey) {
    try {
      const senderEmail = process.env.BREVO_SENDER_EMAIL || smtpUser || "findine.cafe@gmail.com";
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: "Findine", email: senderEmail },
          to: [{ email: to }],
          subject,
          htmlContent: html,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { messageId?: string };
        return { sentViaResend: true, emailId: data.messageId, fromUsed: `Findine <${senderEmail}>` };
      }
    } catch {
      // Fall through
    }
  }

  // 3. Resend fallback
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sentViaResend: false };
  }

  const from =
    fromOverride ||
    process.env.RESEND_FROM_EMAIL ||
    "Findine <findine.cafe@gmail.com>";
  const key =
    idempotencyKey ||
    `findine-${crypto.createHash("sha256").update(`${to}:${subject}:${Date.now()}`).digest("hex").slice(0, 16)}`;

  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify({ from, to: [to], subject, html }),
      });

      if (res.ok) {
        const data = (await res.json()) as { id?: string };
        return { sentViaResend: true, emailId: data.id, fromUsed: from };
      }

      const errText = await res.text();
      lastError = errText;
      if (res.status !== 429 && res.status < 500) {
        return { sentViaResend: false, error: errText };
      }
      const retryAfter = Number(res.headers.get("retry-after") || "1");
      await new Promise((r) => setTimeout(r, Math.max(500, retryAfter * 1000) * (attempt + 1)));
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Resend request failed";
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }

  return {
    sentViaResend: false,
    error: lastError || "Resend request failed",
  };
}

function rowToAccount(r: Record<string, unknown>): FindineAccount {
  return {
    email: String(r.email || ""),
    passwordHash: String(r.password_hash || ""),
    ownerName: String(r.owner_name || ""),
    restName: String(r.rest_name || ""),
    org_id: r.org_id ? String(r.org_id) : undefined,
    tenant_code: r.tenant_code ? String(r.tenant_code) : undefined,
    role: r.role ? String(r.role) : "owner",
    city: r.city ? String(r.city) : undefined,
    phone: r.phone ? String(r.phone) : undefined,
    verified: Boolean(r.verified),
    verificationCode: r.verification_code ? String(r.verification_code) : undefined,
    verificationExpiresAt: r.verification_expires_at ? String(r.verification_expires_at) : undefined,
    resetToken: r.reset_token ? String(r.reset_token) : undefined,
    resetExpiresAt: r.reset_expires_at ? String(r.reset_expires_at) : undefined,
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function getAccountDb(email: string): Promise<FindineAccount | null> {
  const clean = email.trim().toLowerCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb
        .from("findine_accounts")
        .select("*")
        .eq("email", clean)
        .maybeSingle();
      if (data) return rowToAccount(data);
    } catch {
      // fallback
    }
  }
  const local = readAccounts();
  return local[clean] || null;
}

export async function upsertAccountDb(acct: FindineAccount): Promise<void> {
  const clean = acct.email.trim().toLowerCase();
  const next = { ...acct, email: clean };
  const all = readAccounts();
  all[clean] = next;
  writeAccounts(all);

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from("findine_accounts").upsert(
        {
          email: clean,
          password_hash: next.passwordHash,
          owner_name: next.ownerName,
          rest_name: next.restName,
          org_id: next.org_id || null,
          tenant_code: next.tenant_code || null,
          role: next.role || "owner",
          city: next.city || null,
          phone: next.phone || null,
          verified: next.verified,
          verification_code: next.verificationCode || null,
          verification_expires_at: next.verificationExpiresAt || null,
          reset_token: next.resetToken || null,
          reset_expires_at: next.resetExpiresAt || null,
          created_at: next.createdAt || new Date().toISOString(),
        },
        { onConflict: "email" }
      );
    } catch {
      // ignore
    }
  }
}

export async function listAccountsDb(): Promise<FindineAccount[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb.from("findine_accounts").select("*");
      if (Array.isArray(data) && data.length > 0) {
        return data.map(rowToAccount);
      }
    } catch {
      // fallback
    }
  }
  return Object.values(readAccounts());
}
